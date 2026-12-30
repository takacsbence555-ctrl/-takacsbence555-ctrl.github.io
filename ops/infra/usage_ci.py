"""Synthetic only. Invoked inside the disposable two-business CI clone."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
def measure(sql,a,b):
    sql((Path(__file__).parent/'usage.sql').read_text())
    day=sql("select (now() at time zone 'UTC')::date")
    def rpc(s):return sql("set role service_role;select public."+s)
    def report(x):return json.loads(rpc(f"nela_usage('{x}','{day}')"))
    def ingest(x,n,k='edge_cpu_ms'):
        return rpc(f"nela_usage_import('{x}','{day}','{k}',{n})")
    assert 0<=int(rpc('nela_dispatch_depth()'))<=1001
    assert report(a)['measures']=={} and report(b)['measures']=={}
    assert ingest(a,-1)=='f' and ingest(a,1,'customer_email')=='f'
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(lambda n:ingest(a,n),list(range(1,33))*2))
    assert ingest(a,32)=='t' and ingest(a,31)=='f'
    assert report(a)['measures']=={'edge_cpu_ms':32}
    assert ingest(b,7)=='t' and report(b)['measures']=={'edge_cpu_ms':7}
    assert report(a)['documents']['withdrawal']['attempts']==2
    assert report(b)['documents']=={}
    sql(f"""update public.businesses set public_slug='nela-ci-meter-2026' where id='{a}';
        insert into public.notification_queue(business_id,channel,template,attempt_count,status)
        values('{a}','email','booking_confirmation',1,'processing');
        update public.notification_queue set status='failed',attempt_count=5
        where business_id='{a}' and status='processing' and attempt_count=1 and destination is null;
        insert into public.notification_queue(business_id,customer_id,channel,template,attempt_count,status)
        select '{a}',id,'email','booking_confirmation',1,'processing' from public.customers where business_id='{b}' limit 1;
        update kavelyq_private.model_policy set used=used+1 where business_id='{a}';""")
    assert sql(f"select count(*) from public.notification_queue where business_id='{a}' and status='cancelled' and last_error='TENANT_SCOPE_MISMATCH'")=='1'
    print('PASS cross-tenant mail refused and terminal retry sentinel excluded')
    assert rpc("nela_metered_window('nela-ci-meter-2026','x','x',null,false)")=='[]'
    assert report(a)['measures']=={'edge_cpu_ms':32,'calendar_windows':1,'calendar_json_bytes':2,'email_attempts':1,'model_slots':1}
    assert report(b)['measures']=={'edge_cpu_ms':7}
    sql(f"begin; select kavelyq_private.count_usage('{a}','booking_rows',1);rollback")
    assert 'booking_rows' not in report(a)['measures']
    assert sql("""select count(*) from pg_proc where pronamespace='public'::regnamespace
      and proname in ('nela_metered_window','nela_usage','nela_usage_prune','nela_usage_import','nela_dispatch_depth')
      and prosecdef and has_function_privilege('service_role',oid,'execute')
      and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute')""")=='5'
    sql(f"insert into kavelyq_private.usage_meter values('{b}',date '2001-01-01','stored_bytes',100)")
    assert rpc('nela_usage_prune()')=='1' and rpc('nela_usage_prune()')=='0'
    print('PASS usage counters, two businesses, 64 concurrent imports, rollback, private grants and bounded expiry')
