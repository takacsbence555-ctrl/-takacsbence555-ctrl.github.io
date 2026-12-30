"""Synthetic Compose only. No connection arguments, real identities or service secrets."""
import json, os, sys, tempfile, uuid, subprocess, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'audit/isolated'))
from recovery import db,query,manifest
from age_recovery import checked,atomic_decrypt_for_drill
from drive_drill import replay
ORDER=[line.split()[1] for line in (ROOT/'ops/infra/release.sha256').read_text().splitlines()]
assert len(ORDER)==len(set(ORDER))==22
def verify(sql,step):
    assert sql("select to_regclass('kavelyq_private.customer_device') is not null")==('t' if step>=22 else 'f')
    if step>=22:
        assert sql("""select has_function_privilege('service_role','public.issue_customer_challenge(uuid,uuid,text,text)','execute')
            and not has_function_privilege('anon','public.issue_customer_challenge(uuid,uuid,text,text)','execute')
            and not has_function_privilege('authenticated','public.issue_customer_challenge(uuid,uuid,text,text)','execute')
            and not has_table_privilege('authenticated','kavelyq_private.customer_device','select')
            and not has_table_privilege('anon','kavelyq_private.customer_device','select')
            and (select relrowsecurity from pg_class where oid='kavelyq_private.customer_device'::regclass)""")=='t'
    if step>=21: sql((ROOT/'ops/infra/allocation_acl.sql').read_text())
    if step>=20: sql((ROOT/'ops/infra/guest_acl.sql').read_text())
    for stage,expr in [(17,"exists(select from pg_attribute where attrelid='kavelyq_private.plans'::regclass and attname='site_zone' and not attisdropped)"),(18,"to_regclass('kavelyq_private.customer_link') is not null"),(19,"to_regclass('kavelyq_private.listing_pin') is not null")]:
        assert sql('select '+expr)==('t' if step>=stage else 'f')
    if step>=17: sql((ROOT/'ops/infra/new_acl.sql').read_text())
    for start,table,name in [(12,'resources','salon'),(13,'campaign','business'),(14,'leave_period','visits'),(15,'reward_event','administration'),(16,'portal_pass','portal')]:
        assert sql(f"select to_regclass('kavelyq_private.{table}') is not null")==('t' if step>=start else 'f')
        if step>=start: sql((ROOT/f'ops/infra/{name}_acl.sql').read_text())
    assert sql("select to_regprocedure('kavelyq_private.protect_stock()') is not null")==('t' if step>=11 else 'f')
    if step>=11: sql((ROOT/'ops/infra/stock_acl.sql').read_text())
    if step>=10: sql((ROOT/'ops/infra/simulation_acl.sql').read_text())
    if step>=9: sql((ROOT/"ops/infra/commerce_acl.sql").read_text())
    sql((ROOT/'ops/infra/acl.sql').read_text())
    rows=sql((ROOT/'ops/infra/preflight.sql').read_text())
    assert rows=='8|6|t|t|t|t|2|4',rows
    check=json.loads(sql((ROOT/'audit/release-preflight.sql').read_text()))
    assert not check['missing_functions']
    assert all(v is True or (type(v)==int and v==0) for k,v in check.items() if k!='missing_functions')
    for role in ['anon','authenticated']:
        assert sql(f"""select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
          where n.nspname='kavelyq_private' and c.relkind='r' and
          (not c.relrowsecurity or has_table_privilege('{role}',c.oid,'select,insert,update,delete,truncate,references,trigger'))""")=='0'
        assert sql(f"""select count(*) from pg_proc where pronamespace='kavelyq_private'::regnamespace
         and proname in ('inventory_history','shift_boundary','pilot_duration','intake_check','erase_notice','consume_pilot_invitation')
         and has_function_privilege('{role}',oid,'execute')""")=='0'

def main():
    if not __debug__ or len(sys.argv)!=1: raise RuntimeError('invalid drill mode')
    os.umask(0o077)
    owned=set()
    def fresh():
        name='qa_cutover_'+uuid.uuid4().hex
        db(['createdb','-U','postgres',name]);owned.add(name)
        return name
    def restore(binary):
        name=fresh()
        db(['pg_restore','-U','postgres','-d',name,'--exit-on-error','--single-transaction','--clean','--if-exists'],input=binary)
        return name
    def dump(name):
        return db(['pg_dump','-U','postgres','-Fc',name])
    def execute(name,text):
        assert name in owned
        return db(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',name],input=text.encode()).decode().strip()
    try:
        with tempfile.TemporaryDirectory() as work:
            folder=Path(work)
            identities=[folder/str(j) for j in range(2)]
            for key in identities: checked(['age-keygen','-o',str(key)])
            snapshots={}
            target=restore(dump('postgres'))
            for step in range(len(ORDER)+1):
                if step:
                    path=ROOT/ORDER[step-1]
                    if step==8:
                        # Simulate transaction failure AFTER DDL; require clean rollback.
                        raw=path.read_text().rstrip()
                        assert raw.endswith('commit;')
                        try: execute(target,raw[:-7]+'select 1/0; commit;')
                        except subprocess.CalledProcessError as e: assert b'division by zero' in e.stderr
                        else: raise AssertionError('failure expected')
                        assert execute(target,"select to_regclass('kavelyq_private.pilot_terms') is null")=='t'
                    if step==14:
                        execute(target,'create table kavelyq_private.site_delegate(incompatible boolean)')
                        try: execute(target,path.read_text())
                        except subprocess.CalledProcessError as e: assert b'already exists' in e.stderr and b'site_delegate' in e.stderr
                        else: raise AssertionError('drift not detected')
                        assert execute(target,"select to_regclass('kavelyq_private.leave_period') is null")=='t'
                        execute(target,'drop table kavelyq_private.site_delegate')
                        print('PASS incompatible pre-existing table rejected and migration 14 rolled back')
                    execute(target,path.read_text())

                key=identities[int(step>=8)]
                recipient=checked(['age-keygen','-y',str(key)]).decode().strip()
                enc=folder/f'{step}.age'
                raw=dump(target)
                subprocess.run(['age','-r',recipient,'-o',str(enc)],input=raw,check=True,stderr=subprocess.PIPE)
                enc=replay(enc)
                snapshots[step]=(enc,key,hashlib.sha256(enc.read_bytes()).digest(),manifest(target))
                if step>=8: verify(lambda text:execute(target,text),step)
            for step in reversed(range(len(ORDER)+1)):
                enc,key,pin,before=snapshots[step]
                out=folder/f'{step}.dump'
                bad=folder/'truncated'
                bad.write_bytes(enc.read_bytes()[:-10])
                assert not atomic_decrypt_for_drill(key,bad,out) and not out.exists()
                altered=bytearray(enc.read_bytes())
                altered[len(altered)//2]^=1
                bad.write_bytes(altered)
                assert not atomic_decrypt_for_drill(key,bad,out) and not out.exists()
                other=identities[1-identities.index(key)]
                assert not atomic_decrypt_for_drill(other,enc,out) and not out.exists()
                assert hashlib.sha256(enc.read_bytes()).digest()==pin
                assert atomic_decrypt_for_drill(key,enc,out)
                restored=restore(out.read_bytes());out.unlink()
                assert manifest(restored)==before
                if step>=8: verify(lambda text:execute(restored,text),step)
                assert execute(restored,"select to_regclass('kavelyq_private.sim_queue') is not null")==('t' if step>=10 else 'f')
                assert execute(restored,"select to_regclass('kavelyq_private.orders') is not null")==("t" if step>=9 else "f")
                assert execute(restored,"select to_regclass('kavelyq_private.pilot_terms') is not null")==('t' if step>=8 else 'f')
                assert execute(restored,"select to_regclass('kavelyq_private.pilot_invitations') is not null")==('t' if step>=6 else 'f')
                print('PASS fresh restore stage',step,'tables',len(before['tables']),flush=True)
            print('PASS 22 ordered commits, interrupted DDL, 23 Drive-mock encrypted checkpoints, 2 synthetic recipients, reverse recovery')
    finally:
        for name in owned: db(['dropdb','-U','postgres',name])
if __name__=='__main__': main()
