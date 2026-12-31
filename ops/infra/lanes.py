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
        print("Isolated SQL check failed. Raw database error withheld.")
        raise
db(['createdb','-U','postgres',name])
try:
    db(['pg_restore','-U','postgres','-d',name,'--single-transaction','--clean','--if-exists'],input=db(['pg_dump','-U','postgres','-Fc','postgres']))
    sql((root/'ops/infra/optional.sql').read_text())
    # Reuse the product fixture without editing it. Check the transition before any guest poll.
    scenario=(root/'audit/isolated/product.sql').read_text()
    anchor=" assert public.waitlist_offer(ticket,(chosen->>'offer')::uuid)='{}'::jsonb;"
    assert scenario.count(anchor)==1 and scenario.startswith("begin;") and scenario.rstrip().endswith("rollback;")
    sql(scenario.replace(anchor,"""
 insert into kavelyq_private.infra_optin(business_id,offers,until_at) values(b,true,now()+interval '1 hour');
 assert public.nela_offers();
 assert exists(select from kavelyq_private.slot_offer z join public.waitlist_requests w on w.id=z.request
   where z.business_id=b and w.manage_token=second_ticket and z.expires>now() and z.claimed is null);
 assert not public.nela_offers();
""" + anchor))
    print("PASS independent scheduled offer rotation before guest polling and duplicate rejection")

    rows=sql("""select distinct on (m.business_id) m.business_id,m.user_id from public.business_members m where role='owner'
      and kavelyq_private.business_accepts_live_operations(m.business_id)
      and not exists(select from kavelyq_private.demo_businesses where business_id=m.business_id)
      and (select count(*) from public.business_members x where x.user_id=m.user_id and x.role in ('owner','manager'))=1
      order by m.business_id limit 2""").splitlines()
    assert len(rows)==2
    a,u=rows[0].split('|')
    b,v=rows[1].split('|')
    sql(f"""insert into kavelyq_private.infra_optin values('{a}',true,true,true,true,true,now()+interval '1 hour');
    insert into kavelyq_private.model_policy(business_id,provider,allowance,usage_day,used) values('{a}','fixture',2,(now() at time zone 'UTC')::date,1)
    on conflict(business_id) do update set provider='fixture',allowance=2,used=1,usage_day=excluded.usage_day;""")
    for tenant,owner in [(a,u),(b,v)]:
        sql(f"""insert into public.customers(business_id,display_name,marketing_consent,email)
        select '{tenant}','Synthetic lane '||n,n%2=0,'qa'||n||'@example.invalid' from generate_series(1,100) n;
        insert into kavelyq_private.campaign(business_id,segment,title,cost,status,due,approved_by)
        values('{tenant}','all','lane-test',0,'approved',now()-interval '1 day','{owner}'),
              ('{tenant}','all','future-test',0,'approved',now()+interval '1 day','{owner}');
        update kavelyq_private.campaign set message='A',variant_b='B' where business_id='{tenant}' and title='lane-test';
        insert into kavelyq_private.customer_device(customer,business_id,purpose,digest,expires)
        select id,business_id,'device',sha256(uuid_send(gen_random_uuid())),now()+case when display_name='Synthetic lane 1' then interval '-2 minutes' else interval '10 minutes' end
        from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2') and business_id='{tenant}';
        insert into kavelyq_private.customer_link(customer,business_id,purpose,digest,expires)
        select id,business_id,'history',sha256(uuid_send(gen_random_uuid())),now()-interval '2 minutes'
        from public.customers where business_id='{tenant}' and display_name='Synthetic lane 1';
        insert into kavelyq_private.portal_pass(customer,business_id,code,expires)
        select id,business_id,sha256(uuid_send(gen_random_uuid())),now()+case when display_name='Synthetic lane 1' then interval '-1 minute' else interval '10 minutes' end
        from public.customers where business_id='{tenant}' and display_name in ('Synthetic lane 1','Synthetic lane 2');
        insert into kavelyq_private.operator_history(business_id,actor,topic,facts,created)
        values('{tenant}','{owner}','rebook','{{}}',now()-interval '32 days');""")
        sql(f"""insert into kavelyq_private.benefit(business_id,customer,kind,expires,issued,balance)
            select '{tenant}',id,'membership',current_date+1,3,3 from public.customers
            where business_id='{tenant}' and display_name='Synthetic lane 1'""")
    assert sql("begin;select public.nela_renewals();rollback;")=='t'
    assert sql(f"select count(*) from kavelyq_private.portal_pass where customer in (select id from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2')) and business_id='{a}' and expires<=now()")=='1'
    assert sql(f"select count(*) from kavelyq_private.portal_pass where customer in (select id from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2')) and business_id='{a}' and expires>now()")=='1'
    assert sql(f"select count(*) from kavelyq_private.portal_pass where customer in (select id from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2')) and business_id='{b}'")=='2'
    assert sql("select count(*) from kavelyq_private.renewal_review")=='0'
    assert sql("select count(*) from kavelyq_private.infra_budget where scope='renewals'")=='0'
    sql("alter table kavelyq_private.renewal_review add constraint simulated_failure check(false)")
    for attempt in range(1,6):
        assert sql("select public.nela_renewals() is null")=='t'
        assert sql(f"select failures={attempt} and retry_at>now() and error_code='23514' from kavelyq_private.lane_state where task='renewals'")=='t'
        if attempt<5: assert sql('select public.nela_renewals()')=='f'
        sql("update kavelyq_private.lane_state set retry_at=now() where task='renewals'")
    sql("alter table kavelyq_private.renewal_review drop constraint simulated_failure")
    assert sql('select public.nela_renewals() is null')=='t'
    sql("update kavelyq_private.lane_state set failures=0,retry_at=null where task='renewals'")
    for task in ('offers','retention','campaigns','renewals'):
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
    assert sql(f"select count(*) from kavelyq_private.renewal_review r join kavelyq_private.benefit t on t.id=r.benefit where t.business_id='{a}' and t.balance=3")=='1'
    assert sql(f"select count(*) from kavelyq_private.portal_pass where customer in (select id from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2')) and business_id='{a}' and expires<=now()")=='0'
    assert sql(f"select count(*) from kavelyq_private.portal_pass where customer in (select id from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2')) and business_id='{a}' and expires>now()")=='1'
    assert sql(f"select count(*) from kavelyq_private.portal_pass where customer in (select id from public.customers where display_name in ('Synthetic lane 1','Synthetic lane 2')) and business_id='{b}'")=='2'
    assert sql("select count(*) from kavelyq_private.audience j join kavelyq_private.campaign c on c.id=j.campaign where c.title='lane-test' and j.arm<>case when get_byte(uuid_send(j.customer),0)%2=1 then 'B' else 'A' end")=='0'
    assert sql(f"select count(*) from kavelyq_private.customer_link l join public.customers y on y.id=l.customer where y.display_name='Synthetic lane 1' and l.business_id='{a}'")=='0'
    assert sql(f"select count(*) from kavelyq_private.customer_link l join public.customers y on y.id=l.customer where y.display_name='Synthetic lane 1' and l.business_id='{b}'")=='1'
    for tenant,expected in [(a,'1'),(b,'2')]:
        assert sql(f"select count(*) from kavelyq_private.customer_device d join public.customers c on d.customer=c.id where c.display_name in ('Synthetic lane 1','Synthetic lane 2') and d.business_id='{tenant}'")==expected
    print('PASS consented A/B assignment and selective expiry of portal credentials')
    assert sql("select count(*) from kavelyq_private.renewal_review")=='1'
    assert sql("select not has_function_privilege('authenticated','public.nela_ops_status()','execute') and not has_function_privilege('anon','public.nela_ops_status()','execute')")=='t'
    assert sql("set role service_role;select jsonb_array_length(public.nela_ops_status()->'lanes')")=='4'
    print('PASS aborted job rollback, five retries including initial failure, dead-letter gate, manual recovery, membership review only')
    def auth(user):
        return f"""set request.jwt.claims='{{"sub":"{user}","role":"authenticated"}}';set role authenticated;select public.nela_fixture_slot()"""
    assert sql(auth(v))=='f'
    assert sql(auth(u))=='t'
    with ThreadPoolExecutor(max_workers=16) as pool:
        results=list(pool.map(lambda _:sql("select kavelyq_private.infra_take('race',1,86400)"),range(128)))
    assert results.count('t')==1 and results.count('f')==127
    print('PASS 128 claims / one winner, two tenants, 200 synthetic contacts, 50 consented, isolated retention and AI budget')
    stamp=sql("select floor(extract(epoch from now()))::bigint")
    attempt=f"set role service_role;select public.nela_brevo_event(repeat('b',64),'delivered',{stamp})"
    with ThreadPoolExecutor(max_workers=20) as pool:
        results=list(pool.map(lambda _:sql(attempt),range(160)))
    assert results.count('t')==1 and results.count('f')==159
    assert sql("select count(*) from kavelyq_private.brevo_inbox")=='1'
    assert sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and left(proname,5)='nela_' and has_function_privilege('anon',oid,'execute')")=='0'
    assert sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and left(proname,5)='nela_' and proname<>'nela_fixture_slot' and has_function_privilege('authenticated',oid,'execute')")=='0'
    assert sql("""insert into kavelyq_private.brevo_inbox(ref,kind,stamp)
        select lpad(to_hex(n),64,'0'),'request',1 from generate_series(1,10000) n;
        select public.nela_ops_status()->>'brevo_pending'""")=='10001'
    print('PASS 160 concurrent webhook attempts, one entry, 10001 synthetic ledger rows, ops role isolation')
    from gate_ci import exercise,close
    exercise(sql,a,b)
    from usage_ci import measure
    measure(sql,a,b)
    # The isolate has no database access and should report independently of browser failures.
    native=subprocess.Popen([sys.executable,str(root/'ops/infra/workerd-ci.py')])
    try:
        from scale_ci import exercise as scale
        scale(sql,a,b)
        from upgrade_ci import upgrade
        upgrade(sql,name)
        from recovery_ops import rehearse
        rehearse(name)
    finally:
        native_status=native.wait(timeout=180)
    close(sql)
    from loopback import run
    sql((root/'ops/infra/booking_fixture.sql').read_text())
    print('PASS two isolated booking catalogs and nonempty calendar windows')
    account=sql("""insert into public.customers(business_id,display_name,email)
        select id,'QA isolated device','qa-device@example.invalid' from public.businesses where public_slug='qa-locked-beauty'
        returning business_id||'|'||id""")
    sql("""with contact as (insert into public.customers(business_id,display_name,email)
          select id,'QA verified','allowed@example.invalid' from public.businesses where public_slug='qa-locked-beauty'
          returning id,business_id)
        insert into kavelyq_private.proven_contact(business_id,customer_id,subject_id,evidence,valid_until)
         select c.business_id,c.id,u.id,gen_random_uuid(),now()+interval '1 hour' from contact c,auth.users u
         where u.email='allowed@example.invalid'""")
    sql((root/'ops/infra/fleet.sql').read_text())
    run(name,account)
    sql((root/'ops/infra/fleet_verify.sql').read_text())
    print('PASS 60 unique committed bookings, one event each, prepare replay, hold, address change and uncertain review')
    sql((root/'ops/infra/identity_ci.sql').read_text())
    print('PASS synthetic customer token insufficient, one-use code, history logout and replay denial')
    assert native_status==0,'native Worker smoke failed'
finally:
    db(['dropdb','-U','postgres',name])
