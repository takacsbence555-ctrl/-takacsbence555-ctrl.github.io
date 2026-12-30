-- Standalone extension for review AFTER all 22 release transactions. No cron enabled.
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
 retention boolean not null default false, renewals boolean not null default false, fixture boolean not null default false,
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

create function kavelyq_private.run_offers() returns boolean language plpgsql security definer set search_path='' as $$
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

create function kavelyq_private.run_campaigns() returns boolean language plpgsql security definer set search_path='' as $$
declare c kavelyq_private.campaign;
begin
 if not kavelyq_private.infra_take('campaigns',96,900) then return false;end if;
 for c in select k.* from kavelyq_private.campaign k join kavelyq_private.infra_optin o using(business_id)
 join public.business_members m on m.business_id=k.business_id and m.user_id=k.approved_by and m.role='owner'
 where o.campaigns and o.until_at>now() and k.status='approved' and k.due<=now()
 and kavelyq_private.business_accepts_live_operations(k.business_id)
 order by k.due,k.id limit 20 for update of k skip locked loop
 insert into kavelyq_private.audience(campaign,customer) select c.id,y.id from public.customers y
 where y.business_id=c.business_id and y.deleted_at is null and y.marketing_consent and y.email is not null
 and (c.segment='all' or (c.segment='regular' and y.visit_count>=3) or (c.segment='new' and y.visit_count=0)
 or (c.segment='due' and y.next_due_at<now())) for share;
 update kavelyq_private.campaign set status='simulated',processed=clock_timestamp() where id=c.id;
 end loop;
 return true;
end $$;

create function kavelyq_private.run_retention() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not kavelyq_private.infra_take('retention',24,3600) then return false;end if;
 delete from kavelyq_private.customer_device where id in (select d.id from kavelyq_private.customer_device d
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now() and d.expires<=now()
 order by d.expires limit 500 for update of d skip locked) and expires<=now();
 delete from kavelyq_private.customer_link where ctid in (select l.ctid from kavelyq_private.customer_link l
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now() and l.expires<=now()
 order by l.expires limit 500 for update of l skip locked);
 delete from kavelyq_private.portal_pass where customer in (select p.customer from kavelyq_private.portal_pass p
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now()
 and p.expires<=now() order by p.expires limit 500 for update of p skip locked) and expires<=now();
 delete from kavelyq_private.sim_queue where ctid in (select s.ctid from kavelyq_private.sim_queue s
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now()
 and s.checked<now()-interval '90 days' and s.state in ('failed','simulated','blocked')
 order by s.checked limit 500 for update of s skip locked);
 delete from kavelyq_private.operator_history where id in (select h.id from kavelyq_private.operator_history h
 join kavelyq_private.infra_optin o using(business_id) where o.retention and o.until_at>now()
 and h.created<now()-interval '30 days' order by h.created limit 500 for update of h skip locked);
 return true;
end $$;
revoke all on function kavelyq_private.run_offers(),kavelyq_private.run_campaigns(),kavelyq_private.run_retention() from public,anon,authenticated;
-- A review is not an entitlement change. No auto-debit, invoice, extension or message.
create table kavelyq_private.renewal_review(
 benefit uuid references kavelyq_private.benefit on delete cascade, expires date, created timestamptz not null default now(), primary key(benefit,expires));
alter table kavelyq_private.renewal_review enable row level security;
revoke all on kavelyq_private.renewal_review from public,anon,authenticated;
create function kavelyq_private.run_renewals() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not kavelyq_private.infra_take('renewals',24,3600) then return false;end if;
 delete from kavelyq_private.renewal_review r where not exists(
 select from kavelyq_private.benefit t join public.businesses b on b.id=t.business_id
 join kavelyq_private.infra_optin o on o.business_id=b.id
 join public.customers c on c.id=t.customer and c.business_id=b.id
 where t.id=r.benefit and t.expires=r.expires and t.kind='membership' and not exists(select from kavelyq_private.reward_event e where e.source=t.id and e.action='renew') and o.renewals and o.until_at>now() and c.deleted_at is null
 and t.expires>=(now() at time zone b.timezone)::date-7 and kavelyq_private.business_accepts_live_operations(b.id));
 insert into kavelyq_private.renewal_review(benefit,expires)
 select t.id,t.expires from kavelyq_private.benefit t join public.businesses b on b.id=t.business_id
 join kavelyq_private.infra_optin o on o.business_id=b.id join public.customers c on c.id=t.customer and c.business_id=b.id
 where t.kind='membership' and not exists(select from kavelyq_private.reward_event e where e.source=t.id and e.action='renew') and o.renewals and o.until_at>now() and c.deleted_at is null
 and kavelyq_private.business_accepts_live_operations(b.id)
 and t.expires between (now() at time zone b.timezone)::date-7 and (now() at time zone b.timezone)::date+7
 and not exists(select from kavelyq_private.renewal_review x where x.benefit=t.id and x.expires=t.expires)
 order by t.expires,t.id limit 250 on conflict do nothing;
 return true;
end $$;
revoke all on function kavelyq_private.run_renewals() from public,anon,authenticated;
create table kavelyq_private.lane_state(
 task text primary key, failures int not null default 0 check(failures between 0 and 5),
 retry_at timestamptz, succeeded timestamptz, error_code text);
alter table kavelyq_private.lane_state enable row level security;
revoke all on kavelyq_private.lane_state from public,anon,authenticated;
insert into kavelyq_private.lane_state(task) values ('offers'),('campaigns'),('retention'),('renewals');
create function kavelyq_private.tick(k text) returns boolean language plpgsql security definer set search_path='' as $$
declare s kavelyq_private.lane_state; done boolean;
begin
 select * into s from kavelyq_private.lane_state where task=k for update skip locked;
 if not found then return false;end if;
 if s.failures>=5 then return null;end if;
 if s.retry_at>now() then return false;end if;
 begin
  done:=case k when 'offers' then kavelyq_private.run_offers() when 'campaigns' then kavelyq_private.run_campaigns()
   when 'retention' then kavelyq_private.run_retention() when 'renewals' then kavelyq_private.run_renewals() end;
  if done then update kavelyq_private.lane_state set failures=0,retry_at=null,succeeded=clock_timestamp(),error_code=null where task=k;end if;
  return done;
 exception when others then
  update kavelyq_private.lane_state set failures=failures+1,retry_at=now()+make_interval(mins=>(5<<failures)),error_code=sqlstate where task=k;
  return null;
 end;
end $$;
revoke all on function kavelyq_private.tick(text) from public,anon,authenticated;
create function public.nela_offers() returns boolean language sql security definer set search_path='' as $$ select kavelyq_private.tick('offers') $$;
revoke all on function public.nela_offers() from public,anon,authenticated;
grant execute on function public.nela_offers() to service_role;
create function public.nela_campaigns() returns boolean language sql security definer set search_path='' as $$ select kavelyq_private.tick('campaigns') $$;
revoke all on function public.nela_campaigns() from public,anon,authenticated;
grant execute on function public.nela_campaigns() to service_role;
create function public.nela_retention() returns boolean language sql security definer set search_path='' as $$ select kavelyq_private.tick('retention') $$;
revoke all on function public.nela_retention() from public,anon,authenticated;
grant execute on function public.nela_retention() to service_role;
create function public.nela_renewals() returns boolean language sql security definer set search_path='' as $$ select kavelyq_private.tick('renewals') $$;
revoke all on function public.nela_renewals() from public,anon,authenticated;
grant execute on function public.nela_renewals() to service_role;
-- Minimal pseudonymous evidence. Never authoritative for delivery, identity or consent.
create table kavelyq_private.brevo_inbox(
 ref text not null check(ref ~ '^[0-9a-f]{64}$'),
 kind text not null check(kind in ('request','deferred','delivered','soft_bounce','hard_bounce','invalid_email','spam','blocked','unsubscribed')),
 stamp bigint not null, received timestamptz not null default now(), checked timestamptz,
 primary key(ref,kind,stamp));
alter table kavelyq_private.brevo_inbox enable row level security;
revoke all on kavelyq_private.brevo_inbox from public,anon,authenticated;
create index brevo_pending on kavelyq_private.brevo_inbox(received) where checked is null;
create function public.nela_brevo_event(p_ref text,p_kind text,p_stamp bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_stamp not between extract(epoch from now())-86400 and extract(epoch from now())+120 then raise exception 'event time';end if;
 insert into kavelyq_private.brevo_inbox(ref,kind,stamp) values(p_ref,p_kind,p_stamp) on conflict do nothing;
 return found;
end $$;
revoke all on function public.nela_brevo_event(text,text,bigint) from public,anon,authenticated;
grant execute on function public.nela_brevo_event(text,text,bigint) to service_role;
create function public.nela_ops_status() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('health',public.nela_health(),
 'snapshot',clock_timestamp(),
 'brevo_pending',(select count(*) from kavelyq_private.brevo_inbox where checked is null),
 'brevo_overdue',exists(select from kavelyq_private.brevo_inbox where checked is null and received<now()-interval '24 hours'),
 'lanes',(select jsonb_agg(to_jsonb(s) order by task) from kavelyq_private.lane_state s),
 'reviews',(select count(*) from kavelyq_private.renewal_review),
 'dead_email',(select count(*) from public.notification_queue where channel='email' and status='failed' and attempt_count>=5),
 'slots',(select jsonb_object_agg(scope,used) from kavelyq_private.infra_budget where day=(now() at time zone 'UTC')::date))
$$;
revoke all on function public.nela_ops_status() from public,anon,authenticated;
grant execute on function public.nela_ops_status() to service_role;
notify pgrst,'reload schema';
commit;
