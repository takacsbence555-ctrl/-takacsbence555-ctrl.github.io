-- Fresh isolated optional extension after controls.sql. UTC operations telemetry, never a fiscal ledger.
begin;
set local lock_timeout='3s';
create table kavelyq_private.usage_meter(
 business_id uuid not null references public.businesses on delete cascade,
 day date not null, metric text not null, amount bigint not null check(amount between 0 and 9007199254740991),
 primary key(business_id,day,metric)
);
alter table kavelyq_private.usage_meter enable row level security;
revoke all on kavelyq_private.usage_meter from public,anon,authenticated;
create index usage_meter_expiry on kavelyq_private.usage_meter(day);
create function kavelyq_private.count_usage(b uuid,k text,n bigint) returns void
language sql security definer set search_path='' as $$
 insert into kavelyq_private.usage_meter as u(business_id,day,metric,amount)
 select b,(statement_timestamp() at time zone 'UTC')::date,k,n where n>0
 on conflict(business_id,day,metric) do update set amount=u.amount+excluded.amount
$$;
revoke all on function kavelyq_private.count_usage(uuid,text,bigint) from public,anon,authenticated,service_role;

-- Enforce the tenant relationship when the existing queue leases a row.
-- Individual foreign keys do not enforce a common business.
create function kavelyq_private.guard_mail_scope() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.channel='email' and new.status='processing' and (
   (new.customer_id is not null and not exists(select from public.customers c where c.id=new.customer_id and c.business_id=new.business_id))
   or (new.booking_id is not null and not exists(select from public.bookings r where r.id=new.booking_id and r.business_id=new.business_id
    and (new.customer_id is null or r.customer_id=new.customer_id)))) then
   new.status:='cancelled';new.last_error:='TENANT_SCOPE_MISMATCH';
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.guard_mail_scope() from public,anon,authenticated,service_role;
create trigger nela_guard_mail before insert or update of status,business_id,customer_id,booking_id,channel
 on public.notification_queue for each row execute function kavelyq_private.guard_mail_scope();

create function kavelyq_private.track_usage() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='bookings' then
  perform kavelyq_private.count_usage(new.business_id,'booking_rows',1);
 elsif tg_table_name='notification_queue' then
  if new.channel='email' and new.status='processing' and new.attempt_count>0 then
   perform kavelyq_private.count_usage(new.business_id,'email_attempts',case when tg_op='INSERT' or new.attempt_count>old.attempt_count then 1 else 0 end);
  end if;
 elsif tg_table_name='model_policy' then
  perform kavelyq_private.count_usage(new.business_id,'model_slots',new.used-case when tg_op='INSERT' or new.usage_day is distinct from old.usage_day then 0 else old.used end);
 end if;
 return null;
end $$;
revoke all on function kavelyq_private.track_usage() from public,anon,authenticated,service_role;
create trigger nela_usage_booking after insert on public.bookings for each row execute function kavelyq_private.track_usage();
create trigger nela_usage_mail after insert or update of attempt_count on public.notification_queue for each row execute function kavelyq_private.track_usage();
create trigger nela_usage_model after insert or update of used on kavelyq_private.model_policy for each row execute function kavelyq_private.track_usage();

-- Mirror original parameter names. No caller-supplied tenant id. Only successful calls to a known public slug.
create function public.nela_metered_window(p_business_slug text,p_staff_slug text,p_service_slug text,p_date date,p_local boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid; result jsonb;
begin
 result:=public.calendar_window(p_business_slug,p_staff_slug,p_service_slug,p_date,p_local);
 select id into b from public.businesses where public_slug=p_business_slug;
 if b is not null then
  perform kavelyq_private.count_usage(b,'calendar_windows',1);
  perform kavelyq_private.count_usage(b,'calendar_json_bytes',octet_length(result::text));
 end if;
 return result;
end $$;

-- Daily high-water marks from an authenticated operations import. Replaying a day never adds twice.
create function public.nela_usage_import(b uuid,d date,k text,n bigint) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if b is null or d is null or d not between (now() at time zone 'UTC')::date-34 and (now() at time zone 'UTC')::date
 or k is null or k not in ('edge_requests','edge_cpu_ms','egress_bytes','stored_bytes','provider_mail','ai_neurons','auth_mail')
 or n is null or n not between 0 and 9007199254740991 then return false;end if;
 insert into kavelyq_private.usage_meter as u values(b,d,k,n)
 on conflict(business_id,day,metric) do update set amount=excluded.amount where u.amount<=excluded.amount;
 return found;
end $$;
create function public.nela_usage(b uuid,d date) returns jsonb language sql security definer set search_path='' as $$
 select case when exists(select from public.businesses where id=b) then
 jsonb_build_object('day',d,'business',b,'measures',coalesce(
 (select jsonb_object_agg(metric,amount) from kavelyq_private.usage_meter where business_id=b and day=d),'{}'::jsonb),
 'documents',(select coalesce(jsonb_object_agg(kind,jsonb_build_object('attempts',attempts,'bytes',bytes)),'{}'::jsonb)
 from kavelyq_private.usage_day where business_id=b and day=d)) end
$$;
create function public.nela_usage_prune() returns bigint language sql security definer set search_path='' as $$
 with expired as (select ctid from kavelyq_private.usage_meter where day<(now() at time zone 'UTC')::date-34
 order by day limit 5000 for update skip locked),
 removed as (delete from kavelyq_private.usage_meter u using expired e where u.ctid=e.ctid returning 1)
 select count(*) from removed
$$;
do $$
declare f regprocedure;
begin
 foreach f in array array['public.nela_metered_window(text,text,text,date,boolean)'::regprocedure,
 'public.nela_usage_import(uuid,date,text,bigint)'::regprocedure,'public.nela_usage(uuid,date)'::regprocedure,
 'public.nela_usage_prune()'::regprocedure] loop
 execute format('revoke all on function %s from public,anon,authenticated',f);
 execute format('grant execute on function %s to service_role',f);
 end loop;
end $$;
-- Count at most 1001 eligible hints. Delivery still requires all existing claim checks.
create function public.nela_dispatch_depth() returns integer language sql security definer set search_path='' as $$
 select count(*)::integer from (
  select 1 from public.notification_queue q join kavelyq_private.communication_delivery c using(business_id)
  where c.transactional_enabled and c.provider_verified and q.channel='email' and q.destination is not null
   and q.template in ('booking_confirmation','booking_reminder','booking_cancelled')
   and not exists(select from kavelyq_private.demo_businesses d where d.business_id=q.business_id)
   and q.scheduled_for>now()-interval '24 hours' and q.scheduled_for<=now() and q.attempt_count<5
   and (q.status='pending' or (q.status='failed' and coalesce(q.claimed_at,'epoch'::timestamptz)<now()-interval '10 minutes')
   or (q.status='processing' and q.claimed_at<now()-interval '15 minutes')) limit 1001
 ) hints
$$;
revoke all on function public.nela_dispatch_depth() from public,anon,authenticated;
grant execute on function public.nela_dispatch_depth() to service_role;
commit;
