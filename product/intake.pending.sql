-- Product intake controls. Apply after invitations, on dedicated project only.
begin;
set local lock_timeout='3s';
create table kavelyq_private.pilot_terms(
 business_id uuid primary key references public.businesses on delete cascade,
 intake text not null default 'internal' check(intake in ('internal','reservation')),
 waitlist boolean not null default false,withdrawal boolean not null default false,strict_cancel boolean not null default false,
 valid_until timestamptz not null check(isfinite(valid_until)));
create table kavelyq_private.pilot_grants(
 user_id uuid primary key references auth.users on delete cascade,
 days int not null check(days between 1 and 365),expires timestamptz not null check(isfinite(expires)));
create table kavelyq_private.withdrawals(
 booking uuid primary key references public.bookings on delete cascade,
 business_id uuid not null references public.businesses on delete cascade,
 received timestamptz not null default clock_timestamp(),name text not null check(length(name) between 2 and 120),
 email text not null check(length(email)<=254 and email~'^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),acknowledged timestamptz);
alter table kavelyq_private.pilot_terms enable row level security;
alter table kavelyq_private.pilot_grants enable row level security;
alter table kavelyq_private.withdrawals enable row level security;
revoke all on kavelyq_private.pilot_terms,kavelyq_private.pilot_grants,kavelyq_private.withdrawals from public,anon,authenticated;
-- An unassigned trial has no public intake. Existing paid plans are not changed.
create function kavelyq_private.pilot_duration() returns interval language sql stable security definer set search_path='' as $$
 select make_interval(days=>coalesce((select days from kavelyq_private.pilot_grants where user_id=auth.uid() and expires>now()),14))
$$;
revoke all on function kavelyq_private.pilot_duration() from public,anon,authenticated;
do $patch$
declare f text:=pg_get_functiondef('public.create_owner_business(text,text,text,text,integer,integer)'::regprocedure);
begin
 if (length(f)-length(replace(f,'interval ''14 days''','')))<>2*length('interval ''14 days''') then raise exception 'TRIAL_BASE_DRIFT';end if;
 execute replace(f,'interval ''14 days''','kavelyq_private.pilot_duration()');
end $patch$;
create function kavelyq_private.intake_check() returns trigger language plpgsql security definer set search_path='' as $$
declare t kavelyq_private.pilot_terms;
begin
 if tg_table_name='bookings' then
  if new.source='owner' and kavelyq_private.can_manage_business(new.business_id) then return new;end if;
 end if;
 if exists(select from kavelyq_private.demo_businesses where business_id=new.business_id) then return new;end if;
 select * into t from kavelyq_private.pilot_terms where business_id=new.business_id for share;
 if t.intake is distinct from 'reservation' or t.valid_until<=clock_timestamp() or (tg_table_name='waitlist_requests' and not t.waitlist) or not kavelyq_private.business_accepts_live_operations(new.business_id)
 then raise exception 'PUBLIC_INTAKE_CLOSED' using errcode='42501';end if;
 return new;
end $$;
revoke all on function kavelyq_private.intake_check() from public,anon,authenticated;
create trigger pilot_intake before insert on public.bookings for each row execute function kavelyq_private.intake_check();
create trigger pilot_waitlist before insert on public.waitlist_requests for each row execute function kavelyq_private.intake_check();
-- Optional contractual cancellation cutoff. Do not restrict the statutory notice channel.
do $patch$
declare f text:=pg_get_functiondef('public.cancel_public_booking(uuid)'::regprocedure);
begin
 if position('update bookings set status=' in f)=0 then raise exception 'CANCEL_BASE_DRIFT';end if;
 execute replace(f,'update bookings set status=', $body$if not withinp and exists(select from kavelyq_private.pilot_terms where business_id=bk.business_id and strict_cancel) then raise exception 'CONTACT_SALON';end if;
 update bookings set status=$body$);
end $patch$;
create function public.booking_rights(p_token uuid,p_name text default null,p_email text default null,p_confirm boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare x public.bookings; t kavelyq_private.pilot_terms; stamp timestamptz;
begin
 select * into x from public.bookings where manage_token=p_token for update;
 if x.id is null or x.customer_id is null then raise exception 'UNAVAILABLE';end if;
 select * into t from kavelyq_private.pilot_terms where business_id=x.business_id;
 select received into stamp from kavelyq_private.withdrawals where booking=x.id;
 if p_confirm is true and stamp is null then
 if t.withdrawal is not true then raise exception 'UNAVAILABLE';end if;
 insert into kavelyq_private.withdrawals(booking,business_id,name,email) values(x.id,x.business_id,btrim(p_name),btrim(p_email)) returning received into stamp;
 end if;
 return jsonb_build_object('withdrawal',coalesce(t.withdrawal,false),'strict',coalesce(t.strict_cancel,false),'received',stamp);
end $$;
revoke all on function public.booking_rights(uuid,text,text,boolean) from public;
grant execute on function public.booking_rights(uuid,text,text,boolean) to anon,authenticated;
create function kavelyq_private.erase_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.customer_id is null then delete from kavelyq_private.withdrawals where booking=new.id;end if;
 return new;
end $$;
revoke all on function kavelyq_private.erase_notice() from public,anon,authenticated;
create trigger erase_notice after update of customer_id on public.bookings for each row execute function kavelyq_private.erase_notice();
create function public.owner_withdrawals(p_booking uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.require_business_owner();
begin
 if (select count(*) from public.business_members where user_id=auth.uid() and role in ('owner','manager'))<>1 or not exists(select from public.business_members where business_id=b and user_id=auth.uid() and role='owner') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if p_booking is not null then
 update kavelyq_private.withdrawals set acknowledged=clock_timestamp() where booking=p_booking and business_id=b and acknowledged is null;
 if not found then raise exception 'NOT_PENDING';end if;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('booking',booking,'name',name,'email',email,'received',received) order by received) from kavelyq_private.withdrawals where business_id=b and acknowledged is null),'[]');
end $$;
revoke all on function public.owner_withdrawals(uuid) from public,anon;
grant execute on function public.owner_withdrawals(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
