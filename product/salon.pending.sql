-- 12. Product only, after stock-integrity. Never enable intake here.
begin;
set local lock_timeout='3s';
create table kavelyq_private.resources(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 site uuid references kavelyq_private.plans, label text not null check(length(btrim(label)) between 1 and 60),
 kind text not null check(kind in ('room','equipment','chair')),unique(business_id,label));
create table kavelyq_private.offering(
 business_id uuid references public.businesses on delete cascade,site uuid references kavelyq_private.plans,
 service uuid references public.services on delete cascade,enabled boolean not null,cents int not null check(cents between 0 and 100000000),
 resources uuid[] not null default '{}',unique nulls not distinct(business_id,site,service));
create table kavelyq_private.busy(
 booking uuid references public.bookings on delete cascade,resource uuid references kavelyq_private.resources,
 span tstzrange not null,primary key(booking,resource),exclude using gist(resource with =,span with &&));
create table kavelyq_private.visit(
 booking uuid primary key references public.bookings on delete cascade,group_id uuid not null,position int not null,unique(group_id,position));
create table kavelyq_private.slot_offer(
 id uuid primary key default gen_random_uuid(),request uuid unique not null references public.waitlist_requests on delete cascade,
 business_id uuid not null references public.businesses on delete cascade, staff uuid references public.staff on delete cascade,
 service uuid references public.services on delete cascade,starts timestamptz not null,ends timestamptz not null,expires timestamptz not null,
 claimed timestamptz,check(ends>starts and expires<=starts));
create index offers_active on kavelyq_private.slot_offer(staff,expires) where claimed is null;
create function kavelyq_private.slot_ok(b uuid,s uuid,v uuid,a timestamptz,z timestamptz,skip_id uuid default null)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from kavelyq_private.offering o where o.business_id=b and o.service=v and o.site is not distinct from kavelyq_private.site_at(b,s,a)
 and (not o.enabled or exists(select from kavelyq_private.busy r where r.resource=any(o.resources) and r.booking is distinct from skip_id and r.span && tstzrange(a,z,'[)'))))
 and not exists(select from kavelyq_private.slot_offer h where (h.staff=s or exists(
 select from kavelyq_private.offering candidate join kavelyq_private.offering held on held.business_id=candidate.business_id and candidate.resources && held.resources
 where candidate.business_id=b and candidate.service=v and candidate.site is not distinct from kavelyq_private.site_at(b,s,a)
 and held.service=h.service and held.site is not distinct from kavelyq_private.site_at(b,h.staff,h.starts)))
 and h.business_id=b and h.claimed is null and h.expires>clock_timestamp() and h.starts<z and h.ends>a)
$$;
create function kavelyq_private.resource_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare o kavelyq_private.offering;
begin
 if tg_when='BEFORE' then
 if new.status not in ('pending','confirmed') then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));
 if not kavelyq_private.slot_ok(new.business_id,new.staff_id,new.service_id,new.starts_at,new.ends_at,new.id) then raise exception 'SLOT_UNAVAILABLE';end if;
 select * into o from kavelyq_private.offering where business_id=new.business_id and service=new.service_id and site is not distinct from kavelyq_private.site_at(new.business_id,new.staff_id,new.starts_at);
 if found and (tg_op='INSERT' or new.service_id is distinct from old.service_id) then new.booked_price_cents:=o.cents;end if;
 else
 delete from kavelyq_private.busy where booking=new.id;
 if new.status in ('pending','confirmed') then
 insert into kavelyq_private.busy select new.id,unnest(resources),tstzrange(new.starts_at,new.ends_at,'[)') from kavelyq_private.offering
 where business_id=new.business_id and service=new.service_id and site is not distinct from kavelyq_private.site_at(new.business_id,new.staff_id,new.starts_at);
 end if;
 end if;
 return new;
end $$;
create trigger zz_price_guard before insert or update of starts_at,ends_at,service_id,staff_id,status on public.bookings for each row execute function kavelyq_private.resource_guard();
create trigger reserve_resources after insert or update of starts_at,ends_at,service_id,staff_id,status on public.bookings for each row execute function kavelyq_private.resource_guard();
do $patch$
declare f text:=pg_get_functiondef('public.site_availability(text,text,text,date)'::regprocedure);
begin
 if position('''label'',l.label' in f)=0 then raise exception 'CATALOG_VERSION';end if;
 execute replace(replace(f,'''label'',l.label',$q$'label',l.label,'cents',coalesce((select o.cents from kavelyq_private.offering o where o.business_id=b.id and o.service=v.id and o.site is not distinct from l.id),v.price_cents)$q$),
 'where b.public_slug=p_business_slug','where kavelyq_private.slot_ok(b.id,s.id,v.id,t.ts,t.ts+make_interval(mins=>v.duration_minutes)) and b.public_slug=p_business_slug');
end $patch$;
create function public.book_quoted(p_business_slug text,p_staff_slug text,p_service_slug text,p_date date,p_time time,p_display_name text,p_email text,p_phone text,p_site uuid,p_cents int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid;result jsonb;
begin
 select id into strict b from public.businesses where public_slug=p_business_slug;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 result:=public.book_at_site(p_business_slug,p_staff_slug,p_service_slug,p_date,p_time,p_display_name,p_email,p_phone,p_site);
 if not exists(select from public.bookings where business_id=b and id=(result->>'booking_id')::uuid and booked_price_cents=p_cents) then raise exception 'PRICE_CHANGED';end if;
 return result;
end $$;
revoke all on function public.book_quoted(text,text,text,date,time,text,text,text,uuid,int) from public;
grant execute on function public.book_quoted(text,text,text,date,time,text,text,text,uuid,int) to anon,authenticated;
create function kavelyq_private.offer_slot() returns trigger language plpgsql security definer set search_path='' as $$
declare w uuid;tz text;
begin
 if tg_table_name='waitlist_requests' then
 if new.status<>'waiting' or not new.contact_permission then delete from kavelyq_private.slot_offer where request=new.id and claimed is null;end if;
 return new;
 end if;
 if new.status<>'cancelled' or old.status not in ('confirmed','pending') or new.starts_at<=now() then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));
 select timezone into tz from public.businesses where id=new.business_id;
 if to_regclass('kavelyq_private.pilot_terms') is null then return new;end if;
 if not exists(select from kavelyq_private.pilot_terms where business_id=new.business_id and intake='reservation' and waitlist and valid_until>now()) then return new;end if;
 select x.id into w from public.waitlist_requests x where x.business_id=new.business_id and x.status='waiting' and x.contact_permission and x.service_id=new.service_id
 and (x.staff_id is null or x.staff_id=new.staff_id) and (new.starts_at at time zone tz)::date between x.date_from and x.date_to
 and not exists(select from kavelyq_private.slot_offer h where h.request=x.id and (h.expires>now() or h.claimed is not null))
 order by x.created_at,x.id limit 1 for update skip locked;
 if found then
 insert into kavelyq_private.slot_offer(request,business_id,staff,service,starts,ends,expires)
 values(w,new.business_id,new.staff_id,new.service_id,new.starts_at,new.ends_at,least(new.starts_at,now()+interval '15 minutes'))
 on conflict(request) do update set id=gen_random_uuid(),staff=excluded.staff,starts=excluded.starts,ends=excluded.ends,expires=excluded.expires;
 end if;
 return new;
end $$;
create trigger waitlist_hold after update of status on public.bookings for each row execute function kavelyq_private.offer_slot();
create trigger waitlist_release after update of status,contact_permission on public.waitlist_requests for each row execute function kavelyq_private.offer_slot();
-- Advance an expired reservation on the next private waitlist check.
-- Only move forward through the queue and never revive a booked or disabled slot.
create index offer_expiry on kavelyq_private.slot_offer(business_id,service,expires) where claimed is null;
create function kavelyq_private.advance_offers(b uuid,v uuid) returns void language plpgsql security definer set search_path='' as $$
declare prev record;candidate uuid;biz public.businesses;day0 date;
begin
 if to_regclass('kavelyq_private.pilot_terms') is null then return;end if;
 if not exists(select from kavelyq_private.pilot_terms where business_id=b and intake='reservation' and valid_until>now() and waitlist) then return;end if;
 select * into strict biz from public.businesses where id=b;
 for prev in select h.*,w.created_at as joined from kavelyq_private.slot_offer h
 join public.waitlist_requests w on w.id=h.request and w.business_id=b
 where h.business_id=b and h.service=v and h.expires<=clock_timestamp() and h.claimed is null
 order by h.expires limit 20 for update of h skip locked loop
 delete from kavelyq_private.slot_offer where id=prev.id;
 if prev.starts<=clock_timestamp() then continue;end if;
 day0:=(prev.starts at time zone biz.timezone)::date;
 select w.id into candidate from public.waitlist_requests w where w.business_id=b and w.service_id=v
 and (w.created_at,w.id)>(prev.joined,prev.request) and w.status='waiting' and w.contact_permission
 and day0 between w.date_from and w.date_to and (w.staff_id is null or w.staff_id=prev.staff)
 and not exists(select from kavelyq_private.slot_offer h where h.request=w.id)
 order by w.created_at,w.id limit 1 for update of w skip locked;
 if candidate is null or not exists(select from public.services where id=v and business_id=b and active and make_interval(mins=>duration_minutes)=prev.ends-prev.starts) then continue;end if;
 if not exists(select from jsonb_array_elements(public.site_availability(biz.public_slug,
 (select public_slug from public.staff where id=prev.staff and business_id=b),
 (select public_slug from public.services where id=v and business_id=b),day0)) a
 where (a->>'time')::time=(prev.starts at time zone biz.timezone)::time) then continue;end if;
 insert into kavelyq_private.slot_offer(request,business_id,staff,service,starts,ends,expires)
 values(candidate,b,prev.staff,v,prev.starts,prev.ends,least(prev.starts,clock_timestamp()+interval '15 minutes'));
 end loop;
end $$;
revoke all on function kavelyq_private.advance_offers(uuid,uuid) from public,anon,authenticated;
create function public.waitlist_offer(p_token uuid,p_accept uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.waitlist_requests;h kavelyq_private.slot_offer;biz public.businesses;local_start timestamp;result jsonb;
begin
 select * into w from public.waitlist_requests where manage_token=p_token and contact_permission and status='waiting';
 if not found then return '{}'::jsonb;end if;
 perform pg_advisory_xact_lock(hashtextextended(w.business_id::text,0));
 select * into w from public.waitlist_requests where manage_token=p_token and contact_permission and status='waiting' for update;
 if not found then return '{}'::jsonb;end if;
 if to_regclass('kavelyq_private.pilot_terms') is null then return '{}'::jsonb;end if;
 perform kavelyq_private.advance_offers(w.business_id,w.service_id);
 select * into h from kavelyq_private.slot_offer where request=w.id and claimed is null and expires>clock_timestamp() for update;
 if not found then return '{}'::jsonb;end if;
 if not exists(select from kavelyq_private.pilot_terms where business_id=w.business_id and intake='reservation' and valid_until>now() and waitlist) then return '{}'::jsonb;end if;
 if p_accept is null then
 return (select jsonb_build_object('offer',h.id,'starts',h.starts,'expires',h.expires,'business',b.name,'slug',b.public_slug,
 'zone',b.timezone,'service',v.name,'site',l.label,'currency',b.currency,'price',coalesce(o.cents,v.price_cents))
 from public.businesses b join public.services v on v.business_id=b.id and v.id=h.service and v.active
 left join kavelyq_private.plans l on l.id=kavelyq_private.site_at(b.id,h.staff,h.starts)
 left join kavelyq_private.offering o on o.business_id=b.id and o.service=v.id and o.site is not distinct from l.id
 where b.id=w.business_id and coalesce(o.enabled,true));
 end if;
 if h.id<>p_accept then raise exception 'OFFER_CHANGED';end if;
 select * into strict biz from public.businesses where id=w.business_id;
 local_start:=h.starts at time zone biz.timezone;
 update kavelyq_private.slot_offer set claimed=clock_timestamp() where id=h.id;
 result:=public.book_at_site(biz.public_slug,(select public_slug from public.staff where id=h.staff),(select public_slug from public.services where id=h.service),local_start::date,local_start::time,w.display_name,w.email,w.phone,kavelyq_private.site_at(biz.id,h.staff,h.starts));
 update public.waitlist_requests set status='fulfilled',contact_permission=false where id=w.id;
 return result;
end $$;

create table kavelyq_private.lot(
 id uuid primary key default gen_random_uuid(),item uuid not null references kavelyq_private.material on delete cascade,
 label text not null,expires date,received timestamptz not null default clock_timestamp(),revision int not null,
 remaining numeric(13,3) not null check(remaining>=0),cost int not null check(cost>=0),unique(item,revision));
alter table kavelyq_private.material add column mean_cost numeric(20,8);
alter table kavelyq_private.orders add column original_units numeric(13,3);
create function kavelyq_private.lot_open() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into kavelyq_private.lot(item,label,revision,remaining,cost) select new.item,'Opening',version,amount,new.cost from kavelyq_private.plans where id=new.item;
 return new;
end $$;
create trigger opening_batch after insert on kavelyq_private.material for each row execute function kavelyq_private.lot_open();
insert into kavelyq_private.lot(item,label,revision,remaining,cost) select m.item,'Opening',i.version,i.amount,m.cost from kavelyq_private.material m join kavelyq_private.plans i on i.id=m.item;
create function kavelyq_private.lot_change() returns trigger language plpgsql security definer set search_path='' as $$
declare m kavelyq_private.material; x record; need numeric:=-new.delta; take numeric; chosen uuid; basis int;
begin
 select * into m from kavelyq_private.material where item=new.item for update;
 if not found or new.delta=0 then return new;end if;
 if new.delta>0 then
 basis:=coalesce(nullif(current_setting('nela.lot_cost',true),'')::int,m.cost);
 insert into kavelyq_private.lot(item,label,revision,remaining,cost) values(new.item,'Receipt',new.revision,new.delta,basis);
 update kavelyq_private.material set mean_cost=(coalesce(mean_cost,cost)*(new.balance-new.delta)+basis*new.delta)/new.balance where item=new.item;
 else
 chosen:=nullif(current_setting('nela.disposal',true),'')::uuid;
 for x in select * from kavelyq_private.lot where item=new.item and remaining>0 and
 ((chosen is null and (expires is null or expires>=current_date)) or id=chosen)
 order by received,revision for update loop
 take:=least(need,x.remaining);
 update kavelyq_private.lot set remaining=remaining-take where id=x.id;
 need:=need-take;exit when need=0;
 end loop;
 if need>0 then raise exception 'INSUFFICIENT_VALID_LOTS';end if;
 end if;
 return new;
end $$;
create trigger batch_change after insert on kavelyq_private.stock_log for each row execute function kavelyq_private.lot_change();

create function public.salon_desk(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner(); cmd text:=coalesce(p->>'op','read'); loc uuid:=(p->>'site')::uuid;
 sv uuid:=(p->>'service')::uuid; emp uuid:=(p->>'staff')::uuid; ids uuid[]; cust uuid:=(p->>'customer')::uuid;
 zone text; t timestamptz; z timestamptz; group_key uuid:=gen_random_uuid(); segment uuid; pos int:=0;
 mat kavelyq_private.plans; ord kavelyq_private.orders; q numeric:=(p->>'units')::numeric; change_units numeric; rev int; day0 date;
begin
 select timezone into zone from public.businesses where id=b;
 day0:=coalesce((p->>'day')::date,(now() at time zone zone)::date);
 if loc is not null and not exists(select from kavelyq_private.plans where id=loc and business_id=b and kind='locations' and not archived) then raise exception 'LOCATION';end if;
 if cmd='read' then
 return jsonb_build_object('business',b,'zone',zone,'day',day0,
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',label)) from kavelyq_private.plans where business_id=b and kind='locations' and not archived),'[]'),
 'staff',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',display_name)) from public.staff where business_id=b and active),'[]'),
 'clients',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',display_name)) from public.customers where business_id=b and deleted_at is null),'[]'),
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name)) from public.services where business_id=b and active),'[]'),
 'resources',coalesce((select jsonb_agg(to_jsonb(r)) from kavelyq_private.resources r where business_id=b),'[]'),
 'catalog',coalesce((select jsonb_agg(to_jsonb(o)) from kavelyq_private.offering o where business_id=b),'[]'),
 'visits',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'site',l.label,'start',x.starts_at,'end',x.ends_at,'staff',s.display_name,'service',v.name,'state',x.status,'cents',x.booked_price_cents,'group',g.group_id,'part',g.position) order by x.starts_at)
 from public.bookings x join public.staff s on s.id=x.staff_id and s.business_id=b join public.services v on v.id=x.service_id and v.business_id=b
 left join kavelyq_private.visit g on g.booking=x.id left join kavelyq_private.plans l on l.id=kavelyq_private.site_at(b,x.staff_id,x.starts_at)
 where x.business_id=b and (x.starts_at at time zone zone)::date between day0 and day0+6 and (loc is null or l.id=loc)),'[]'),
 'stock',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.label||' · '||m.sku,'balance',i.amount,'version',i.version,'average',round(coalesce(m.mean_cost,m.cost)*i.amount,2),
 'fifo',(select sum(remaining*cost) from kavelyq_private.lot where item=i.id),
 'lots',coalesce((select jsonb_agg(to_jsonb(a) order by received) from kavelyq_private.lot a where item=i.id and remaining>0),'[]'),
 'order',(select to_jsonb(o) from kavelyq_private.orders o where item=i.id and state='open'))) from kavelyq_private.material m join kavelyq_private.plans i on i.id=m.item where m.business_id=b and not i.archived),'[]'));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if cmd='resource' then
 insert into kavelyq_private.resources(business_id,site,label,kind) values(b,loc,btrim(p->>'label'),p->>'kind');
 elsif cmd='offer' then
 if exists(select from kavelyq_private.slot_offer where business_id=b and service=sv and claimed is null and expires>clock_timestamp() and kavelyq_private.site_at(b,staff,starts) is not distinct from loc) then raise exception 'OFFER_ACTIVE';end if;
 if not exists(select from public.services where business_id=b and id=sv and active) then raise exception 'SERVICE';end if;
 ids:=array(select distinct value::uuid from jsonb_array_elements_text(p->'resources'));
 if cardinality(ids)<>(select count(*) from kavelyq_private.resources where business_id=b and site is not distinct from loc and id=any(ids)) then raise exception 'RESOURCE';end if;
 insert into kavelyq_private.offering values(b,loc,sv,(p->>'enabled')::boolean,(p->>'cents')::int,ids)
 on conflict(business_id,site,service) do update set enabled=excluded.enabled,cents=excluded.cents,resources=excluded.resources;
 delete from kavelyq_private.busy r using public.bookings x where r.booking=x.id and x.business_id=b and x.service_id=sv and x.ends_at>now() and kavelyq_private.site_at(b,x.staff_id,x.starts_at) is not distinct from loc;
 insert into kavelyq_private.busy select x.id,unnest(ids),tstzrange(x.starts_at,x.ends_at,'[)') from public.bookings x where x.business_id=b and x.service_id=sv and x.ends_at>now() and x.status in ('confirmed','pending') and kavelyq_private.site_at(b,x.staff_id,x.starts_at) is not distinct from loc;
 elsif cmd='bundle' then
 if jsonb_typeof(p->'services') is distinct from 'array' or jsonb_array_length(p->'services') not between 1 and 8
 or not exists(select from public.customers where business_id=b and id=cust and deleted_at is null)
 or not exists(select from public.staff where id=emp and business_id=b and active) then raise exception 'VISIT';end if;
 t:=(p->>'start')::timestamp at time zone zone;
 if t is null or t<=now() or t at time zone zone<>(p->>'start')::timestamp then raise exception 'TIME';end if;
 for sv in select value::uuid from jsonb_array_elements_text(p->'services') loop
 if kavelyq_private.site_at(b,emp,t) is distinct from loc then raise exception 'WRONG_LOCATION';end if;
 select t+make_interval(mins=>duration_minutes) into strict z from public.services where business_id=b and id=sv and active;
 perform kavelyq_private.assert_booking_slot(b,emp,sv,t,null);
 insert into public.bookings(business_id,staff_id,service_id,customer_id,starts_at,ends_at,source,status) values(b,emp,sv,cust,t,z,'owner','confirmed') returning id into segment;
 pos:=pos+1;insert into kavelyq_private.visit values(segment,group_key,pos);t:=z;
 end loop;
 return jsonb_build_object('group',group_key,'parts',pos);
 elsif cmd in ('partial','return','waste','count') then
 select * into mat from kavelyq_private.plans i where business_id=b and id=(p->>'item')::uuid and not archived and exists(select from kavelyq_private.material where item=i.id) for update;
 if mat.id is null or mat.version is distinct from (p->>'version')::int or q is null or q<>round(q,3) or q not between 0 and 1000000000 or (cmd<>'count' and q=0) then raise exception 'STOCK_VERSION';end if;
 if cmd='partial' then
 select * into strict ord from kavelyq_private.orders where id=(p->>'order')::uuid and business_id=b and item=mat.id and state='open' for update;
 if q>ord.units or length(btrim(coalesce(p->>'batch',''))) not between 1 and 60 or (p->>'expires')::date<current_date then raise exception 'RECEIPT';end if;
 update kavelyq_private.orders set original_units=coalesce(original_units,units),units=case when units=q then units else units-q end,state=case when units=q then 'received' else 'open' end,closed=case when units=q then now() end where id=ord.id;
 perform set_config('nela.lot_cost',ord.cost::text,true);
 change_units:=q;
 elsif cmd='count' then change_units:=q-mat.amount;
 else
 if not exists(select from kavelyq_private.lot where item=mat.id and id=(p->>'lot')::uuid and remaining>=q) then raise exception 'BATCH';end if;
 perform set_config('nela.disposal',p->>'lot',true);change_units:=-q;
 end if;
 if change_units=0 then return 'true';end if;
 update kavelyq_private.plans set amount=amount+change_units,version=version+1,changed_at=clock_timestamp(),changed_by=auth.uid() where id=mat.id returning version into rev;
 update kavelyq_private.stock_log set kind=cmd,vendor=ord.supplier where item=mat.id and revision=rev;
 if cmd='partial' then update kavelyq_private.lot set label=btrim(p->>'batch'),expires=(p->>'expires')::date where item=mat.id and revision=rev;end if;
 perform set_config('nela.disposal','',true);perform set_config('nela.lot_cost','',true);
 else raise exception 'UNKNOWN';end if;
 return 'true'::jsonb;
end $$;
alter table kavelyq_private.resources enable row level security;
revoke all on kavelyq_private.resources from public,anon,authenticated;
alter table kavelyq_private.offering enable row level security;
revoke all on kavelyq_private.offering from public,anon,authenticated;
alter table kavelyq_private.busy enable row level security;
revoke all on kavelyq_private.busy from public,anon,authenticated;
alter table kavelyq_private.visit enable row level security;
revoke all on kavelyq_private.visit from public,anon,authenticated;
alter table kavelyq_private.slot_offer enable row level security;
revoke all on kavelyq_private.slot_offer from public,anon,authenticated;
alter table kavelyq_private.lot enable row level security;
revoke all on kavelyq_private.lot from public,anon,authenticated;
revoke all on function kavelyq_private.slot_ok(uuid,uuid,uuid,timestamptz,timestamptz,uuid) from public,anon,authenticated;
revoke all on function kavelyq_private.resource_guard() from public,anon,authenticated;
revoke all on function kavelyq_private.offer_slot() from public,anon,authenticated;
revoke all on function kavelyq_private.lot_open() from public,anon,authenticated;
revoke all on function kavelyq_private.lot_change() from public,anon,authenticated;
revoke all on function public.salon_desk(jsonb) from public,anon;
grant execute on function public.salon_desk(jsonb) to authenticated;
revoke all on function public.waitlist_offer(uuid,uuid) from public,anon;
grant execute on function public.waitlist_offer(uuid,uuid) to authenticated;
grant execute on function public.waitlist_offer(uuid,uuid) to anon;
-- Staff see only occupancy at entitled sites. No client, booking key or prices.
create function public.staff_capacity() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(d) order by d.begins),'[]') from (
 select i.label as site,b.timezone as zone,s.display_name as staff,x.starts_at as begins,x.ends_at as finishes
 from kavelyq_private.roster_access r join public.business_members m using(business_id,user_id)
 join kavelyq_private.plans i on i.business_id=r.business_id and i.id=r.site and not i.archived
 join public.businesses b on b.id=r.business_id
 join public.bookings x on x.business_id=r.business_id and kavelyq_private.site_at(b.id,x.staff_id,x.starts_at)=i.id
 join public.staff s on s.business_id=b.id and s.id=x.staff_id and s.active
 where r.user_id=auth.uid() and m.role='staff' and kavelyq_private.business_accepts_live_operations(b.id)
 and x.status in ('confirmed','pending') and x.ends_at>now() and x.starts_at<now()+interval '14 days'
 order by x.starts_at limit 500)d
$$;
revoke all on function public.staff_capacity() from public,anon;
grant execute on function public.staff_capacity() to authenticated;
notify pgrst,'reload schema';
commit;

