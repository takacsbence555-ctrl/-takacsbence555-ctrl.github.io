"""An encrypted backup/restore drill restricted to the disposable Docker database.

It never accepts a production URL, exports a hosted database, or uploads a dump/key.
The full dump includes Auth fixture records, application data, policies and grants.
"""
import hashlib,json,os,pathlib,subprocess,tempfile,time,uuid
from age_recovery import round_trip

ROOT=pathlib.Path(__file__).resolve().parents[2]
COMPOSE=['docker','compose','-f',str(ROOT/'audit/isolated/compose.yml')]

def run(args,**kwargs):
    return subprocess.run(args,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,**kwargs).stdout

def db(args,**kwargs):
    return run(COMPOSE+['exec','-T','db']+args,**kwargs)

def query(database,sql):
    return db(['psql','-U','postgres','-d',database,'-v','ON_ERROR_STOP=1','-At','-c',sql]).decode().strip()

def manifest(database):
    tables=json.loads(query(database,"select json_agg(format('%I.%I',schemaname,tablename) order by schemaname,tablename) from pg_tables where schemaname in ('auth','public','kavelyq_private')"))
    rows={}
    for table in tables:
        value=query(database,"select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]')::text from "+table+' t')
        rows[table]={'count':len(json.loads(value)),'sha256':hashlib.sha256(value.encode()).hexdigest()}
    # A restored database has a new catalog name; compare every grant field except that name.
    structural=query(database,"select jsonb_build_object('triggers',(select jsonb_agg(jsonb_build_array(pg_get_triggerdef(t.oid),t.tgenabled) order by n.nspname,c.relname,t.tgname) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and n.nspname in ('public','auth','kavelyq_private')),'definers',(select jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,p.proowner::regrole::text,has_function_privilege('anon',p.oid,'execute'),has_function_privilege('authenticated',p.oid,'execute')) order by p.oid::regprocedure::text) from pg_proc p where p.prosecdef and p.pronamespace in ('public'::regnamespace,'kavelyq_private'::regnamespace)),'policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p where schemaname in('public','kavelyq_private')),'functions',(select jsonb_agg(pg_get_functiondef(p.oid) order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','kavelyq_private')),'grants',(select jsonb_agg(to_jsonb(g)-'table_catalog' order by table_schema,table_name,grantee,privilege_type) from information_schema.role_table_grants g where table_schema in('public','kavelyq_private')),'constraints',(select jsonb_agg(pg_get_constraintdef(c.oid) order by n.nspname,t.relname,c.conname) from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname in('public','kavelyq_private')))::text")
    sequences={}
    for name in json.loads(query(database,"select coalesce(json_agg(format('%I.%I',schemaname,sequencename) order by schemaname,sequencename),'[]') from pg_sequences where schemaname in ('auth','public','kavelyq_private')")):
        sequences[name]=json.loads(query(database,'select row_to_json(s)::text from (select last_value,is_called from '+name+') s'))
    return {'sequences':sequences,'tables':rows,'structure_sha256':hashlib.sha256(structural.encode()).hexdigest(),'components':{k:hashlib.sha256(json.dumps(v,sort_keys=True).encode()).hexdigest() for k,v in json.loads(structural).items()}}

def verify_boundaries(database):
    query(database,"""begin; do $$ declare u uuid;b uuid;n integer;begin
    select m.user_id,m.business_id into u,b from public.business_members m limit 1;
    assert u is not null;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    assert public.owner_dashboard()->'business'->>'id'=b::text;
    assert (select count(*) from public.customers where business_id<>b)=0;
    assert (select count(*) from public.staff where business_id<>b)=0;
    execute 'reset role';
    assert not exists(select 1 from pg_tables where schemaname='public' and not rowsecurity);
    assert not has_function_privilege('anon','public.claim_due_email_notifications(integer)','EXECUTE');
    end $$;rollback;""")

def verify_erasure(database):
    query(database,"""begin;do $erase$ declare u uuid; b uuid; c uuid; k uuid; prev uuid; begin
    select m.user_id,m.business_id,x.id into u,b,k from public.business_members m
    join public.bookings x on x.business_id=m.business_id where m.role='owner' limit 1;
    assert k is not null;
    insert into public.customers(business_id,display_name,consent_marketing,marketing_consent)
    values(b,'Synthetic erasure',true,true) returning id into c;
    update public.bookings set customer_id=c,notes='private fixture' where id=k returning manage_token into prev;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    assert public.owner_delete_customer_data(c);
    execute 'reset role';
    assert exists(select from public.bookings where id=k and notes is null and customer_id is null and manage_token<>prev);
    assert exists(select from public.customers where id=c and deleted_at is not null and not consent_marketing and not marketing_consent);
    end $erase$;rollback;""")
    print('PASS restored erasure clears notes, rotates link and revokes both consents')

def main():
    # Stop only the local fixture Auth process so the source remains quiescent.
    run(COMPOSE+['stop','auth'])
    query('postgres',"create sequence public.qa_recovery_sequence start 101 increment 7; select nextval('public.qa_recovery_sequence');")
    before=manifest('postgres');target='qa_restore_'+uuid.uuid4().hex
    assert target.startswith('qa_restore_') and len(target)==43
    started=time.monotonic()
    with tempfile.TemporaryDirectory(prefix='kavelyq-drill-') as directory:
        os.chmod(directory,0o700);p=pathlib.Path(directory)
        archive=db(['pg_dump','-U','postgres','-d','postgres','--format=custom','--serializable-deferrable'])
        (p/'backup.dump').write_bytes(archive);os.chmod(p/'backup.dump',0o600)
        run(['openssl','req','-x509','-newkey','rsa:3072','-nodes','-subj','/CN=KAVELYQ disposable drill','-keyout',str(p/'key.pem'),'-out',str(p/'cert.pem'),'-days','1'])
        os.chmod(p/'key.pem',0o600)
        run(['openssl','cms','-encrypt','-binary','-aes-256-gcm','-outform','DER','-in',str(p/'backup.dump'),'-out',str(p/'backup.cms'),str(p/'cert.pem')])
        plain=run(['openssl','cms','-decrypt','-binary','-inform','DER','-in',str(p/'backup.cms'),'-recip',str(p/'cert.pem'),'-inkey',str(p/'key.pem')])
        assert plain==archive,'Encrypted backup did not round-trip'
        damaged=bytearray((p/'backup.cms').read_bytes());damaged[-1]^=1;(p/'damaged.cms').write_bytes(damaged)
        bad=subprocess.run(['openssl','cms','-decrypt','-binary','-inform','DER','-in',str(p/'damaged.cms'),'-recip',str(p/'cert.pem'),'-inkey',str(p/'key.pem')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        assert bad.returncode!=0,'Encrypted archive corruption was not rejected'
        # Restore the age-decrypted archive; CMS remains an independently checked legacy format.
        plain,age_result=round_trip(archive,p)
        db(['createdb','-U','postgres',target])
        db(['pg_restore','-U','postgres','-d',target,'--clean','--if-exists','--exit-on-error','--single-transaction'],input=plain)
        after=manifest(target)
        if before!=after:
            print(json.dumps({'restore_mismatch_tables':[k for k in before['tables'] if before['tables'][k]!=after['tables'].get(k)],'restore_mismatch_components':[k for k in before['components'] if before['components'][k]!=after['components'].get(k)]}))
        assert before==after,'Restored rows, functions, policies or grants differ'
        query(target,"alter table auth.users disable trigger nelavudari_invitation")
        assert query(target,"select tgenabled from pg_trigger where tgrelid='auth.users'::regclass and tgname='nelavudari_invitation'")=='D'
        assert manifest(target)['components']['triggers']!=before['components']['triggers']
        query(target,"alter table auth.users enable trigger nelavudari_invitation")
        # Prove catalog-name normalization does not hide a changed permission.
        query(target,'grant select on public.customers to anon')
        assert manifest(target)['components']['grants']!=before['components']['grants'],'Grant tampering was not detected'
        query(target,'revoke select on public.customers from anon')
        assert manifest(target)==before,'Grant rollback did not restore the expected permissions'
        query(target,"select setval('public.qa_recovery_sequence',9999,true)")
        assert manifest(target)['sequences']!=before['sequences'],'Sequence tampering was not detected'
        query(target,"select setval('public.qa_recovery_sequence',101,true)")
        assert manifest(target)==before,'Sequence rollback did not restore state'
        verify_boundaries(target)
        verify_erasure(target)
        assert manifest('postgres')==before,'Source data changed during drill'
        result={'scope':'isolated synthetic CI database only','tables_verified':len(before['tables']),'sequences_verified':len(before['sequences']),'sequence_tampering_detected':True,**age_result,'backup_sha256':hashlib.sha256(archive).hexdigest(),'encrypted_roundtrip':True,'corruption_rejected':True,'rows_schema_policies_grants_equal':True,'restored_rls_verified':True,'grant_tampering_detected':True,'source_unchanged':True,'duration_seconds':round(time.monotonic()-started,2),'production_backup_verified':False}
        (ROOT/'audit/isolated/recovery-result.json').write_text(json.dumps(result,indent=2)+'\n')
        print(json.dumps(result))
    # The whole isolated Compose cluster is removed by CI; no real database is touched.

if __name__=='__main__':main()
