-- Standalone extension for review AFTER all 14 release transactions. No cron enabled.
begin;
set local lock_timeout='3s';
create table kavelyq_private.infra_budget(
 scope text primary key, day date not null, used int not null check(used between 1 and 288), slot bigint not null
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
-- No tenant is opted in automatically. Campaigns are simulations only.
create table kavelyq_private.infra_optin(
 business_id uuid primary key references public.businesses on delete cascade,
 offers boolean not null default false, campaigns boolean not null default false,
 retention boolean not null default false, fixture boolean not null default false,
 until_at timestamptz not null);
alter table kavelyq_private.infra_optin enable row level security;
revoke all on kavelyq_private.infra_optin from public,anon,authenticated;

create function public.nela_fixture_slot() returns boolean language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner();
begin
 if not exists(select from kavelyq_private.infra_optin o join kavelyq_private.model_policy m using(business_id)
 where o.business_id=b and o.fixture and o.until_at>now() and m.provider='fixture' and m.allowance>0
 and m.usage_day=(now() at time zone 'UTC')::date and m.used between 1 and m.allowance) then return false;end if;
 return kavelyq_private.infra_take('fixture',8,900);
end $$;
revoke all on function public.nela_fixture_slot() from public,anon;
grant execute on function public.nela_fixture_slot() to authenticated;

create function public.nela_offers() returns boolean language plpgsql security definer set search_path='' as $$
declare r record;
begin
 if not kavelyq_private.infra_take('offers',288,300) then return false;end if;
 for r in select h.business_id,h.service from kavelyq_private.slot_offer h
 join kavelyq_private.infra_optin o using(business_id)
 join kavelyq_private.pilot_terms p using(business_id)
 where o.offers and o.until_at>now() and p.intake='reservation' and p.waitlist and p.valid_until>now()
 and h.expires<=now() and h.claimed is null and kavelyq_private.business_accepts_live_operations(h.business_id)
 group by h.business_id,h.service order by min(h.expires) limit 8 loop
 perform kavelyq_private.advance_offers(r.business_id,r.service);
 end loop;
 return true;
end $$;

create function public.nela_campaigns() returns boolean language plpgsql security definer set search_path='' as $$
declare c kavelyq_private.campaign;
begin
 if not kavelyq_private.infra_take('campaigns',96,900) then return false;end if;
 for c in select k.* from kavelyq_private.campaign k join kavelyq_private.infra_optin o using(business_id)
 join public.business_members m on m.business_id=k.business_id and m.user_id=k.approved_by and m.role='owner'
 where o.campaigns and o.until_at>now() and k.status='approved' and k.due<=now()
 and kavelyq_private.business_accepts_live_operations(k.business_id)
 order by k.due,k.id limit 20 for update of k skip locked loop
 insert into kavelyq_private.audience select c.id,y.id from public.customers y
 where y.business_id=c.business_id and y.deleted_at is null and y.marketing_consent and y.email is not null
 and (c.segment='all' or (c.segment='regular' and y.visit_count>=3) or (c.segment='new' and y.visit_count=0)
 or (c.segment='due' and y.next_due_at<now())) for share;
 update kavelyq_private.campaign set status='simulated',processed=clock_timestamp() where id=c.id;
 end loop;
 return true;
end $$;

create function public.nela_retention() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not kavelyq_private.infra_take('retention',24,3600) then return false;end if;
 delete from kavelyq_private.sim_queue where ctid in (select s.ctid from kavelyq_private.sim_queue s
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now()
 and s.checked<now()-interval '90 days' and s.state in ('failed','simulated','blocked')
 order by s.checked limit 500 for update of s skip locked);
 delete from kavelyq_private.operator_history where id in (select h.id from kavelyq_private.operator_history h
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now()
 and h.created<now()-interval '30 days' order by h.created limit 500 for update of h skip locked);
 return true;
end $$;
revoke all on function public.nela_offers(),public.nela_campaigns(),public.nela_retention() from public,anon,authenticated;
grant execute on function public.nela_offers(),public.nela_campaigns(),public.nela_retention() to service_role;
notify pgrst,'reload schema';
commit;
