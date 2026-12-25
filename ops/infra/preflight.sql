-- Metadata only. Check baseline separately via audit/release-preflight.sql.
with wanted(name) as (values ('roster_access'),('site_shifts'),('vendors'),('stock_log'),('pilot_terms'),('pilot_grants'),('withdrawals'),('pilot_invitations')),
rels as (select to_regclass('kavelyq_private.'||name) oid from wanted),
tr(tab,n) as (values ('public.bookings','pilot_intake'),('public.waitlist_requests','pilot_waitlist'),('public.bookings','erase_notice'),('public.bookings','shift_boundary'),('kavelyq_private.plans','inventory_history'),('auth.users','nelavudari_invitation')),
f as (select to_regprocedure('public.staff_schedule()') stafffn, to_regprocedure('public.owner_withdrawals(uuid)') ack, to_regprocedure('public.owner_operations(jsonb)') op,to_regprocedure('public.booking_rights(uuid,text,text,boolean)') rights)
select
 (select count(*) from rels join pg_class using(oid) where relrowsecurity and not has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') and not has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) as protected_tables_expected_8,
 (select count(*) from tr join pg_trigger on tgrelid=to_regclass(tab) and tgname=n and tgenabled in ('O','A')) as enabled_triggers_expected_6,
 coalesce(has_function_privilege('authenticated',op,'EXECUTE') and not has_function_privilege('anon',op,'EXECUTE'),false) as owner_acl,
 coalesce(has_function_privilege('authenticated',rights,'EXECUTE') and has_function_privilege('anon',rights,'EXECUTE'),false) as rights_acl,
 exists(select from pg_extension where extname='btree_gist') as btree_gist,
 not has_schema_privilege('anon','public','CREATE') and not has_schema_privilege('authenticated','public','CREATE') as restricted_schema,
 (select count(*) from pg_proc where oid in (stafffn,ack) and has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE')) as protected_rpcs_expected_2,
 (select count(*) from pg_proc where oid in (op,rights,stafffn,ack) and prosecdef and 'search_path=""'=any(proconfig)) as fixed_path_expected_4
from f;
