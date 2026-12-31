"""Only populated isolated lane clones. Existing optional v1 -> v2 and dry rollback."""
from pathlib import Path
import hashlib,re
root=Path(__file__).parent
def upgrade(sql,name):
    if not re.fullmatch('qa_lanes_[0-9a-f]{32}',name):raise ValueError('isolated only')
    body=(root/'upgrade_v2.sql').read_text()
    digest=hashlib.sha256(body.encode()).hexdigest()
    setup="""begin;
set local lock_timeout='3s';
select pg_advisory_xact_lock(31801231);
do $guard$
begin
 if current_database() !~ '^qa_lanes_[0-9a-f]{32}$' or
 to_regprocedure('public.nela_review(uuid,uuid,uuid,text,uuid,boolean)') is null or
 to_regprocedure('public.nela_reserve_cost(uuid,uuid,bigint)') is null or
 to_regprocedure('public.issue_customer_challenge(uuid,uuid,text,text)') is null or
 to_regclass('kavelyq_private.usage_meter') is null then raise exception 'INVALID_BASE';end if;
end $guard$;
create table if not exists kavelyq_private.infra_revision(
 revision int primary key, digest text not null, applied timestamptz not null default now());
alter table kavelyq_private.infra_revision enable row level security;
revoke all on kavelyq_private.infra_revision from public,anon,authenticated,service_role;
select not exists(select from kavelyq_private.infra_revision where revision=2) as needed
\\gset
\\if :needed
"""
    end=f"""
insert into kavelyq_private.infra_revision(revision,digest) values(2,'{digest}');
\\endif
do $guard$
begin
 if (select max(revision) from kavelyq_private.infra_revision)<>2 or
 not exists(select from kavelyq_private.infra_revision where revision=2 and digest='{digest}') or
 to_regclass('kavelyq_private.proven_contact') is null or
 not exists(select from pg_trigger where tgrelid='public.bookings'::regclass and tgname='capture_booking_event' and tgenabled='O') or
 (select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in
 ('nela_recipient','nela_prepare_event','nela_issue_bound') and prosecdef and has_function_privilege('service_role',oid,'execute')
 and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute'))<>3
 then raise exception 'REVISION_DRIFT';end if;
end $guard$;
"""
    def pins():
        return [sql(f"select md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) from kavelyq_private.{table} t")
                for table in ('delivery_job','delivery_proof','spend_ticket','usage_meter','customer_device')]
    before=pins()
    migration=setup+body+end
    sql(migration+'rollback;')
    assert sql("select to_regclass('kavelyq_private.infra_revision') is null")=='t'
    for _ in range(2):sql(migration+'commit;')
    assert sql('select count(*) from kavelyq_private.infra_revision')=='1' and before==pins()
    print('PASS v1 to v2 optional upgrade, rollback, repeat, ACLs and five unchanged populations')
