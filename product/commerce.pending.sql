-- Optional product extension 9. Only after the verified eight and a fresh snapshot.
begin;
set local lock_timeout='3s';
create function kavelyq_private.single_owner() returns uuid language plpgsql stable security definer set search_path='' as $$
declare b uuid:=kavelyq_private.require_business_owner();
begin
 if auth.uid() is null or (select count(*) from public.business_members where user_id=auth.uid() and role in ('owner','manager'))<>1
 or not exists(select from public.business_members where user_id=auth.uid() and role='owner' and business_id=b)
 or kavelyq_private.business_accepts_live_operations(b) is not true then raise exception 'DENIED' using errcode='42501';end if;
 return b;
end $$;
create table kavelyq_private.model_policy(
 business_id uuid primary key references public.businesses on delete cascade,
 provider text not null check(provider in ('rules','local','fixture')), allowance integer not null check(allowance between 0 and 1000),
 usage_day date, used integer not null default 0 check(used>=0));
create function public.owner_priority() returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner(); d date:=(now() at time zone 'UTC')::date; mode text; snap jsonb;
begin
 update kavelyq_private.model_policy set used=case when usage_day=d then used+1 else 1 end,usage_day=d
 where business_id=b and provider<>'rules' and allowance>0 and (usage_day is null or usage_day<d or (usage_day=d and used<allowance)) returning provider into mode;
 snap:=public.owner_intelligence_snapshot();
 return jsonb_build_object('provider',coalesce(mode,'rules'),'facts',jsonb_build_object(
 'upcoming',(select count(*) from public.bookings where business_id=b and starts_at>now() and status='confirmed'),
 'overdue',(select count(*) from jsonb_array_elements(snap->'overdue_customers') e where (e->>'consent')::boolean),
 'cancelled',(select count(*) from public.bookings where business_id=b and status='cancelled' and cancelled_at>=now()-interval '30 days'),
 'missingPrices',(select count(*) from public.services where business_id=b and active and coalesce(price_cents,0)=0),
 'waitlistMatches',(select count(*) from jsonb_array_elements(snap->'waitlist') e where (e->>'contact_permission')::boolean and (e->>'cancelled_slot_matches')::integer>0)));
end $$;

-- Existing planning units retain their meaning. Exact millesimals for inventory only.
alter table kavelyq_private.plans alter column amount type numeric(13,3),alter column target type numeric(13,3);
alter table kavelyq_private.stock_log alter column delta type numeric(13,3),alter column balance type numeric(13,3);
alter table kavelyq_private.plans add constraint whole_plans check(kind='inventory' or (amount=trunc(amount) and target=trunc(target)));
alter table kavelyq_private.vendors add column contact text check(length(contact)<=160),add column lead_days integer not null default 7 check(lead_days between 0 and 365);
create table kavelyq_private.material(
 item uuid primary key references kavelyq_private.plans on delete cascade,
 business_id uuid not null references public.businesses on delete cascade,
 sku text not null check(sku~'^[A-Z0-9._-]{1,48}$'),unit text not null check(unit in ('pcs','ml','g','kg','l')),
 cost integer not null check(cost between 0 and 100000000),supplier uuid not null references kavelyq_private.vendors);
create table kavelyq_private.orders(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 item uuid not null references kavelyq_private.material, supplier uuid not null references kavelyq_private.vendors,
 units numeric(13,3) not null check(units between 0.001 and 1000000000),cost integer not null,
 created timestamptz not null default now(), state text not null default 'open' check(state in ('open','received','void')),closed timestamptz);
create unique index order_open on kavelyq_private.orders(item) where state='open';
create table kavelyq_private.recipe(
 item uuid references kavelyq_private.material on delete cascade, service uuid references public.services on delete cascade,
 units numeric(13,3) not null check(units between 0.001 and 1000000000),primary key(item,service));
create table kavelyq_private.capacity(
 site uuid primary key references kavelyq_private.plans on delete cascade, seats int not null check(seats between 1 and 500));
do $patch$
declare f text:=pg_get_functiondef('public.owner_operations(jsonb)'::regprocedure); w text:=pg_get_functiondef('public.owner_workspace(jsonb)'::regprocedure);
begin
 if position('qty bigint' in f)=0 or position('amount' in w)=0 then raise exception 'OPERATIONS_DRIFT';end if;
 f:=replace(f,'qty bigint:=(p->>''quantity'')::bigint','qty numeric:=(p->>''quantity'')::numeric');
 f:=replace(f,'qty not between 1 and','qty<>round(qty,3) or qty not between 0.001 and');
 f:=replace(f,'and lower(label)=lower(rec.label)', 'and lower(label)=lower(rec.label) and (select array[sku,unit] from kavelyq_private.material where item=id) is not distinct from (select array[sku,unit] from kavelyq_private.material where item=rid)');
 if position('qty numeric' in f)=0 then raise exception 'QUANTITY_DRIFT';end if;
 execute f;
 execute replace(replace(w,'(p->>''amount'')::bigint','(p->>''amount'')::numeric'),'(p->>''target'')::bigint','(p->>''target'')::numeric');
end $patch$;

-- A chair is reserved for a whole shift. Count exact overlaps at every start.
create function kavelyq_private.check_seats() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended((select business_id::text from kavelyq_private.plans where id=new.site),0));
 if exists(select from kavelyq_private.capacity c join kavelyq_private.site_shifts h on h.site=c.site
  where c.site=new.site and h.finishes>now() and c.seats<(select count(*) from kavelyq_private.site_shifts x where x.site=c.site and x.begins<=h.begins and x.finishes>h.begins)) then raise exception 'CAPACITY';end if;
 return new;
end $$;
create trigger shift_seats after insert or update on kavelyq_private.site_shifts for each row execute function kavelyq_private.check_seats();
create trigger site_seats after insert or update on kavelyq_private.capacity for each row execute function kavelyq_private.check_seats();
create index site_range on kavelyq_private.site_shifts(site,begins,finishes);

create function kavelyq_private.consume_recipe() returns trigger language plpgsql security definer set search_path='' as $$
declare loc uuid; r record; rev int;
begin
 if new.status<>'completed' or (tg_op='UPDATE' and old.status='completed') then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));
 select site into loc from kavelyq_private.site_shifts where business_id=new.business_id and staff=new.staff_id and begins<=new.starts_at and finishes>=new.ends_at;
 for r in select i.id,x.units from kavelyq_private.plans i join kavelyq_private.recipe x on x.item=i.id
 where i.business_id=new.business_id and not i.archived and i.location_id is not distinct from loc and x.service=new.service_id
 and not exists(select from kavelyq_private.stock_log where booking=new.id and item=x.item) order by i.id for update of i
 loop
 update kavelyq_private.plans set amount=amount-r.units,version=version+1,changed_at=now(),changed_by=coalesce(auth.uid(),changed_by) where id=r.id and amount>=r.units returning version into rev;
 if not found then raise exception 'RECIPE_STOCK_REQUIRED';end if;
 update kavelyq_private.stock_log set kind='recipe',booking=new.id where item=r.id and revision=rev;
 end loop;
 return new;
end $$;
create trigger recipe_completion after insert or update of status on public.bookings for each row execute function kavelyq_private.consume_recipe();

create function public.owner_supply(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner(); op text:=coalesce(p->>'op','read'); rid uuid:=(p->>'id')::uuid;
 v uuid:=(p->>'vendor')::uuid; svc uuid:=(p->>'service')::uuid; qty numeric:=(p->>'quantity')::numeric;
 i kavelyq_private.plans; o kavelyq_private.orders; n int; k int;
begin
 if op='read' then
 return jsonb_build_object('business',b,
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name)) from public.services where business_id=b and active),'[]'),
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'label',l.label,'seats',c.seats,'report',(
 select jsonb_build_object('total',count(*),'completed',count(*) filter(where x.status='completed'),'cents',coalesce(sum(x.booked_price_cents) filter(where x.status='completed'),0))
 from kavelyq_private.site_shifts h join public.bookings x on x.staff_id=h.staff and x.business_id=b and x.starts_at>=h.begins and x.ends_at<=h.finishes
 where h.site=l.id and x.starts_at between now()-interval '30 days' and now()))) from kavelyq_private.plans l left join kavelyq_private.capacity c on c.site=l.id where l.kind='locations' and l.business_id=b and not l.archived),'[]'),
 'materials',coalesce((select jsonb_agg(jsonb_build_object('id',m.item,'label',a.label,'sku',m.sku,'unit',m.unit,'supplier',s.name,'contact',s.contact,'days',s.lead_days,'cost',m.cost,'value',round(a.amount*m.cost),
 'order',q.id,'ordered',q.units,'suggested',greatest(0,round(a.target+coalesce((select sum(-l.delta) from kavelyq_private.stock_log l where l.item=a.id and l.kind in ('recipe','consume') and l.created>=now()-interval '30 days'),0)*s.lead_days/30-a.amount-coalesce(q.units,0),3)),
 'recipes',coalesce((select jsonb_agg(jsonb_build_object('service',d.name,'units',x.units)) from kavelyq_private.recipe x join public.services d on d.id=x.service where x.item=a.id),'[]')))
 from kavelyq_private.material m join kavelyq_private.plans a on a.id=m.item join kavelyq_private.vendors s on s.id=m.supplier left join kavelyq_private.orders q on q.item=m.item and q.state='open' where m.business_id=b and not a.archived),'[]'));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if op='weekly' then
 n:=(p->>'weeks')::int;
 if n is null or n not between 1 and 26 or (p->>'start')::timestamp<=localtimestamp-interval '1 day' then raise exception 'WEEKS';end if;
 for k in 0..n-1 loop
 perform public.owner_operations(p||jsonb_build_object('op','shift','start',(p->>'start')::timestamp+k*interval '7 days','end',(p->>'end')::timestamp+k*interval '7 days'));
 end loop;
 elsif op='seats' then
 if not exists(select from kavelyq_private.plans where id=rid and business_id=b and kind='locations' and not archived) then raise exception 'SITE';end if;
 insert into kavelyq_private.capacity values(rid,(p->>'seats')::integer) on conflict(site) do update set seats=excluded.seats;
 elsif op='details' then
 update kavelyq_private.vendors set contact=btrim(p->>'contact'),lead_days=(p->>'days')::int where business_id=b and id=v;
 if not found then raise exception 'VENDOR';end if;
 else
 select * into i from kavelyq_private.plans where id=rid and kind='inventory' and business_id=b and not archived for update;
 if i.id is null or i.version is distinct from (p->>'version')::integer or qty<>round(qty,3) then raise exception 'STALE';end if;
 if op='material' then
 if not exists(select from kavelyq_private.vendors where id=v and business_id=b) or exists(select from kavelyq_private.orders where item=rid and state='open') then raise exception 'VENDOR_OR_ORDER';end if;
 if exists(select from kavelyq_private.material m join kavelyq_private.plans a on a.id=m.item where m.business_id=b and m.item<>rid and not a.archived and m.sku=upper(p->>'sku') and a.location_id is not distinct from i.location_id) then raise exception 'SKU_IN_USE';end if;
 insert into kavelyq_private.material values(rid,b,upper(p->>'sku'),p->>'unit',(p->>'cost')::int,v)
 on conflict(item) do update set supplier=v,cost=excluded.cost where material.unit=excluded.unit and material.sku=excluded.sku;
 if not found then raise exception 'IMMUTABLE_UNIT_OR_SKU';end if;
 elsif op='order' then
 insert into kavelyq_private.orders(business_id,item,supplier,units,cost) select b,rid,supplier,qty,cost from kavelyq_private.material where item=rid and business_id=b;
 if not found then raise exception 'MATERIAL';end if;
 elsif op in ('accept','void') then
 update kavelyq_private.orders set state=case when op='accept' then 'received' else 'void' end,closed=now() where business_id=b and id=(p->>'order')::uuid and item=rid and state='open' returning * into o;
 if not found then raise exception 'ORDER';end if;
 if op='accept' then perform public.owner_operations(jsonb_build_object('op','receive','id',rid,'quantity',o.units,'vendor',o.supplier,'version',i.version));end if;
 elsif op='recipe' then
 if not exists(select from public.services where id=svc and active and business_id=b) then raise exception 'SERVICE';end if;
 if qty=0 then delete from kavelyq_private.recipe where item=rid and service=svc;
 else insert into kavelyq_private.recipe values(rid,svc,qty) on conflict(item,service) do update set units=qty;end if;
 else raise exception 'UNKNOWN';end if;
 end if;
 return 'true'::jsonb;
end $$;
alter table kavelyq_private.model_policy enable row level security;
revoke all on kavelyq_private.model_policy from public,anon,authenticated;
alter table kavelyq_private.material enable row level security;
revoke all on kavelyq_private.material from public,anon,authenticated;
alter table kavelyq_private.orders enable row level security;
revoke all on kavelyq_private.orders from public,anon,authenticated;
alter table kavelyq_private.recipe enable row level security;
revoke all on kavelyq_private.recipe from public,anon,authenticated;
alter table kavelyq_private.capacity enable row level security;
revoke all on kavelyq_private.capacity from public,anon,authenticated;
revoke all on function kavelyq_private.single_owner() from public,anon,authenticated;
revoke all on function kavelyq_private.check_seats() from public,anon,authenticated;
revoke all on function kavelyq_private.consume_recipe() from public,anon,authenticated;
revoke all on function public.owner_priority() from public,anon;
grant execute on function public.owner_priority() to authenticated;
revoke all on function public.owner_supply(jsonb) from public,anon;
grant execute on function public.owner_supply(jsonb) to authenticated;
-- Site-aware guest booking. No changes to the first eight files.
create function kavelyq_private.site_at(b uuid,s uuid,t timestamptz) returns uuid language sql stable security definer set search_path='' as $$
 select site from kavelyq_private.site_shifts where business_id=b and staff=s and begins<=t and finishes>t
$$;
create function public.site_availability(p_business_slug text,p_staff_slug text,p_service_slug text,p_date date)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('time',slot,'site',l.id,'label',l.label) order by slot),'[]')
 from public.businesses b join public.staff s on s.business_id=b.id and s.public_slug=p_staff_slug and s.active
 join public.services v on v.business_id=b.id and v.public_slug=p_service_slug and v.active
 cross join lateral jsonb_array_elements_text(public.get_public_availability(p_business_slug,p_staff_slug,p_service_slug,p_date)) a(slot)
 cross join lateral (select (p_date+slot::time) at time zone b.timezone as ts) t
 left join kavelyq_private.plans l on l.business_id=b.id and l.id=kavelyq_private.site_at(b.id,s.id,t.ts)
 where b.public_slug=p_business_slug and not exists(select from kavelyq_private.site_shifts h where h.staff=s.id and h.business_id=b.id and h.begins<t.ts+make_interval(mins=>v.duration_minutes) and h.finishes>t.ts and (h.begins>t.ts or h.finishes<t.ts+make_interval(mins=>v.duration_minutes)))
$$;
create function public.book_at_site(p_business_slug text,p_staff_slug text,p_service_slug text,p_date date,p_time time,p_display_name text,p_email text,p_phone text,p_site uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid; r jsonb;
begin
 select id into strict b from public.businesses where public_slug=p_business_slug;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if not exists(select from jsonb_array_elements(public.site_availability(p_business_slug,p_staff_slug,p_service_slug,p_date)) x
 where (x->>'time')::time=p_time and (x->>'site')::uuid is not distinct from p_site) then raise exception 'SITE_CHANGED';end if;
 r:=public.create_public_booking_local_v2(p_business_slug,p_staff_slug,p_service_slug,p_date,p_time,p_display_name,p_email,p_phone);
 return r||jsonb_build_object('site',p_site);
end $$;
revoke all on function public.site_availability(text,text,text,date),public.book_at_site(text,text,text,date,time,text,text,text,uuid) from public;
grant execute on function public.site_availability(text,text,text,date),public.book_at_site(text,text,text,date,time,text,text,text,uuid) to anon,authenticated;
create function kavelyq_private.keep_site() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='site_shifts' then
 if exists(select from public.bookings x where x.business_id=new.business_id and x.staff_id=new.staff and x.status<>'cancelled' and x.starts_at<new.finishes and x.ends_at>new.begins) then raise exception 'EXISTING_APPOINTMENT';end if;
 elsif new.status in ('confirmed','pending') then
 perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));
 if kavelyq_private.site_at(old.business_id,old.staff_id,old.starts_at) is distinct from kavelyq_private.site_at(new.business_id,new.staff_id,new.starts_at) then raise exception 'SITE_CHANGED';end if;
 end if;
 return new;
end $$;
create trigger preserve_site before update of staff_id,starts_at on public.bookings for each row execute function kavelyq_private.keep_site();
create trigger prevent_reassignment before insert on kavelyq_private.site_shifts for each row execute function kavelyq_private.keep_site();
revoke all on function kavelyq_private.keep_site(),kavelyq_private.site_at(uuid,uuid,timestamptz) from public,anon,authenticated;
do $patch$
declare f text:=pg_get_functiondef('public.get_public_booking_catalog(text)'::regprocedure);
begin
 if position('''business_type'',b.business_type' in f)=0 then raise exception 'CATALOG_DRIFT';end if;
 execute replace(f,'''business_type'',b.business_type','''site_booking'',true,''business_type'',b.business_type');
end $patch$;
notify pgrst,'reload schema';
commit;
