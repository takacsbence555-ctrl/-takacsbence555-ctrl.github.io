"""Only after local onboarding tests. No network destinations outside loopback."""
import json, pathlib, subprocess, urllib.request, urllib.error, time
root = pathlib.Path(__file__).resolve().parents[2]
def sql(statement):
    return subprocess.check_output(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-At','-v','ON_ERROR_STOP=1'],input=statement.encode()).decode().strip()
assert sql("select current_database()") == 'postgres'
sql((root/'audit/invitations.pending.sql').read_text())
sql("""insert into kavelyq_private.pilot_invitations(email,expires_at) values
 ('allowed@example.invalid',now()+interval '1 hour'),('expired@example.invalid',now()-interval '1 day')""")
client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def request(address,create=True):
    data=json.dumps(dict(email=address+'@example.invalid',create_user=create)).encode()
    try:
        with client.open(urllib.request.Request('http://127.0.0.1:9999/otp',data,{'Content-Type':'application/json'}),timeout=10) as r:
            return r.status
    except urllib.error.HTTPError as error:
        return error.code
for name in ['unknown','expired']:
    assert request(name)>=400
    assert sql("select count(*) from auth.users where email in ('unknown@example.invalid','expired@example.invalid')")=='0'
assert request('allowed')==200
assert sql("select count(*) from kavelyq_private.pilot_invitations where used_at is not null")=='1'
time.sleep(2)
assert request('allowed',False)==200
def recipients():
    with client.open('http://127.0.0.1:8025/api/v1/messages',timeout=10) as r:
        return [t['Address'] for m in json.load(r)['messages'] for t in m['To']]
for _ in range(10):
    addresses=recipients()
    if addresses.count('allowed@example.invalid')>=2:break
    time.sleep(.5)
assert addresses.count('allowed@example.invalid')>=2
assert not {'unknown@example.invalid','expired@example.invalid'}.intersection(addresses)
print('PASS local GoTrue unknown and expired denied, invitation consumed, returning OTP delivered to local sink')

sql((root/'product/intake.pending.sql').read_text())
sql('\n'.join(line for line in (root/'product/simulation.pending.sql').read_text().splitlines() if ' on kavelyq_private.withdrawals ' in line))
sql((root/'product/stock-integrity.pending.sql').read_text())
sql((root/'audit/isolated/product.sql').read_text())
print('PASS product closed intake, entitlement, withdrawal replay, site conflicts, cross-tenant staff and material ledger')
print('PASS priority quota, fractional purchasing, valuation, recipe and weekly roster')

# Independent PostgreSQL sessions. Use one of the disposable synthetic owners.
from concurrent.futures import ThreadPoolExecutor
tenant,user=sql("select business_id,user_id from public.business_members m where role='owner' and kavelyq_private.business_accepts_live_operations(m.business_id) and not exists(select from kavelyq_private.demo_businesses where business_id=m.business_id) and (select count(*) from public.business_members where user_id=m.user_id and role in ('owner','manager'))=1 limit 1").split('|')
sql(f"insert into kavelyq_private.model_policy(business_id,provider,allowance) values('{tenant}','fixture',3)")
def claim(_):
    return sql(f"""begin;
    set local role authenticated;
    select set_config('request.jwt.claims',jsonb_build_object('sub','{user}','role','authenticated')::text,true);
    select public.owner_priority()->>'provider';
    commit;""").splitlines()[-2]
with ThreadPoolExecutor(max_workers=6) as pool:
    results=list(pool.map(claim,range(12)))
assert results.count('fixture')==3 and results.count('rules')==9,results
sql(f"delete from kavelyq_private.model_policy where business_id='{tenant}'")
print('PASS 12 independent connections competing for 3 daily model slots')
# Identical scheduled campaign approvals must have exactly one winner.
campaign=sql(f"""insert into kavelyq_private.campaign(business_id,segment,title,cost,due)
values('{tenant}','all','Approval concurrency test',100,now()) returning id;""").splitlines()[0]
def approve(_):
    return sql(f"""begin;
    set local role authenticated;
    select set_config('request.jwt.claims',jsonb_build_object('sub','{user}','role','authenticated')::text,true);
    do $test$
    begin
      perform public.business_tools(jsonb_build_object('op','approve','id','{campaign}'));
      perform set_config('test.outcome','won',true);
    exception when raise_exception then
      if sqlerrm<>'CAMPAIGN_STATE' then raise;end if;
      perform set_config('test.outcome','rejected',true);
    end $test$;
    select current_setting('test.outcome');
    commit;""").splitlines()[-2]
with ThreadPoolExecutor(max_workers=6) as pool:
    results=list(pool.map(approve,range(12)))
assert results.count('won')==1 and results.count('rejected')==11,results
sql(f"delete from kavelyq_private.campaign where id='{campaign}' and business_id='{tenant}'")
print('PASS campaign approval race with 12 clients and one transition')
