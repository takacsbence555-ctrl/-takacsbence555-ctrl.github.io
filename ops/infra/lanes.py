"""Only the populated local Docker fixture. All writes target a disposable restore."""
import sys,uuid,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'audit/isolated'))
from recovery import db
assert __debug__ and len(sys.argv)==1
name='qa_lanes_'+uuid.uuid4().hex
def sql(stmt):
    try:
        return db(['psql','-X','-qAt','-U','postgres','-d',name,'-v','ON_ERROR_STOP=1'],input=stmt.encode()).decode().strip()
    except subprocess.CalledProcessError as e:
        print(e.stderr.decode()[:400])
        raise
db(['createdb','-U','postgres',name])
try:
    db(['pg_restore','-U','postgres','-d',name,'--single-transaction','--clean','--if-exists'],input=db(['pg_dump','-U','postgres','-Fc','postgres']))
    sql((root/'ops/infra/optional.sql').read_text())
    rows=sql("""select distinct on (m.business_id) m.business_id,m.user_id from public.business_members m where role='owner'
      and kavelyq_private.business_accepts_live_operations(m.business_id)
      and not exists(select from kavelyq_private.demo_businesses where business_id=m.business_id)
      and (select count(*) from public.business_members x where x.user_id=m.user_id and x.role in ('owner','manager'))=1
      order by m.business_id limit 2""").splitlines()
    assert len(rows)==2
    a,u=rows[0].split('|')
    b,v=rows[1].split('|')
    sql(f"""insert into kavelyq_private.infra_optin values('{a}',true,true,true,true,now()+interval '1 hour');
    insert into kavelyq_private.model_policy(business_id,provider,allowance,usage_day,used) values('{a}','fixture',2,(now() at time zone 'UTC')::date,1)
    on conflict(business_id) do update set provider='fixture',allowance=2,used=1,usage_day=excluded.usage_day;""")
    for tenant,owner in [(a,u),(b,v)]:
        sql(f"""insert into public.customers(business_id,display_name,marketing_consent,email)
        select '{tenant}','Synthetic lane '||n,n%2=0,'qa'||n||'@example.invalid' from generate_series(1,100) n;
        insert into kavelyq_private.campaign(business_id,segment,title,cost,status,due,approved_by)
        values('{tenant}','all','lane-test',0,'approved',now()-interval '1 day','{owner}'),
              ('{tenant}','all','future-test',0,'approved',now()+interval '1 day','{owner}');
        insert into kavelyq_private.operator_history(business_id,actor,topic,facts,created)
        values('{tenant}','{owner}','rebook','{{}}',now()-interval '32 days');""")
    for task in ('offers','retention','campaigns'):
        rpc='public.nela_'+task+'()'
        assert sql(f"select has_function_privilege('service_role','{rpc}','execute') and not has_function_privilege('anon','{rpc}','execute') and not has_function_privilege('authenticated','{rpc}','execute')")=='t'
        assert sql('set role service_role;select '+rpc)=='t'
    assert sql(f"""select count(*) from kavelyq_private.campaign where title='lane-test' and status='simulated' and business_id='{a}'""")=='1'
    assert sql(f"""select count(*) from kavelyq_private.campaign where status='approved' and (title='future-test' or (title='lane-test' and business_id='{b}'))""")=='3'
    assert sql("""select count(*) from kavelyq_private.audience j join public.customers y on j.customer=y.id join kavelyq_private.campaign c on c.id=j.campaign
      where c.title='lane-test' and y.display_name like 'Synthetic lane %'""")=='50'
    assert sql("""select count(*) from kavelyq_private.audience j join public.customers y on j.customer=y.id join kavelyq_private.campaign c on c.id=j.campaign
      where c.title='lane-test' and (y.business_id<>c.business_id or not y.marketing_consent)""")=='0'
    assert sql(f"select count(*) from kavelyq_private.operator_history where created<now()-interval '30 days' and business_id='{a}'")=='0'
    assert int(sql(f"select count(*) from kavelyq_private.operator_history where created<now()-interval '30 days' and business_id='{b}'"))>=1
    def auth(user):
        return f"""set request.jwt.claims='{{"sub":"{user}","role":"authenticated"}}';set role authenticated;select public.nela_fixture_slot()"""
    assert sql(auth(v))=='f'
    assert sql(auth(u))=='t'
    with ThreadPoolExecutor(max_workers=8) as pool:
        results=list(pool.map(lambda _:sql("select kavelyq_private.infra_take('race',1,86400)"),range(32)))
    assert results.count('t')==1 and results.count('f')==31
    print('PASS 32 claims / one winner, two tenants, 200 synthetic contacts, 50 consented, isolated retention and AI budget')
finally:
    db(['dropdb','-U','postgres',name])
