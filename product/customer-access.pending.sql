-- 18. Read-only history sessions, independent opt-out, redemption requests.
begin;
set local lock_timeout='3s';
create table kavelyq_private.customer_link(
 customer uuid references public.customers on delete cascade,business_id uuid not null references public.businesses on delete cascade,
 purpose text check(purpose in ('history','stop')),digest bytea unique not null,expires timestamptz not null,
 primary key(customer,purpose));
create table kavelyq_private.benefit_request(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 customer uuid not null references public.customers on delete cascade,benefit uuid not null references kavelyq_private.benefit on delete cascade,
 booking uuid not null references public.bookings on delete cascade,units integer not null check(units between 1 and 10000000),
 version integer not null,created timestamptz not null default clock_timestamp(),decision text check(decision in ('approved','declined')),
 decided_by uuid,decided_at timestamptz);
create unique index open_benefit on kavelyq_private.benefit_request(benefit,booking) where decision is null;
create index pending_benefits on kavelyq_private.benefit_request(business_id,created) where decision is null;
create index history_scan on public.bookings(business_id,customer_id,starts_at desc,id desc);
alter table kavelyq_private.customer_link enable row level security;
alter table kavelyq_private.benefit_request enable row level security;
revoke all on kavelyq_private.customer_link,kavelyq_private.benefit_request from public,anon,authenticated;

create function kavelyq_private.clear_customer_links() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email is distinct from old.email or new.deleted_at is not null or new.business_id<>old.business_id then
 delete from kavelyq_private.customer_link where customer=new.id;
 delete from kavelyq_private.benefit_request where customer=new.id and decision is null;
 elsif new.marketing_consent is distinct from old.marketing_consent then
 delete from kavelyq_private.customer_link where customer=new.id and purpose='stop';
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.clear_customer_links() from public,anon,authenticated;
create trigger clear_customer_links after update of email,deleted_at,business_id,marketing_consent on public.customers for each row execute function kavelyq_private.clear_customer_links();

create function public.customer_desk(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner();cmd text:=p->>'op';rid uuid:=(p->>'id')::uuid;k uuid;req kavelyq_private.benefit_request;
begin
 if b is null or not kavelyq_private.business_accepts_live_operations(b) then raise exception 'DENIED';end if;
 if cmd='read' then
 return (select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (select r.id,r.customer,r.booking,r.units,r.created,t.kind from kavelyq_private.benefit_request r
 join kavelyq_private.benefit t on t.id=r.benefit and t.business_id=b and t.customer=r.customer where r.business_id=b and r.decision is null order by r.created limit 100)d);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if cmd='stop_link' then
 perform 1 from public.customers where id=rid and business_id=b and deleted_at is null and marketing_consent for update;
 if not found then raise exception 'DENIED';end if;
 k:=gen_random_uuid();
 insert into kavelyq_private.customer_link values(rid,b,'stop',sha256(uuid_send(k)),clock_timestamp()+interval '90 days')
 on conflict(customer,purpose) do update set digest=excluded.digest,expires=excluded.expires,business_id=b;
 return to_jsonb(k);
 elsif cmd in ('approve_request','decline_request') then
 select * into strict req from kavelyq_private.benefit_request where id=rid and business_id=b and decision is null for update;
 if cmd='approve_request' then
 perform public.business_tools(jsonb_build_object('op','redeem','id',req.benefit,'booking',req.booking,'units',req.units,'version',req.version));
 end if;
 update kavelyq_private.benefit_request set decided_by=auth.uid(),decided_at=clock_timestamp(),decision=case when cmd='approve_request' then 'approved' else 'declined' end where id=rid;
 return 'true';
 end if;
 raise exception 'COMMAND';
end $$;

create function public.customer_access(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cmd text:=p->>'op';k uuid:=(p->>'key')::uuid;cid uuid;b uuid;z text;rows0 jsonb;units0 integer;credit kavelyq_private.benefit;
begin
 if cmd='open' then
 select x.customer_id,x.business_id into cid,b from public.bookings x where x.manage_token=(p->>'token')::uuid;
 else
 select l.customer,l.business_id into cid,b from kavelyq_private.customer_link l where l.digest=sha256(uuid_send(k)) and l.expires>clock_timestamp()
 and l.purpose=case when cmd='stop' then 'stop' else 'history' end;
 end if;
 if cid is null then raise exception 'DENIED';end if;
 perform 1 from public.customers where id=cid and business_id=b and deleted_at is null for update;
 if not found then raise exception 'DENIED';end if;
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
end $$;
revoke all on function public.customer_access(jsonb),public.customer_desk(jsonb) from public,anon,authenticated;
grant execute on function public.customer_access(jsonb) to anon,authenticated;
grant execute on function public.customer_desk(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
