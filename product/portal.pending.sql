-- 16 after administration. No provider access or money movement.
begin;
set local lock_timeout='3s';
create table kavelyq_private.portal_pass(
 customer uuid primary key references public.customers on delete cascade,
 business_id uuid not null references public.businesses on delete cascade,
 code bytea unique not null,expires timestamptz not null default clock_timestamp()+interval '10 minutes');
create function kavelyq_private.revoke_pass() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from kavelyq_private.portal_pass where customer=new.id;
 return new;
end $$;
revoke all on function kavelyq_private.revoke_pass() from public,anon,authenticated;
create trigger revoke_pass after update of deleted_at,email on public.customers for each row execute function kavelyq_private.revoke_pass();
create table kavelyq_private.moderation_log(
 seq bigint generated always as identity primary key,
 review uuid not null references kavelyq_private.feedback(id) on delete cascade,
 decision text not null,flagged boolean not null,appealed boolean not null,changed timestamptz not null default clock_timestamp(),actor uuid);
alter table kavelyq_private.portal_pass enable row level security;
alter table kavelyq_private.moderation_log enable row level security;
revoke all on kavelyq_private.portal_pass,kavelyq_private.moderation_log from public,anon,authenticated;
alter table kavelyq_private.feedback add column appealed boolean not null default false;
alter table kavelyq_private.campaign add column variant_b text check(length(btrim(variant_b)) between 1 and 1000);
alter table kavelyq_private.audience add column arm text not null default 'A' check(arm in ('A','B'));
create function kavelyq_private.assign_variant() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from kavelyq_private.campaign where id=new.campaign and variant_b is not null)
 and get_byte(uuid_send(new.customer),0)%2=1 then new.arm:='B';end if;
 return new;
end $$;
create trigger assign_variant before insert on kavelyq_private.audience for each row execute function kavelyq_private.assign_variant();
create function kavelyq_private.log_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or new is distinct from old then
 insert into kavelyq_private.moderation_log(review,decision,flagged,appealed,actor) values(new.id,new.state,new.flagged,new.appealed,auth.uid());
 end if;
 return new;
end $$;
create trigger log_review after insert or update on kavelyq_private.feedback for each row execute function kavelyq_private.log_review();
revoke all on function kavelyq_private.log_review(),kavelyq_private.assign_variant() from public,anon,authenticated;
-- A dedicated spare cannot be sold separately. Existing bookings and holds win.
create table kavelyq_private.maintenance(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 resource uuid not null references kavelyq_private.resources,spare uuid references kavelyq_private.resources,
 span tstzrange not null check(not isempty(span) and lower(span) is not null and upper(span) is not null),
 exclude using gist(resource with =,span with &&));
alter table kavelyq_private.maintenance enable row level security;
revoke all on kavelyq_private.maintenance from public,anon,authenticated;
create function kavelyq_private.cover_resource(r uuid,t tstzrange) returns uuid language sql stable security definer set search_path='' as $$
 select case when count(*)=0 then r when count(*)=1 then (array_agg(spare))[1] end from kavelyq_private.maintenance where resource=r and span && t
$$;
create function kavelyq_private.route_resource() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='offering' then
 if exists(select from kavelyq_private.maintenance where spare=any(new.resources) and upper(span)>now()) then raise exception 'RESERVED_SPARE';end if;
 else
 new.resource:=kavelyq_private.cover_resource(new.resource,new.span);
 if new.resource is null then raise exception 'SLOT_UNAVAILABLE';end if;
 end if;
 return new;
end $$;
create trigger route_resource before insert on kavelyq_private.busy for each row execute function kavelyq_private.route_resource();
create trigger reserve_spare before insert or update on kavelyq_private.offering for each row execute function kavelyq_private.route_resource();
revoke all on function kavelyq_private.route_resource(),kavelyq_private.cover_resource(uuid,tstzrange) from public,anon,authenticated;
do $guard$
declare f text:=pg_get_functiondef('kavelyq_private.slot_ok(uuid,uuid,uuid,timestamptz,timestamptz,uuid)'::regprocedure);
begin
 if position('not o.enabled or exists(select from kavelyq_private.busy' in f)=0 then raise exception 'SLOT_VERSION';end if;
 execute replace(f,'not o.enabled or exists(select from kavelyq_private.busy',
 $q$not o.enabled or exists(select from unnest(o.resources) req(id)
 where kavelyq_private.cover_resource(req.id,tstzrange(a,z,'[)')) is null or exists(select from kavelyq_private.busy w where
 w.resource=kavelyq_private.cover_resource(req.id,tstzrange(a,z,'[)')) and w.booking is distinct from skip_id and w.span && tstzrange(a,z,'[)')))
 or exists(select from kavelyq_private.busy$q$);
end $guard$;
create function public.portal_admin(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner();rid uuid:=(p->>'id')::uuid; pass uuid;replacement uuid;window0 tstzrange;zone text;
begin
 if b is null or not kavelyq_private.business_accepts_live_operations(b) then raise exception 'DENIED';end if;
 case p->>'op'
 when 'maintenance' then
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 select timezone into zone from public.businesses where id=b;
 window0:=tstzrange((p->>'start')::timestamp at time zone zone,(p->>'end')::timestamp at time zone zone,'[)');
 replacement:=(p->>'spare')::uuid;
 if not exists(select from kavelyq_private.resources where business_id=b and id=rid) or lower(window0)<clock_timestamp()
 or lower(window0) at time zone zone is distinct from (p->>'start')::timestamp or upper(window0) at time zone zone is distinct from (p->>'end')::timestamp
 or exists(select from kavelyq_private.busy where resource in (rid,replacement) and span && window0)
 or exists(select from kavelyq_private.slot_offer where business_id=b and claimed is null and expires>now() and tstzrange(starts,ends,'[)') && window0)
 or exists(select from kavelyq_private.maintenance where (spare in (rid,replacement) or resource=replacement) and upper(span)>now())
 then raise exception 'MAINTENANCE';end if;
 if replacement is not null and (not exists(select from kavelyq_private.resources r join kavelyq_private.resources s on s.business_id=r.business_id and s.kind=r.kind and s.site is not distinct from r.site where r.id=rid and s.id=replacement and s.id<>r.id)
 or exists(select from kavelyq_private.offering where replacement=any(resources))) then raise exception 'SPARE';end if;
 insert into kavelyq_private.maintenance(business_id,resource,spare,span) values(b,rid,replacement,window0);
 return 'true';
 when 'pass' then
 pass:=gen_random_uuid();
 insert into kavelyq_private.portal_pass(customer,business_id,code)
 select id,b,sha256(uuid_send(pass)) from public.customers where id=rid and business_id=b and deleted_at is null for update
 on conflict(customer) do update set code=excluded.code,expires=excluded.expires,business_id=b;
 if not found then raise exception 'DENIED';end if;
 return to_jsonb(pass);
 when 'variant' then
 update kavelyq_private.campaign set variant_b=nullif(btrim(p->>'message'),'') where id=rid and business_id=b and status='draft' and message is not null;
 if not found then raise exception 'DRAFT';end if;
 return 'true';
 when 'read' then
 return jsonb_build_object('maintenance',coalesce((select jsonb_agg(jsonb_build_object('resource',resource,'spare',spare,'start',lower(span),'end',upper(span))) from kavelyq_private.maintenance where business_id=b and upper(span)>now()),'[]'),'log',coalesce((select jsonb_agg(to_jsonb(t) order by t.seq desc) from
 (select l.seq,l.review,l.decision,l.flagged,l.appealed,l.changed from kavelyq_private.moderation_log l join kavelyq_private.feedback f on f.id=l.review where f.business_id=b order by l.seq desc limit 100)t),'[]'),
 'variants',coalesce((select jsonb_agg(to_jsonb(t)) from (select c.id,c.title,c.status,c.message,c.variant_b,
 count(a.customer) filter(where arm='A') as first_count,count(a.customer) filter(where arm='B') as second_count
 from kavelyq_private.campaign c left join kavelyq_private.audience a on a.campaign=c.id
 where c.business_id=b and c.message is not null group by c.id order by c.due desc limit 100)t),'[]'));
 else raise exception 'UNKNOWN';end case;
end $$;
create function public.portal_guest(p_token uuid,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare x public.bookings;today date;
begin
 select * into strict x from public.bookings where manage_token=p_token and customer_id is not null for share;
 perform 1 from public.customers where id=x.customer_id and business_id=x.business_id and deleted_at is null for update;
 if not found then raise exception 'DENIED';end if;
 if p->>'op'='appeal' then
 update kavelyq_private.feedback set state='pending',appealed=true where booking=x.id and business_id=x.business_id and state='hidden' and not appealed and x.status='completed';
 return to_jsonb(found);
 end if;
 delete from kavelyq_private.portal_pass where business_id=x.business_id and customer=x.customer_id and code=sha256(uuid_send((p->>'code')::uuid)) and expires>clock_timestamp();
 if not found then raise exception 'DENIED';end if;
 if p->>'op'='unsubscribe' then
 update public.customers set marketing_consent=false where id=x.customer_id and business_id=x.business_id;
 elsif p->>'op' is distinct from 'balances' then raise exception 'UNKNOWN';end if;
 select (now() at time zone timezone)::date into today from public.businesses where id=x.business_id;
 return coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'balance',balance,'expires',expires) order by expires,id) from kavelyq_private.benefit
 where customer=x.customer_id and business_id=x.business_id and expires>=today and balance>0),'[]');
end $$;
revoke all on function public.portal_admin(jsonb),public.portal_guest(uuid,jsonb) from public;
grant execute on function public.portal_admin(jsonb) to authenticated;
grant execute on function public.portal_guest(uuid,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
