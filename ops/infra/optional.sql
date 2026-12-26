-- Standalone extension for review AFTER the eight release transactions. No cron enabled.
begin;
set local lock_timeout='3s';
create table kavelyq_private.infra_budget(
 scope text primary key, day date not null, used int not null check(used between 1 and 100), slot bigint not null
);
alter table kavelyq_private.infra_budget enable row level security;
revoke all on kavelyq_private.infra_budget from public,anon,authenticated;
create function kavelyq_private.infra_take(k text, cap int, seconds int) returns boolean
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'UTC')::date; s bigint:=floor(extract(epoch from now())/seconds);
begin
 insert into kavelyq_private.infra_budget as b values(k,d,1,s)
 on conflict(scope) do update set day=d, slot=s, used=case when b.day=d then b.used+1 else 1 end
 where b.slot<s and (b.day<d or (b.day=d and b.used<cap));
 return found;
end $$;
revoke all on function kavelyq_private.infra_take(text,int,int) from public,anon,authenticated;
create function public.nela_dispatch_slot() returns boolean language sql security definer set search_path='' as $$
 select kavelyq_private.infra_take('dispatch',96,900)
$$;
create function public.nela_health() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object(
 'stale',exists(select from public.notification_queue where channel='email' and
   ((status in ('pending','failed') and scheduled_for<now()-interval '30 minutes')
   or (status='processing' and (claimed_at is null or claimed_at<now()-interval '15 minutes')))),
 'unacknowledged',exists(select from kavelyq_private.withdrawals where acknowledged is null),
 'isolation',not exists(select from pg_class where relnamespace in ('public'::regnamespace,'kavelyq_private'::regnamespace)
   and relkind in ('r','p') and not relrowsecurity)
   and not has_function_privilege('anon','public.owner_dashboard()','execute')
   and not has_function_privilege('anon','public.owner_operations(jsonb)','execute')
   and not has_function_privilege('anon','public.staff_schedule()','execute')
   and not has_function_privilege('anon','public.owner_withdrawals(uuid)','execute')
   and (select count(*)=3 from pg_trigger where tgenabled in ('O','A') and (tgrelid,tgname) in
   (('auth.users'::regclass,'nelavudari_invitation'),('public.bookings'::regclass,'pilot_intake'),('public.waitlist_requests'::regclass,'pilot_waitlist'))))
$$;
revoke all on function public.nela_health(),public.nela_dispatch_slot() from public,anon,authenticated;
grant execute on function public.nela_health(),public.nela_dispatch_slot() to service_role;
notify pgrst,'reload schema';
commit;
