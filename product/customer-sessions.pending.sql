-- 22. Service-issued passwordless challenge for an existing, verified contact.
-- The trusted issuer must independently verify both the mailbox and salon relationship.
-- No public lookup by email, automatic merge, provider transport or new guest signature.
begin;
set local lock_timeout='3s';
create table kavelyq_private.customer_device(
 id uuid primary key default gen_random_uuid(),
 customer uuid not null references public.customers on delete cascade,
 business_id uuid not null references public.businesses on delete cascade,
 purpose text not null check(purpose in ('login','recover','device')),
 digest bytea unique not null,
 created timestamptz not null default clock_timestamp(),expires timestamptz not null);
create index customer_device_owner on kavelyq_private.customer_device(business_id,customer,created,id);
create index customer_device_expiry on kavelyq_private.customer_device(expires);
create unique index customer_one_challenge on kavelyq_private.customer_device(customer) where purpose<>'device';
alter table kavelyq_private.customer_device enable row level security;
revoke all on kavelyq_private.customer_device from public,anon,authenticated;

create function kavelyq_private.revoke_customer_devices() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email is distinct from old.email or new.deleted_at is not null or new.business_id is distinct from old.business_id then
  delete from kavelyq_private.customer_device where customer=new.id;
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.revoke_customer_devices() from public,anon,authenticated;
create trigger revoke_customer_devices after update of business_id,email,deleted_at on public.customers
 for each row execute function kavelyq_private.revoke_customer_devices();

create function public.issue_customer_challenge(p_business uuid,p_customer uuid,p_verified_email text,p_purpose text)
returns uuid language plpgsql security definer set search_path='' as $$
declare code uuid:=gen_random_uuid();
begin
 if p_purpose is null or p_purpose not in ('login','recover') or coalesce(length(btrim(p_verified_email)),0) not between 3 and 320
 or position('@' in p_verified_email)<2 or kavelyq_private.business_accepts_live_operations(p_business) is not true then raise exception 'DENIED';end if;
 perform 1 from public.customers where id=p_customer and business_id=p_business and deleted_at is null
  and email::text=btrim(p_verified_email) for update;
 if not found then raise exception 'DENIED';end if;
 delete from kavelyq_private.customer_device where customer=p_customer and (purpose<>'device' or expires<=clock_timestamp());
 insert into kavelyq_private.customer_device(customer,business_id,purpose,digest,expires)
 values(p_customer,p_business,p_purpose,sha256(uuid_send(code)),clock_timestamp()+interval '5 minutes');
 return code;
end $$;
revoke all on function public.issue_customer_challenge(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.issue_customer_challenge(uuid,uuid,text,text) to service_role;

create or replace function public.customer_access(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cmd text:=p->>'op';k uuid:=(p->>'key')::uuid;cid uuid;b uuid;z text;rows0 jsonb;units0 integer;credit kavelyq_private.benefit;
device boolean:=false;
begin
 if cmd in ('login','recover') then
  select d.customer,d.business_id into cid,b from kavelyq_private.customer_device d
   join public.businesses org on org.id=d.business_id and org.public_slug=p->>'salon'
   where d.purpose=cmd and d.digest=sha256(uuid_send((p->>'code')::uuid)) and d.expires>clock_timestamp();
 elsif cmd='open' then
 select x.customer_id,x.business_id into cid,b from public.bookings x where x.manage_token=(p->>'token')::uuid;
 else
 select l.customer,l.business_id into cid,b from kavelyq_private.customer_link l where l.digest=sha256(uuid_send(k)) and l.expires>clock_timestamp()
 and l.purpose=case when cmd='stop' then 'stop' else 'history' end;
 if cid is null and cmd in ('history','request','logout','logout_all','devices','revoke_device') then
  select d.customer,d.business_id into cid,b from kavelyq_private.customer_device d where d.purpose='device'
   and d.digest=sha256(uuid_send(k)) and d.expires>clock_timestamp();
  device:=true;
 end if;
 end if;
 if cid is null then raise exception 'DENIED';end if;
 perform 1 from public.customers where id=cid and business_id=b and deleted_at is null for update;
 if not found then raise exception 'DENIED';end if;
 if cmd in ('login','recover') then
  if kavelyq_private.business_accepts_live_operations(b) is not true then raise exception 'DENIED';end if;
  delete from kavelyq_private.customer_device where customer=cid and business_id=b and purpose=cmd
   and digest=sha256(uuid_send((p->>'code')::uuid)) and expires>clock_timestamp();
  if not found then raise exception 'DENIED';end if;
  if cmd='recover' then
   delete from kavelyq_private.customer_device where customer=cid and business_id=b;
   delete from kavelyq_private.customer_link where customer=cid and business_id=b and purpose='history';
   delete from kavelyq_private.portal_pass where customer=cid and business_id=b;
  end if;
  delete from kavelyq_private.customer_device where customer=cid and business_id=b and expires<=clock_timestamp();
  delete from kavelyq_private.customer_device where id in (select id from kavelyq_private.customer_device
   where customer=cid and business_id=b and purpose='device' order by created desc,id desc offset 4);
  k:=gen_random_uuid();
  insert into kavelyq_private.customer_device(customer,business_id,purpose,digest,expires)
   values(cid,b,'device',sha256(uuid_send(k)),clock_timestamp()+interval '10 minutes');
  return to_jsonb(k);
 elsif device then
  perform 1 from kavelyq_private.customer_device where customer=cid and business_id=b and purpose='device'
   and digest=sha256(uuid_send(k)) and expires>clock_timestamp() for update;
  if not found then raise exception 'DENIED';end if;
  if cmd='logout_all' then
   delete from kavelyq_private.customer_device where customer=cid and business_id=b;
   delete from kavelyq_private.customer_link where customer=cid and business_id=b and purpose='history';
   delete from kavelyq_private.portal_pass where customer=cid and business_id=b;
   return 'true';
  elsif cmd='logout' then
   delete from kavelyq_private.customer_device where customer=cid and business_id=b and digest=sha256(uuid_send(k));
   return 'true';
  end if;
  if kavelyq_private.business_accepts_live_operations(b) is not true then raise exception 'DENIED';end if;
  if cmd='devices' then
   return (select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'created',d.created,'current',d.digest=sha256(uuid_send(k))) order by d.created desc,d.id desc),'[]')
    from kavelyq_private.customer_device d where d.customer=cid and d.business_id=b and d.purpose='device' and d.expires>clock_timestamp());
  elsif cmd='revoke_device' then
   delete from kavelyq_private.customer_device where customer=cid and business_id=b and purpose='device'
    and id=(p->>'id')::uuid and digest<>sha256(uuid_send(k));
   return 'true';
  end if;
 else
 if cmd='open' then
 delete from kavelyq_private.portal_pass where customer=cid and business_id=b and code=sha256(uuid_send((p->>'code')::uuid)) and expires>clock_timestamp();
 if not found then raise exception 'DENIED';end if;
 k:=gen_random_uuid();
 insert into kavelyq_private.customer_link values(cid,b,'history',sha256(uuid_send(k)),clock_timestamp()+interval '10 minutes')
 on conflict(customer,purpose) do update set digest=excluded.digest,expires=excluded.expires,business_id=b;
 return to_jsonb(k);
 end if;
 perform 1 from kavelyq_private.customer_link where customer=cid and business_id=b and digest=sha256(uuid_send(k)) and expires>clock_timestamp() for update;
 if not found then raise exception 'DENIED';end if;
 if cmd in ('stop','logout') then
 delete from kavelyq_private.customer_link where digest=sha256(uuid_send(k));
 if cmd='stop' then update public.customers set marketing_consent=false where id=cid and business_id=b;end if;
 return 'true';
 end if;
 end if;
 select timezone into strict z from public.businesses where id=b;
 if cmd='history' then
 select coalesce(jsonb_agg(to_jsonb(d) order by d.starts_at desc,d.id desc),'[]') into rows0 from (
 select x.id,x.starts_at,x.status,s.name,coalesce(i.site_zone,z) as zone from public.bookings x
 join public.services s on s.id=x.service_id and s.business_id=b
 left join kavelyq_private.plans i on i.business_id=b and i.id=kavelyq_private.site_at(b,x.staff_id,x.starts_at)
 where x.customer_id=cid and x.business_id=b and (p->>'before' is null or (x.starts_at,x.id)<((p->>'before')::timestamptz,(p->>'last')::uuid))
 order by x.starts_at desc,x.id desc limit 21)d;
 return jsonb_build_object('rows',rows0,'credits',(select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (
 select id,kind,balance,expires,version from kavelyq_private.benefit where business_id=b and customer=cid and balance>0 and expires>=(now() at time zone z)::date order by expires,id limit 100)d));
 elsif cmd='request' then
 units0:=(p->>'units')::int;
 select * into strict credit from kavelyq_private.benefit where business_id=b and customer=cid and id=(p->>'benefit')::uuid and expires>=(now() at time zone z)::date for share;
 if units0 is null or units0 not between 1 and credit.balance or credit.version is distinct from (p->>'version')::int or
 (credit.kind in ('membership','package') and units0<>1) or not exists(select from public.bookings x where x.business_id=b and x.customer_id=cid and x.id=(p->>'booking')::uuid
 and x.status='completed' and (credit.service is null or credit.service=x.service_id) and (credit.kind<>'gift' or units0<=x.booked_price_cents))
 or exists(select from kavelyq_private.redemption where benefit=credit.id and booking=(p->>'booking')::uuid) then raise exception 'INVALID_REQUEST';end if;
 insert into kavelyq_private.benefit_request(business_id,customer,benefit,booking,units,version)
 values(b,cid,credit.id,(p->>'booking')::uuid,units0,credit.version);
 return 'true';
 end if;
 raise exception 'DENIED';
exception when invalid_text_representation then raise exception 'DENIED';
end $$;
notify pgrst,'reload schema';
commit;
