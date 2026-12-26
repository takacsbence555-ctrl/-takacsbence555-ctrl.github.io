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
sql((root/'product/commerce.pending.sql').read_text())
sql((root/'audit/isolated/product.sql').read_text())
print('PASS product closed intake, entitlement, withdrawal replay, site conflicts, cross-tenant staff and material ledger')
print('PASS priority quota, fractional purchasing, valuation, recipe and weekly roster')
