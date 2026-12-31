"""Rehearse all pending migrations transactionally on disposable Docker only.

No hosted URL, credentials or external command arguments are accepted.
"""
import hashlib,json,pathlib,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[2]
COMMAND=['docker','compose','-f',str(ROOT/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-At','-v','ON_ERROR_STOP=1']
def sql(text,check=True):
    return subprocess.run(COMMAND,input=text.encode(),stdout=subprocess.PIPE,stderr=None if check else subprocess.PIPE,check=check)
def fingerprint():
    return sql("select md5(string_agg(x,'|' order by x)) from (select pg_get_functiondef(p.oid)||coalesce(p.proacl::text,'{}') x from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','kavelyq_private') union all select n.nspname||'.'||c.relname||c.relrowsecurity::text||coalesce(c.relacl::text,'{}') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','kavelyq_private') and c.relkind='r' union all select pg_get_triggerdef(oid)||tgenabled::text from pg_trigger where not tgisinternal union all select row_to_json(p)::text from pg_policies p where schemaname in('public','kavelyq_private')) s;").stdout
paths=['audit/definer-paths.pending.sql','audit/owner-atomic-hours.pending.sql','audit/notification-adapter.pending.sql','audit/workspace.pending.sql','audit/erasure.pending.sql','audit/invitations.pending.sql','product/operations.pending.sql','product/intake.pending.sql']
base=(ROOT/'product/base.sha256').read_text().splitlines()
extensions=(ROOT/'product/extensions.sha256').read_text().splitlines()
assert [line.split()[1] for line in base]==paths
ordered=[line.split()[1] for line in extensions]
assert len(ordered)==len(set(ordered)) and set(ordered)=={str(p.relative_to(ROOT)) for p in (ROOT/'product').glob('*.pending.sql')}-set(paths)
for line in base+extensions:
    digest,filename=line.split()
    assert hashlib.sha256((ROOT/filename).read_bytes()).hexdigest()==digest,filename
parts=[]
for name in paths:
    text=(ROOT/name).read_text();assert text.count('begin;')>=1 and text.rstrip().endswith('commit;')
    # Remove only the OUTER transaction, preserving PL/pgSQL nested blocks.
    start=text.index('begin;');parts.append(text[:start]+text[start+6:text.rindex('commit;')])
before=fingerprint()
assert sql("select to_regprocedure('public.owner_set_staff_week_hours(uuid,jsonb)') is null and to_regclass('kavelyq_private.notification_delivery_events') is null;").stdout.strip()==b't'
preflight=(ROOT/'audit/release-preflight.sql').read_text()
r=sql('begin;\n'+'\n'.join(parts)+"""
do $$ begin
 if has_function_privilege('anon','public.owner_workspace(jsonb)','execute') or has_table_privilege('authenticated','public.business_action_drafts','update') then raise exception 'unsafe privileges';end if;
 begin
  insert into auth.users(id,email) values(gen_random_uuid(),'unknown@example.invalid');
  raise exception 'unknown accepted';
 exception when insufficient_privilege then if sqlerrm<>'INVITATION_REQUIRED' then raise;end if;end;
 insert into kavelyq_private.pilot_invitations values('invited@example.invalid',now()+interval '1 hour',null);
 insert into auth.users(id,email) values(gen_random_uuid(),'Invited@example.invalid');
 if not exists(select from kavelyq_private.pilot_invitations where used_at is not null) then raise exception 'invite not consumed';end if;
 begin
  insert into auth.users(id,email) values(gen_random_uuid(),'invited@example.invalid');
  raise exception 'replay accepted';
 exception when insufficient_privilege then if sqlerrm<>'INVITATION_REQUIRED' then raise;end if;end;
end $$;
"""+preflight+'\nrollback;')
report=json.loads(next(line for line in r.stdout.decode().splitlines() if line.startswith('{')))
for key in ['workspace_present','draft_writes_restricted','invitation_trigger','weekly_migration_present','notification_migration_present','anonymous_owner_rpc_denied']:assert report[key] is True,key
assert fingerprint()==before,'Dry-run rollback changed base schema'
# A drifted legacy guard must reject the migration rather than silently applying an ineffective patch.
drift="""do $$ declare definition text;begin
select pg_get_functiondef('public.complete_email_notification(uuid,text)'::regprocedure) into definition;
definition:=replace(definition,'request.jwt.claim.role','request.jwt.claim.unexpected_role');execute definition;
end $$;
"""
r=sql('begin;\n'+drift+parts[2]+'\nrollback;',check=False)
assert r.returncode!=0 and b'INCOMPATIBLE_NOTIFICATION_BASE' in r.stderr,'Drifted base was not rejected'
assert fingerprint()==before,'Failed migration left partial schema changes'
print(json.dumps({'isolated_migration_order':paths,'transactional_rollback':True,'incompatible_base_rejected':True,'failed_migration_atomic':True,'hosted_changes':False}))

# Exercise separate commits and recovery of a pre-change snapshot on a disposable clone.
import uuid
target='qa_cutover_'+uuid.uuid4().hex
db=COMMAND[:COMMAND.index('psql')]
from checkpoint import Checkpoints
vault=Checkpoints()
def save(position,name=target):
    return vault.seal(position,subprocess.check_output(db+['pg_dump','-U','postgres','-Fc',name]))
snapshot=save(0,'postgres')
subprocess.run(db+['createdb','-U','postgres',target],check=True)
def restore():
    subprocess.run(db+['pg_restore','-U','postgres','-d',target,'--clean','--if-exists','--exit-on-error','--single-transaction'],input=vault.open(snapshot),check=True)
def clone(statement):
    return subprocess.check_output(COMMAND+['-d',target],input=statement.encode()).decode().strip()
restore()
baseline=clone(preflight)
def fresh(archive):
    subprocess.run(db+['dropdb','-U','postgres',target],check=True)
    subprocess.run(db+['createdb','-U','postgres',target],check=True)
    subprocess.run(db+['pg_restore','-U','postgres','-d',target,'--exit-on-error','--single-transaction'],input=vault.open(archive),check=True)
for name in paths[:6]:
    clone((ROOT/name).read_text())
checkpoint=clone(preflight)
six=save(6)
absent="select to_regclass('kavelyq_private.site_shifts') is null and to_regclass('kavelyq_private.withdrawals') is null"
def verify_six():
    fresh(six)
    assert clone(preflight)==checkpoint and clone(absent)=='t'
verify_six()
for name in paths[6:]:
    clone((ROOT/name).read_text())
for table in 'roster_access site_shifts vendors stock_log pilot_terms pilot_grants withdrawals pilot_invitations'.split():
    assert clone(f"""select relrowsecurity and not exists(select from unnest(array['anon','authenticated']) r where has_table_privilege(r::name,c.oid,'select,insert,update,delete,truncate,references,trigger')) from pg_class c where oid='kavelyq_private.{table}'::regclass""")=='t',table
for fn in ['staff_schedule()', 'owner_withdrawals(uuid)', 'owner_operations(jsonb)', 'booking_rights(uuid,text,text,boolean)']:
    assert clone(f"""select prosecdef and 'search_path=""'=any(proconfig) and has_function_privilege('authenticated',oid,'execute') and has_function_privilege('anon',oid,'execute')={fn.startswith('booking_rights')} from pg_proc where oid='public.{fn}'::regprocedure""")=='t',fn
assert clone("""select count(*) from pg_trigger where tgenabled in ('O','A') and (tgrelid,tgname) in (('public.bookings'::regclass,'pilot_intake'),('public.bookings'::regclass,'erase_notice'),('public.bookings'::regclass,'shift_boundary'),('public.waitlist_requests'::regclass,'pilot_waitlist'),('auth.users'::regclass,'nelavudari_invitation'),('kavelyq_private.plans'::regclass,'inventory_history'))""")=='6'
print('PASS eight migrations, eight protected tables, four RPC ACLs and six triggers')
assert json.loads(clone(preflight))==report
assert clone("select count(*) from pg_proc where pronamespace='public'::regnamespace and prosecdef and proconfig=array['search_path=public'] and has_function_privilege('authenticated',oid,'execute')")=='0'
eight=save(8)
def apply_extension(path):
    assert ordered.pop(0)==path, path
    clone((ROOT/path).read_text())
apply_extension('product/commerce.pending.sql')
assert clone("select to_regclass('kavelyq_private.orders') is not null")=='t'
nine=save(9)
apply_extension('product/simulation.pending.sql')
assert clone("select to_regclass('kavelyq_private.test_ledger') is not null")=='t'
for table in 'model_policy material orders recipe capacity test_plans test_ledger sim_queue'.split():
    assert clone(f"""select relrowsecurity and not exists(select from unnest(array['anon','authenticated']) r where has_table_privilege(r::name,c.oid,'select,insert,update,delete,truncate,references,trigger')) from pg_class c where oid='kavelyq_private.{table}'::regclass""")=='t',table
for fn in ['owner_priority()', 'owner_supply(jsonb)', 'owner_sandbox(jsonb)', 'owner_simulation(boolean,boolean)']:
    assert clone(f"""select prosecdef and 'search_path=""'=any(proconfig) and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute') from pg_proc where oid='public.{fn}'::regprocedure""")=='t',fn
print('PASS commerce and simulation ACLs, eight new RLS tables')
ten=save(10)
apply_extension('product/stock-integrity.pending.sql')
assert clone("select not has_function_privilege('authenticated','kavelyq_private.protect_stock()','execute') and not has_function_privilege('anon','kavelyq_private.protect_stock()','execute')")=='t'
eleven=save(11)
apply_extension('product/salon.pending.sql')
assert clone("select not has_function_privilege('anon','public.salon_desk(jsonb)','execute') and has_function_privilege('authenticated','public.salon_desk(jsonb)','execute')")=='t'
twelve=save(12)
apply_extension('product/business.pending.sql')
assert clone("select not has_function_privilege('anon','public.business_tools(jsonb)','execute') and not has_table_privilege('authenticated','kavelyq_private.operator_history','select')")=='t'
thirteen=save(13)
apply_extension('product/visits.pending.sql')
fourteen=save(14)
apply_extension('product/administration.pending.sql')
fifteen=save(15)
apply_extension('product/portal.pending.sql')
sixteen=save(16)
apply_extension('product/site-clock.pending.sql')
seventeen=save(17)
apply_extension('product/customer-access.pending.sql')
eighteen=save(18)
apply_extension('product/nearby.pending.sql')
nineteen=save(19)
apply_extension('product/calendar-window.pending.sql')
twenty=save(20)
apply_extension('product/sandbox-allocation.pending.sql')
twentyone=save(21)
apply_extension('product/customer-sessions.pending.sql')
assert not ordered
twentytwo=save(22)
fresh(twentytwo)
clone((ROOT/'audit/isolated/guest-access.sql').read_text())
assert clone("select has_function_privilege('service_role','public.issue_customer_challenge(uuid,uuid,text,text)','execute') and not has_function_privilege('authenticated','public.issue_customer_challenge(uuid,uuid,text,text)','execute') and not has_table_privilege('anon','kavelyq_private.customer_device','select')")=='t'
print('PASS 22 device isolation and service-only issuer')
fresh(twentyone)
assert clone("select to_regclass('kavelyq_private.customer_device') is null")=="t"
clone((ROOT/'audit/isolated/guest-access.sql').read_text())
assert clone("select not has_function_privilege('anon','public.sandbox_page(timestamptz,uuid)','execute') and has_function_privilege('authenticated','public.sandbox_page(timestamptz,uuid)','execute') and not has_function_privilege('authenticated','kavelyq_private.allocate_test_sale()','execute')")=='t'
print('PASS 21 sandbox page owner boundary')
fresh(twenty)
clone((ROOT/'audit/isolated/guest-access.sql').read_text())
assert clone("select not prosecdef and has_function_privilege('anon',oid,'execute') from pg_proc where oid='public.calendar_window(text,text,text,date,boolean)'::regprocedure")=='t'
print('PASS 20 bounded calendar invoker and guest ACL')
fresh(nineteen)
assert clone("select has_function_privilege('anon','public.find_nearby(jsonb)','execute') and to_regclass('kavelyq_private.listing_pin') is not null")=='t'
assert clone("select to_regprocedure('public.calendar_window(text,text,text,date,boolean)') is null")=='t'
print('PASS 19 nearby index and calendar rollback')
fresh(eighteen)
assert clone("select not has_function_privilege('anon','public.customer_desk(jsonb)','execute') and has_function_privilege('anon','public.customer_access(jsonb)','execute') and not has_table_privilege('authenticated','kavelyq_private.customer_link','select') and not has_table_privilege('anon','kavelyq_private.benefit_request','insert')")=='t'
print('PASS 18 history and approval boundaries')
fresh(seventeen)
assert clone("select kavelyq_private.wall_instant('2030-03-31 02:15','Europe/Vienna') is null and kavelyq_private.wall_instant('2030-10-27 02:15','Europe/Vienna') is null and kavelyq_private.wall_instant('2030-10-27 03:15','Europe/Vienna')='2030-10-27 02:15+00'::timestamptz")=='t'
assert clone("select not has_function_privilege('authenticated','kavelyq_private.require_wall(timestamp,text)','execute')")=='t'
print('PASS site clock 17 and DST rejection')
fresh(sixteen)
assert clone("select to_regprocedure('kavelyq_private.wall_instant(timestamp,text)') is null")=='t'
assert clone("select not has_function_privilege('anon','public.portal_admin(jsonb)','execute') and has_function_privilege('anon','public.portal_guest(uuid,jsonb)','execute') and not has_table_privilege('authenticated','kavelyq_private.portal_pass','select')")=='t'
print('PASS portal restore 16 and access checks')
fresh(fifteen)
assert clone("select to_regclass('kavelyq_private.portal_pass') is null")=='t'
assert clone("select not has_function_privilege('anon','public.commercial_ops(jsonb)','execute') and has_function_privilege('anon','public.find_salons(jsonb)','execute')")=='t'
for table in 'stocktake return_credit reward_event templates share_rule proposal'.split():
    assert clone(f"""select relrowsecurity and not exists(select from unnest(array['anon','authenticated']) r where has_table_privilege(r::name,c.oid,'select,insert,update,delete,truncate,references,trigger')) from pg_class c where oid='kavelyq_private.{table}'::regclass""")=='t',table
print('PASS commercial restore 15 and access checks')
fresh(fourteen)
assert clone("select to_regclass('kavelyq_private.stocktake') is null")=="t"
assert clone("select not has_function_privilege('anon','public.team_time(jsonb)','execute') and has_function_privilege('anon','public.manage_visit(uuid,jsonb)','execute') and not has_table_privilege('authenticated','kavelyq_private.leave_period','select')")=='t'
print('PASS visit restore 14 and access checks')
fresh(thirteen)
assert clone("select to_regclass('kavelyq_private.leave_period') is null")=='t'
assert clone("select to_regprocedure('public.business_tools(jsonb)') is not null and to_regclass('kavelyq_private.loyalty') is not null")=='t'
for table in 'resources offering busy visit slot_offer lot benefit redemption loyalty commission campaign audience feedback listing sandbox_sale operator_history'.split():
    assert clone(f"""select relrowsecurity and not exists(select from unnest(array['anon','authenticated']) r where has_table_privilege(r::name,c.oid,'select,insert,update,delete,truncate,references,trigger')) from pg_class c where oid='kavelyq_private.{table}'::regclass""")=='t',table
for fn in ['staff_capacity()', 'business_tools(jsonb)', 'salon_desk(jsonb)']:
    assert clone(f"""select prosecdef and 'search_path=""'=any(proconfig) and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute') from pg_proc where oid='public.{fn}'::regprocedure""")=='t',fn
print('PASS 16 protected commercial tables and 3 restricted RPCs')
fresh(twelve)
assert clone("select to_regclass('kavelyq_private.benefit') is null and to_regclass('kavelyq_private.lot') is not null")=='t'
print('PASS business rollback to checkpoint 12')
fresh(eleven)
assert clone("select to_regclass('kavelyq_private.lot') is null and to_regprocedure('kavelyq_private.protect_stock()') is not null")=='t'
print('PASS salon rollback to checkpoint 11')
fresh(ten)
assert clone("select to_regprocedure('kavelyq_private.protect_stock()') is null and to_regclass('kavelyq_private.test_ledger') is not null")=='t'
print('PASS stock guard rollback to checkpoint 10')
fresh(nine)
assert clone("select to_regclass('kavelyq_private.test_ledger') is null and to_regclass('kavelyq_private.orders') is not null")=='t'
fresh(eight)
assert clone("select to_regclass('kavelyq_private.test_ledger') is null")=='t'
assert clone("select to_regclass('kavelyq_private.orders') is null and to_regclass('kavelyq_private.withdrawals') is not null")=='t' and json.loads(clone(preflight))==report
print('PASS recovered eight-migration checkpoint after commerce extension')
verify_six()
print('PASS recovered six-migration checkpoint after eight commits')
# Restore into a fresh database. --clean alone cannot remove new objects absent from the archive.
subprocess.run(db+['dropdb','-U','postgres',target],check=True)
subprocess.run(db+['createdb','-U','postgres',target],check=True)
restore()
assert clone(absent)=='t' and clone(preflight)==baseline and fingerprint()==before
print('PASS separate commits on clone and pre-cutover archive recovery to fresh database')
assert sorted(vault.digests)==[0,6,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22]
vault.close()
print('PASS encrypted CMS clone recovery at checkpoints 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 6 0')
sql((ROOT/paths[0]).read_text())
sql((ROOT/paths[4]).read_text())

