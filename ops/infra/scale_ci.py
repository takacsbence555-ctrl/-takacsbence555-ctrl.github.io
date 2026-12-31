"""Only from lanes.py. Test isolated multi-tenant work and bounded reservation races."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import time,uuid,json
root=Path(__file__).parent
def exercise(sql,a,b):
    for path in ('fair.sql','budget.sql'):
        sql((root/path).read_text())
    def rpc(expr):return sql('set role service_role;select public.'+expr)
    def claim():return json.loads(rpc("nela_claim()"))
    def put(t,mins):return rpc(f"nela_due('{t}',gen_random_uuid(),'reminder','abc',now()+interval '{mins} minutes')")
    expiry=put(a,1)
    sql(f"update kavelyq_private.delivery_job set deadline=now()-interval '1 second' where id='{expiry}'")
    late=put(a,40)
    first=put(a,5)
    other=put(b,30)
    assert not rpc(f"nela_reopen('{b}','{expiry}',gen_random_uuid())")=='t'
    x,y=claim(),claim()
    assert {x['id'],y['id']}=={first,other}
    assert claim()['id']==late
    assert rpc(f"nela_reopen('{a}','{expiry}',gen_random_uuid())")=='f'
    assert rpc(f"nela_finish('{first}','{(x if x['id']==first else y)['lease']}','unknown',null)")=='t'
    assert rpc(f"nela_reopen('{a}','{first}',gen_random_uuid())")=='f'
    item=x if x['id']==first else y
    def resolve(tenant,attempt):
        return rpc(f"nela_review('{tenant}','{first}','{attempt}','{item['digest']}',gen_random_uuid(),true)")
    assert resolve(b,item['lease'])=='f' and resolve(a,uuid.uuid4())=='f'
    assert resolve(a,item['lease'])=='t' and resolve(a,item['lease'])=='f'
    dead=sql(f"select id from kavelyq_private.delivery_job where status='dead' and attempts=5 and business_id='{a}'")
    assert rpc(f"nela_reopen('{b}','{dead}',gen_random_uuid())")=='f'
    assert rpc(f"nela_reopen('{a}','{dead}',gen_random_uuid())")=='t'
    assert claim()['id']==dead
    assert rpc(f"nela_reopen('{a}','{dead}',gen_random_uuid())")=='f'
    print('PASS two tenant turns, earliest deadline, expired work denied, uncertain review, scoped dead letter recovery')
    sql(f"insert into kavelyq_private.spend_limit(business_id,period,cap) select '{a}',date_trunc('month',now() at time zone 'UTC')::date,100")
    key=uuid.uuid4()
    def spend(t,k):return rpc(f"nela_reserve_cost('{t}','{k}',10)")
    assert spend(b,key)=='deny' and spend(a,key)=='allow' and spend(a,key)=='duplicate'
    with ThreadPoolExecutor(max_workers=8) as pool:
        out=list(pool.map(lambda _:spend(a,uuid.uuid4()),range(32)))
    assert out.count('allow')==6 and out.count('allow_warn')==3 and out.count('deny')==23
    assert sql("select count(*) from kavelyq_private.spend_ticket")=='10'
    assert sql("""select count(*) from pg_proc where pronamespace='public'::regnamespace
      and proname in ('nela_due','nela_reopen','nela_reserve_cost','nela_review') and prosecdef
      and has_function_privilege('service_role',oid,'execute') and not has_function_privilege('anon',oid,'execute')
      and not has_function_privilege('authenticated',oid,'execute')""")=='4'
    print('PASS 32 budget races, warning at 80%, exact cap, duplicate, no plan, ACL')
    def count(t):return int(sql(f"select coalesce(sum(amount),0) from kavelyq_private.usage_meter where business_id='{t}' and metric='edge_requests'"))
    base=[count(a),count(b)]
    def burst(i):
        t=[a,b][i%2]
        before=time.monotonic()
        # Independent transactions over one connection per batch. Roll back the injected extra counter.
        increment=f"select kavelyq_private.count_usage('{t}','edge_requests',1);"
        sql("begin;"+increment+"rollback;"+(f"begin;select kavelyq_private.count_usage('{t}','edge_requests',1) from generate_series(1,50);commit;"*10))
        return time.monotonic()-before
    start=time.monotonic()
    elapsed=[]
    with ThreadPoolExecutor(max_workers=6) as pool:
        for i in range(10):
            elapsed.extend(pool.map(burst,range(6)))
    assert [count(a),count(b)]==[n+15000 for n in base]
    print('PASS 30000 SQL counter writes, two tenants, 6 workers, 600 commits, 60 rollbacks, seconds',round(time.monotonic()-start,3),'batch p95 seconds',round(sorted(elapsed)[56],3))
