-- 15. Internal operations and opt-in profiles. No payment or delivery providers.
begin;
set local lock_timeout='3s';
alter table kavelyq_private.listing add column bio text check(length(bio)<=500),add column latitude numeric(8,5) check(latitude between -90 and 90),add column longitude numeric(8,5) check(longitude between -180 and 180);
alter table kavelyq_private.feedback add column reply text check(length(reply)<=500),add column flagged boolean not null default false;
alter table kavelyq_private.campaign add column message text check(length(message)<=1000);
create table kavelyq_private.templates(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 80),message text not null check(length(btrim(message)) between 1 and 1000),
 segment text not null check(segment in ('due','regular','new','all')),unique(business_id,title));
create table kavelyq_private.return_credit(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 movement uuid unique not null references kavelyq_private.stock_log,lot uuid not null references kavelyq_private.lot,
 supplier uuid not null references kavelyq_private.vendors,expected numeric(20,3) not null,received integer check(received>=0),
 reference text check(length(btrim(reference)) between 1 and 80),unique(supplier,reference));
create table kavelyq_private.stocktake(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 item uuid not null references kavelyq_private.material,expected numeric not null,counted numeric not null,
 version int not null,actor uuid not null,closed timestamptz not null default clock_timestamp(),unique(item,version));
create table kavelyq_private.reward_event(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 source uuid not null references kavelyq_private.benefit on delete cascade,issued uuid not null references kavelyq_private.benefit on delete cascade,
 action text not null,units int not null,created timestamptz not null default clock_timestamp());
create table kavelyq_private.share_rule(
 booking uuid primary key references public.bookings on delete cascade,assistant uuid not null references public.staff,
 bps int not null check(bps between 1 and 9999));
create table kavelyq_private.proposal(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 status text not null default 'draft' check(status in ('draft','approved','executed','reversed')),
 target uuid references kavelyq_private.campaign,created timestamptz not null default clock_timestamp(),
 approved_by uuid,executed timestamptz,reversed timestamptz,baseline bigint not null,cost int not null check(cost between 0 and 10000000));
do $rls$
declare t text;
begin
 foreach t in array array['templates','return_credit','stocktake','reward_event','share_rule','proposal'] loop
 execute format('alter table kavelyq_private.%I enable row level security',t);
 execute format('revoke all on kavelyq_private.%I from public,anon,authenticated',t);
 end loop;
end $rls$;
-- Immutable test-only EUR document rows. Reference original by stable ID on refunds.
create function kavelyq_private.test_document() returns trigger language plpgsql security definer set search_path='' as $$
declare original_number text;
begin
 if new.reference is not null then
 select document->>'number' into strict original_number from kavelyq_private.sandbox_sale where business_id=new.business_id and booking=new.booking and id=new.reference and cents>0;
 end if;
 new.document:=new.document||jsonb_build_object('documentId',new.id,'number','TEST-'||new.id::text,'originalNumber',original_number,
 'legalInvoice',false,'fiscalized',false,'settled',false,'country','AT','currency','EUR','type',case when new.cents<0 then 'test_credit' else 'test_charge' end,
 'lines',jsonb_build_array(jsonb_build_object('item',new.kind,'quantity',1,'gross',new.cents,'net',new.cents-new.tax_cents,'tax',new.tax_cents,'bps',new.tax_bps)));
 return new;
end $$;
revoke all on function kavelyq_private.test_document() from public,anon,authenticated;
create trigger test_document before insert on kavelyq_private.sandbox_sale for each row execute function kavelyq_private.test_document();
create function public.commercial_ops(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner();cmd text:=coalesce(p->>'op','read');rid uuid:=(p->>'id')::uuid;
 qty numeric:=(p->>'units')::numeric;cust uuid:=(p->>'customer')::uuid;reward kavelyq_private.benefit;
 it kavelyq_private.plans;batch kavelyq_private.lot;vendor_id uuid;child uuid;template kavelyq_private.templates;
 proposal_row kavelyq_private.proposal;staff2 uuid:=(p->>'staff')::uuid;zone text;prior bigint;
begin
 select timezone into zone from public.businesses where id=b;
 select coalesce(sum(booked_price_cents),0) into prior from public.bookings where business_id=b and status='completed' and starts_at between now()-interval '30 days' and now();
 if cmd='read' then return jsonb_build_object('business',b,
 'templates',coalesce((select jsonb_agg(to_jsonb(t)) from kavelyq_private.templates t where business_id=b),'[]'),
 'credits',coalesce((select jsonb_agg(to_jsonb(t)) from kavelyq_private.return_credit t where business_id=b),'[]'),
 'counts',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from kavelyq_private.stocktake where business_id=b order by closed desc limit 50)t),'[]'),
 'memberships',coalesce((select jsonb_agg(to_jsonb(t)) from kavelyq_private.benefit t where business_id=b and kind='membership' and not exists(select from kavelyq_private.reward_event where source=t.id and action='renew')),'[]'),
 'replies',coalesce((select jsonb_agg(jsonb_build_object('id',id,'reply',reply,'flagged',flagged)) from kavelyq_private.feedback where business_id=b),'[]'),
 'splits',coalesce((select jsonb_agg(to_jsonb(t)) from (
 select x.id,a.assistant,x.staff_id,round(x.booked_price_cents::numeric*coalesce((select c.bps from kavelyq_private.commission c where c.staff=x.staff_id and c.from_day<=(x.starts_at at time zone zone)::date order by c.from_day desc limit 1),0)/10000) pool,a.bps
 from kavelyq_private.share_rule a join public.bookings x on x.id=a.booking where x.business_id=b and x.status='completed')t),'[]'),
 'proposals',coalesce((select jsonb_agg(to_jsonb(r)) from (select q.*,case when q.executed is not null then (select coalesce(sum(booked_price_cents),0) from public.bookings where business_id=b and status='completed' and starts_at>=q.executed and starts_at<least(now(),q.executed+interval '30 days')) end observed
 from kavelyq_private.proposal q where q.business_id=b order by created desc limit 50)r),'[]'),
 'forecast',jsonb_build_object('completed30',prior,'next30',(select coalesce(sum(booked_price_cents),0) from public.bookings where business_id=b and status='confirmed' and starts_at between now() and now()+interval '30 days'),
 'scheduled_minutes',(select coalesce(sum(extract(epoch from finishes-begins)/60),0) from kavelyq_private.site_shifts where business_id=b and begins between now() and now()+interval '30 days'),
 'reserved_minutes',(select coalesce(sum(extract(epoch from ends_at-starts_at)/60),0) from public.bookings where business_id=b and starts_at between now() and now()+interval '30 days' and status='confirmed'),
 'history',(select jsonb_agg((select coalesce(sum(booked_price_cents),0) from public.bookings where business_id=b and status='completed' and starts_at>=now()-make_interval(days=>7*k) and starts_at<now()-make_interval(days=>7*(k-1))) order by k) from generate_series(1,8) k)));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if cmd in ('transfer_gift','renew') then
 select * into strict reward from kavelyq_private.benefit where business_id=b and id=rid for update;
 if reward.version is distinct from (p->>'version')::int then raise exception 'STALE';end if;
 if cmd='transfer_gift' then
 if reward.kind<>'gift' or reward.expires<current_date or qty is null or qty<>trunc(qty) or qty not between 1 and reward.balance or cust=reward.customer or not exists(select from public.customers where id=cust and business_id=b and deleted_at is null) then raise exception 'GIFT';end if;
 update kavelyq_private.benefit set balance=balance-qty,version=version+1 where id=rid;
 insert into kavelyq_private.benefit(business_id,customer,service,kind,expires,issued,balance) values(b,cust,reward.service,'gift',reward.expires,qty,qty) returning id into child;
 else
 if reward.kind<>'membership' or exists(select from kavelyq_private.reward_event where source=rid and action='renew') or (p->>'expires')::date<=greatest(current_date,reward.expires) then raise exception 'RENEW';end if;
 qty:=reward.issued;
 insert into kavelyq_private.benefit(business_id,customer,service,kind,expires,issued,balance) values(b,reward.customer,reward.service,'membership',(p->>'expires')::date,qty,qty) returning id into child;
 update kavelyq_private.benefit set version=version+1 where id=rid;
 end if;
 insert into kavelyq_private.reward_event(business_id,source,issued,action,units) values(b,rid,child,cmd,qty);
 elsif cmd in ('close_count','supplier_return') then
 select * into strict it from kavelyq_private.plans where id=(p->>'item')::uuid and business_id=b for update;
 if cmd='close_count' then
 perform public.salon_desk(p||'{"op":"count"}'::jsonb);
 insert into kavelyq_private.stocktake(business_id,item,expected,counted,version,actor) values(b,it.id,it.amount,qty,it.version,auth.uid());
 else
 select * into strict batch from kavelyq_private.lot where id=(p->>'lot')::uuid and item=it.id;
 select supplier into strict vendor_id from kavelyq_private.material where item=it.id and business_id=b;
 perform public.salon_desk(p||'{"op":"return"}'::jsonb);
 insert into kavelyq_private.return_credit(business_id,movement,lot,supplier,expected) values(b,(select id from kavelyq_private.stock_log where item=it.id and revision=it.version+1),batch.id,vendor_id,batch.cost*qty);
 end if;
 elsif cmd='credit' then
 update kavelyq_private.return_credit set received=(p->>'cents')::int,reference=btrim(p->>'reference') where business_id=b and id=rid and received is null and nullif(btrim(p->>'reference'),'') is not null and p->>'cents' is not null;
 if not found then raise exception 'CREDIT';end if;
 elsif cmd='split' then
 if not exists(select from public.bookings where business_id=b and id=rid and status='completed' and staff_id<>staff2) or not exists(select from public.staff where business_id=b and id=staff2 and active) then raise exception 'SPLIT';end if;
 insert into kavelyq_private.share_rule values(rid,staff2,(p->>'bps')::int) on conflict(booking) do update set assistant=excluded.assistant,bps=excluded.bps;
 elsif cmd='template' then
 insert into kavelyq_private.templates(business_id,title,message,segment) values(b,p->>'title',p->>'message',p->>'segment') on conflict(business_id,title) do update set message=excluded.message,segment=excluded.segment;
 elsif cmd='schedule' then
 select * into strict template from kavelyq_private.templates where id=rid and business_id=b;
 insert into kavelyq_private.campaign(business_id,segment,title,cost,due,message) values(b,template.segment,template.title,(p->>'cost')::int,(p->>'due')::timestamp at time zone zone,template.message);
 elsif cmd='profile' then
 update kavelyq_private.listing set bio=btrim(p->>'bio'),latitude=(p->>'latitude')::numeric,longitude=(p->>'longitude')::numeric where business_id=b;
 if not found then raise exception 'LISTING_REQUIRED';end if;
 elsif cmd='reply' then
 update kavelyq_private.feedback set reply=nullif(btrim(p->>'reply'),''),flagged=false,state='pending' where business_id=b and id=rid;
 if not found then raise exception 'REVIEW';end if;
 elsif cmd='propose' then
 insert into kavelyq_private.proposal(business_id,baseline,cost) values(b,prior,(p->>'cost')::int) returning id into child;
 return to_jsonb(child);
 elsif cmd in ('authorize','execute','reverse') then
 select * into strict proposal_row from kavelyq_private.proposal where id=rid and business_id=b for update;
 if cmd='authorize' and proposal_row.status='draft' then
 update kavelyq_private.proposal set approved_by=auth.uid(),status='approved' where id=rid;
 elsif cmd='execute' and proposal_row.status='approved' then
 insert into kavelyq_private.campaign(business_id,segment,title,cost,due) values(b,'due','Operator rebooking review',proposal_row.cost,now()) returning id into child;
 update kavelyq_private.proposal set target=child,status='executed',executed=clock_timestamp() where id=rid;
 elsif cmd='reverse' and proposal_row.status='executed' then
 update kavelyq_private.campaign set status='cancelled' where business_id=b and id=proposal_row.target and status in ('draft','approved');
 if not found then raise exception 'ALREADY_PROCESSED';end if;
 update kavelyq_private.proposal set status='reversed',reversed=clock_timestamp() where id=rid;
 else raise exception 'TRANSITION';end if;
 else raise exception 'UNKNOWN';end if;
 return 'true';
end $$;
revoke all on function public.commercial_ops(jsonb) from public,anon;
grant execute on function public.commercial_ops(jsonb) to authenticated;

-- Paginate eligible profiles before computing optional availability for a selected service.
create function public.find_salons(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare skip int:=coalesce((p->>'page')::int,0)*10;
begin
 if skip not between 0 and 100000 or to_regclass('kavelyq_private.pilot_terms') is null then return '[]';end if;
 return (select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (
 select b.name,b.public_slug,l.city,l.bio,l.latitude,l.longitude,b.timezone,b.currency,b.business_type,
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select f.id,f.stars,f.note,f.reply from kavelyq_private.feedback f where f.business_id=b.id and f.state='published' order by f.id limit 20)t)reviews,
 (select coalesce(jsonb_agg(jsonb_build_object('name',s.name,'slug',s.public_slug,'minutes',s.duration_minutes,'cents',s.price_cents) order by s.name),'[]') from public.services s where s.active and s.business_id=b.id)services
 from kavelyq_private.listing l join public.businesses b on b.id=l.business_id
 join kavelyq_private.pilot_terms a on a.business_id=b.id and a.intake='reservation' and a.valid_until>now()
 where l.enabled and kavelyq_private.business_accepts_live_operations(b.id)
 and (coalesce(btrim(p->>'city'),'')='' or lower(l.city)=lower(btrim(p->>'city')))
 and (coalesce(btrim(p->>'term'),'')='' or position(lower(btrim(p->>'term')) in lower(b.name||' '||b.business_type))>0 or exists(select from public.services s where s.active and s.business_id=b.id and position(lower(btrim(p->>'term')) in lower(s.name))>0))
 and coalesce((select avg(stars) from kavelyq_private.feedback where business_id=b.id and state='published'),0)>=coalesce((p->>'stars')::int,0)
 order by b.name,b.id limit 11 offset skip)d);
end $$;
create function public.find_openings(p_slug text,p_service text,p_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if to_regclass('kavelyq_private.pilot_terms') is null then return '[]';end if;
 if p_day not between current_date-1 and current_date+366 then return '[]';end if;
 return (select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (
 select s.display_name as professional,h->>'time' as slot,h->>'label' as site,h->>'cents' as cents
 from public.businesses b join kavelyq_private.listing l on l.business_id=b.id and l.enabled
 join kavelyq_private.pilot_terms a on a.business_id=b.id and a.intake='reservation' and a.valid_until>now()
 join public.staff s on s.business_id=b.id and s.active
 cross join lateral jsonb_array_elements(public.site_availability(b.public_slug,s.public_slug,p_service,p_day)) h
 where b.public_slug=p_slug order by h->>'time',s.id limit 30)d);
end $$;
create function public.report_review(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update kavelyq_private.feedback f set flagged=true where id=p_id and state='published' and not flagged and exists(select from kavelyq_private.listing l where l.business_id=f.business_id and l.enabled);
 return true;
end $$;
revoke all on function public.find_salons(jsonb),public.find_openings(text,text,date),public.report_review(uuid) from public;
grant execute on function public.find_salons(jsonb),public.find_openings(text,text,date),public.report_review(uuid) to anon,authenticated;
notify pgrst,'reload schema';
commit;
