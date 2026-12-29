"""Additional isolated service-only rollout. No production connection."""
import uuid,json,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).parent
def exercise(sql,a,b):
    sql((root/'controls.sql').read_text())
    scope=uuid.uuid4().hex*2
    def rpc(expr):return sql('set role service_role;select public.'+expr)
    with ThreadPoolExecutor(max_workers=12) as pool:
        calls=list(pool.map(lambda _:rpc(f"nela_admit('{scope}','reserve')"),range(60)))
    assert calls.count('t')==6 and calls.count('f')==54
    assert rpc(f"nela_admit('{scope}','invalid')")=='f'
    assert sql(f"select count(*) from generate_series(1,13) where public.nela_admit('{scope}','calendar')")=='12'
    assert rpc(f"nela_admit('{scope}','browse')")=='f'
    sql("update kavelyq_private.api_window set started=now()-interval '61 seconds'")
    assert rpc(f"nela_admit('{scope}','reserve')")=='t'
    ref=uuid.uuid4()
    def enqueue(t):return rpc(f"nela_enqueue('{t}','{ref}','withdrawal',convert_to('QA','UTF8'))")
    first=enqueue(a)
    assert first==enqueue(a)
    def claim():return rpc('nela_claim()')
    with ThreadPoolExecutor(max_workers=8) as pool:
        items=[json.loads(s) for s in pool.map(lambda _:claim(),range(16)) if s]
    assert len(items)==1 and items[0]['id']==first
    def finish(j,l,outcome):return rpc(f"nela_finish('{j}','{l}','{outcome}',gen_random_uuid())")
    assert finish(first,uuid.uuid4(),'accepted')=='f'
    assert finish(first,items[0]['lease'],'rejected')=='t' and not claim()
    sql("update kavelyq_private.delivery_job set due=now()")
    item=json.loads(claim())
    sql("update kavelyq_private.delivery_job set due=now()-interval '1 second'")
    assert not claim() and finish(first,item['lease'],'accepted')=='f'
    assert rpc(f"nela_resolve('{first}',gen_random_uuid(),true)")=='t'
    assert rpc(f"nela_resolve('{first}',gen_random_uuid(),false)")=='f'
    assert enqueue(b)!=first
    for _ in range(2):assert rpc(f"nela_hold('{b}','{ref}','bounce')")=='t'
    assert rpc(f"nela_hold('{a}','{uuid.uuid4()}','bounce')")=='f'
    assert rpc('nela_prune()')=='0'
    sql("update kavelyq_private.api_window set started=now()-interval '11 minutes'")
    assert rpc('nela_prune()')=='2'
    assert not claim()
    assert sql("select count(*) from kavelyq_private.delivery_job where status='blocked'")=='1'
    assert sql(f"select sum(attempts) from kavelyq_private.usage_day where business_id='{a}'")=='2'
    assert sql(f"select count(*) from kavelyq_private.usage_day where business_id='{b}'")=='0'
    assert json.loads(rpc('nela_dashboard()'))['documents_action']==1
    assert sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in ('nela_dashboard','nela_admit','nela_claim','nela_enqueue','nela_finish','nela_hold','nela_resolve','nela_prune') and prosecdef and 'search_path=\"\"'=any(proconfig) and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute') and has_function_privilege('service_role',oid,'execute')")== '8'
    import time
    start=time.monotonic()
    assert sql("select count(*) from generate_series(1,5000) i where public.nela_admit(lpad(to_hex(i),64,'0'),'browse')")=='5000'
    print('PASS 5000 synthetic scopes insert seconds',round(time.monotonic()-start,3),'window table bytes',sql("select pg_total_relation_size('kavelyq_private.api_window')"))
    print('PASS 60 concurrent reservations / 6 admits, calendar 12x5 units, 16 competing document claims, lease expiry, evidence and tenant holds')
def close(sql):
    sql((root/'lockdown.sql').read_text())
    for role in ['anon','authenticated']:
        try:sql(f"set role {role};select public.find_nearby('{{}}'::jsonb)")
        except subprocess.CalledProcessError as e:assert b'permission denied' in e.stderr
        else: raise AssertionError('direct guest access')
    assert sql("set role service_role;select public.calendar_window('x','x','x',null,false)")=='[]'
    print('PASS direct guest SQL grants closed, service calendar available')
