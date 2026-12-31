"""CI only. Accept only the disposable lane clone. Never read a real bucket or runtime environment."""
import time,subprocess,hashlib,io,json,re,tempfile,uuid,zipfile
from pathlib import Path
from recovery import db,manifest,query
from age_recovery import checked,atomic_decrypt_for_drill
from drive_drill import replay

ROOT=Path(__file__).resolve().parents[2]
PROFILE={'version':1,'timezone':'Europe/Vienna','model':'rules','mail':False,'jobs':False,'billing':False}
def digest(data):
    return hashlib.sha256(data).hexdigest()

def verify(data,pins):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        names=z.namelist()
        if len(set(names))!=len(names) or set(names)!=set(pins): raise ValueError('inventory')
        result={}
        for entry in z.infolist():
            name=entry.filename
            if not re.fullmatch(r'ops[.]dump|profile[.]json|inventory[.]json|objects/(a|b)/[0-9]+[.]bin',name) or entry.file_size>64000000 or entry.compress_type!=zipfile.ZIP_STORED: raise ValueError('entry')
            raw=z.read(entry)
            if digest(raw)!=pins[name]: raise ValueError('digest')
            result[name]=raw
        if json.loads(result['profile.json'])!=PROFILE: raise ValueError('unsafe profile')
        return result

def pack(items):
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:
        for name,raw in items.items():z.writestr(name,raw)
    return buf.getvalue()

def rehearse(source):
    assert __debug__ and re.fullmatch('qa_lanes_[0-9a-f]{32}',source)
    before=manifest(source)
    begin=time.monotonic()
    parts={'ops.dump':db(['pg_dump','-U','postgres','-Fc',source]),'profile.json':json.dumps(PROFILE).encode()}
    for tenant in 'ab':
        for i,n in enumerate([0,1,65535,65536,65537,131073]):
            parts[f'objects/{tenant}/{i}.bin']=hashlib.shake_256(f'{tenant}/{i}'.encode()).digest(n)
    parts['objects/b/6.bin']=hashlib.shake_256(b'isolated').digest(8*1024*1024)
    inventory={name:dict(owner=name.split('/')[1],bucket='qa-private',version='v1',public=False,
                        mime='application/octet-stream',size=len(raw),checksum=digest(raw)) for name,raw in parts.items() if name.startswith('objects/')}
    parts['inventory.json']=json.dumps(inventory).encode()
    pins={k:digest(v) for k,v in parts.items()}
    for altered in [{**parts,'objects/b/1.bin':b'bad'}, {k:v for k,v in parts.items() if k!='objects/a/0.bin'},
                    {**parts,'../escape':b''},{**parts,'profile.json':b'{}'}]:
        try: verify(pack(altered),pins)
        except ValueError: pass
        else: raise AssertionError('unsafe bundle')
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)
        key=path/'test-identity'
        checked(['age-keygen','-o',str(key)])
        recipient=checked(['age-keygen','-y',str(key)]).decode().strip()
        encrypted=path/'ops.age'
        subprocess.run(['age','-r',recipient,'-o',str(encrypted)],input=pack(parts),check=True,stderr=subprocess.PIPE)
        download=replay(encrypted)
        assert digest(download.read_bytes())==digest(encrypted.read_bytes())
        restored_start=time.monotonic()
        out=path/'restored.zip'
        assert atomic_decrypt_for_drill(key,download,out)
        payload=verify(out.read_bytes(),pins)
        assert json.loads(payload['inventory.json'])==inventory
        for n,m in inventory.items():
            assert m['owner']==n.split('/')[1] and len(payload[n])==m['size'] and digest(payload[n])==m['checksum'] and not m['public']
        target='qa_restored_'+uuid.uuid4().hex
        db(['createdb','-U','postgres',target])
        try:
            try:
                db(['pg_restore','-U','postgres','-d',target,'--single-transaction','--exit-on-error','--clean','--if-exists'],input=payload['ops.dump'][:len(payload['ops.dump'])//2])
            except subprocess.CalledProcessError:
                assert query(target,"select to_regclass('kavelyq_private.brevo_inbox') is null and to_regclass('public.bookings') is null")=='t'
            else: raise AssertionError('short restore accepted')
            print('PASS interrupted restore atomic rollback before full retry')
            db(['pg_restore','-U','postgres','-d',target,'--single-transaction','--exit-on-error','--clean','--if-exists'],input=payload.pop('ops.dump'))
            assert manifest(target)==before
            assert int(query(target,"select count(*) from kavelyq_private.customer_device"))>=3
            query(target,"begin;delete from kavelyq_private.customer_device;delete from kavelyq_private.customer_link where purpose='history';delete from kavelyq_private.portal_pass;commit")
            assert query(target,"select not exists(select from kavelyq_private.customer_device) and not exists(select from kavelyq_private.customer_link where purpose='history') and not exists(select from kavelyq_private.portal_pass)")=='t'
            print('PASS quarantine restored devices, challenges, history and portal codes')
            query(target,(ROOT/'ops/infra/guest_acl.sql').read_text())
            assert query(target,"select public.nela_ops_status()->>'brevo_pending'")=='10001'
            assert query(target,"select not has_function_privilege('anon','public.nela_brevo_event(text,text,bigint)','execute') and not has_table_privilege('authenticated','kavelyq_private.brevo_inbox','select')")=='t'
            assert query(target,"select count(*) from kavelyq_private.delivery_job where status='leased'")=='4'
            assert query(target,"select count(*) from kavelyq_private.spend_ticket")=='10'
            assert query(target,"select count(*) from kavelyq_private.spend_limit where reserved=cap and cap=100")=='1'
            assert query(target,"select count(*) from kavelyq_private.delivery_proof where accepted")=='1'
            assert query(target,"select count(*) from kavelyq_private.requeue_log where attempts=5")=='1'
            assert query(target,"select not has_function_privilege('authenticated','public.nela_review(uuid,uuid,uuid,text,uuid,boolean)','execute') and not has_function_privilege('anon','public.nela_reserve_cost(uuid,uuid,bigint)','execute')")=='t'
            print('PASS restored budget tickets, cap, scoped review evidence and requeue log')
            query(target,"update kavelyq_private.delivery_job set due=now()-interval '1 minute' where status='leased'")
            assert query(target,"select public.nela_claim() is null")=='t'
            assert query(target,"select count(*) from kavelyq_private.delivery_job where status='review'")=='4'
            assert query(target,"select count(*) from kavelyq_private.delivery_job where status='dead'")=='1'
            assert query(target,"select count(*) from kavelyq_private.delivery_job where status='blocked'")=='106'
            from gate_ci import close
            close(lambda statement: db(['psql','-X','-qAt','-U','postgres','-d',target,'-v','ON_ERROR_STOP=1'],input=statement.encode()).decode().strip())
            print('PASS post-restore no automatic resubmission, preserved holds and dead letter, guest lockdown')
            for name,raw in payload.items():
                dest=path/'restored'/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                with dest.open('xb') as f:f.write(raw)
                assert digest(dest.read_bytes())==pins[name]
            print('PASS ops drill seconds, including failure test',round(time.monotonic()-begin,3),'restore phase',round(time.monotonic()-restored_start,3))
            print('PASS optional age restore, 10001 ledger rows, 13 synthetic storage objects with metadata, safe profile, guest grants and 4 negative bundles')
        finally:
            db(['dropdb','-U','postgres',target])
