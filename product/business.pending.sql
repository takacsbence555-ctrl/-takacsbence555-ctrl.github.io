-- 13. After salon. No external actions or live payment credentials.
begin;
set local lock_timeout='3s';
create table kavelyq_private.benefit(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 customer uuid not null references public.customers on delete cascade,kind text not null check(kind in ('points','membership','gift','package')),
 service uuid references public.services,expires date not null,issued int not null check(issued between 1 and 10000000),
 balance int not null check(balance>=0 and balance<=issued),version int not null default 1);
create table kavelyq_private.redemption(
 benefit uuid references kavelyq_private.benefit on delete cascade,booking uuid references public.bookings on delete cascade,
 units int not null check(units>0),created timestamptz not null default now(),primary key(benefit,booking));
create table kavelyq_private.loyalty(
 business_id uuid primary key references public.businesses on delete cascade,
 points integer not null check(points between 0 and 10000),days integer not null check(days between 1 and 3650));
alter table kavelyq_private.loyalty enable row level security;
revoke all on kavelyq_private.loyalty from public,anon,authenticated;
alter table kavelyq_private.benefit add column earned_for uuid unique references public.bookings on delete cascade;
create function kavelyq_private.earn_visit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.customer_id is distinct from old.customer_id or new.status<>'completed') then
 delete from kavelyq_private.benefit where earned_for=new.id;
 end if;
 if new.status='completed' and new.customer_id is not null and (tg_op='INSERT' or old.status is distinct from new.status or old.customer_id is distinct from new.customer_id) then
 insert into kavelyq_private.benefit(business_id,customer,kind,issued,balance,expires,earned_for)
 select p.business_id,new.customer_id,'points',p.points,p.points,(now() at time zone y.timezone)::date+p.days,new.id
 from kavelyq_private.loyalty p join public.businesses y on y.id=p.business_id join public.customers c on c.business_id=y.id
 where p.business_id=new.business_id and c.id=new.customer_id and c.deleted_at is null and p.points>0
 on conflict(earned_for) do nothing;
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.earn_visit() from public,anon,authenticated;
create trigger loyalty_visit after insert or update of customer_id,status on public.bookings for each row execute function kavelyq_private.earn_visit();
create table kavelyq_private.commission(
 staff uuid references public.staff on delete cascade,from_day date not null,bps int not null check(bps between 0 and 10000),primary key(staff,from_day));
create table kavelyq_private.campaign(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 segment text not null check(segment in ('due','regular','new','all')),title text not null check(length(btrim(title)) between 1 and 80),
 cost int not null check(cost between 0 and 10000000),status text not null default 'draft' check(status in ('draft','approved','simulated','cancelled')),
 due timestamptz not null,processed timestamptz,approved_by uuid);
create table kavelyq_private.audience(
 campaign uuid references kavelyq_private.campaign on delete cascade,customer uuid references public.customers on delete cascade,
 primary key(campaign,customer));
create table kavelyq_private.feedback(
 id uuid unique default gen_random_uuid(),booking uuid primary key references public.bookings on delete cascade,
 business_id uuid not null references public.businesses on delete cascade,stars int not null check(stars between 1 and 5),
 note text not null check(length(btrim(note)) between 1 and 400),state text not null default 'pending' check(state in ('pending','published','hidden')));
create table kavelyq_private.listing(
 business_id uuid primary key references public.businesses on delete cascade,city text not null check(length(btrim(city)) between 1 and 64),
 enabled boolean not null default false);
create table kavelyq_private.sandbox_sale(
 business_id uuid not null references public.businesses on delete cascade,booking uuid not null references public.bookings on delete cascade,
 id uuid primary key default gen_random_uuid(),revision integer not null,unique(booking,revision),
 kind text not null check(kind in ('deposit','balance','no_show','refund')),cents int not null check(cents<>0),tax_bps int not null check(tax_bps between 0 and 10000),
 tax_cents integer not null,created timestamptz not null default clock_timestamp(),reference uuid references kavelyq_private.sandbox_sale,
 document jsonb not null);
create table kavelyq_private.operator_history(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 topic text not null check(topic in ('rebook','capacity','revenue','inventory')),facts jsonb not null,
 created timestamptz not null default clock_timestamp(),actor uuid not null);
create function kavelyq_private.forget_business_data() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.deleted_at is not null then
 delete from kavelyq_private.benefit where customer=new.id;
 delete from kavelyq_private.feedback where booking in (select id from public.bookings where customer_id=new.id);
 end if;
 if not new.marketing_consent or new.deleted_at is not null then delete from kavelyq_private.audience where customer=new.id;end if;
 return new;
end $$;
create trigger forget_business_data after update of marketing_consent,deleted_at on public.customers for each row execute function kavelyq_private.forget_business_data();
create function kavelyq_private.forget_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.customer_id is distinct from old.customer_id or new.status<>'completed' then delete from kavelyq_private.feedback where booking=new.id;end if;
 return new;
end $$;
create trigger forget_review after update of customer_id,status on public.bookings for each row execute function kavelyq_private.forget_review();
create function public.submit_review(p_token uuid,p_stars int,p_note text) returns boolean language plpgsql security definer set search_path='' as $$
declare x public.bookings;
begin
 select * into x from public.bookings where manage_token=p_token and status='completed' and customer_id is not null for update;
 if x.id is null or not exists(select from public.customers where id=x.customer_id and deleted_at is null and business_id=x.business_id) then return false;end if;
 insert into kavelyq_private.feedback(booking,business_id,stars,note) values(x.id,x.business_id,p_stars,btrim(p_note)) on conflict do nothing;
 return found;
end $$;
create function public.salon_directory(p_city text default '') returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if to_regclass('kavelyq_private.pilot_terms') is null then return '[]'::jsonb;end if;
 return (select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (
 select b.name,b.public_slug,l.city,b.business_type,
 (select coalesce(jsonb_agg(to_jsonb(f)),'[]') from (select stars,note from kavelyq_private.feedback where business_id=b.id and state='published' order by id limit 20) f) reviews
 from kavelyq_private.listing l join public.businesses b on b.id=l.business_id
 join kavelyq_private.pilot_terms t on t.business_id=b.id
 where l.enabled and t.intake='reservation' and t.valid_until>now() and kavelyq_private.business_accepts_live_operations(b.id)
 and (coalesce(btrim(p_city),'')='' or lower(l.city)=lower(btrim(p_city))) order by b.name,b.id limit 100) d);end
$$;
-- Exclusive last simulated touch within 14 days. Associated value only.
create function kavelyq_private.campaign_report(b uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with linked as (
 select distinct on (x.id) x.id,c.id cid,x.booked_price_cents price from public.bookings x
 join kavelyq_private.audience a on a.customer=x.customer_id join kavelyq_private.campaign c on c.id=a.campaign
 where c.business_id=b and x.business_id=b and x.status='completed' and x.created_at>=c.processed and x.created_at<c.processed+interval '14 days'
 order by x.id,c.processed desc,c.id), stats as (
 select c.id,c.title,c.status,c.cost,c.due,c.segment,c.processed,count(l.id) conversions,coalesce(sum(l.price),0) gross,
 (select count(*) from kavelyq_private.audience where campaign=c.id) audience
 from kavelyq_private.campaign c left join linked l on l.cid=c.id where c.business_id=b group by c.id)
 select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('roi',case when cost>0 and status='simulated' then round(100.0*(gross-cost)/cost,2) end) order by due desc),'[]') from stats t
$$;
create function public.business_tools(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner();cmd text:=coalesce(p->>'op','read'); rid uuid:=(p->>'id')::uuid; emp uuid:=(p->>'staff')::uuid;
 cust uuid:=(p->>'customer')::uuid;sv uuid:=(p->>'service')::uuid;bk uuid:=(p->>'booking')::uuid; units int:=(p->>'units')::int;
 x public.bookings;credit kavelyq_private.benefit;c kavelyq_private.campaign; typ text:=p->>'kind'; k int; due_amount int; rate int;tax int; paid bigint;
 original kavelyq_private.sandbox_sale;details jsonb;zone text; snap jsonb; rev int;seq int;
begin
 select timezone into zone from public.businesses where id=b;
 if cmd='history' then
 return (select coalesce(jsonb_agg(to_jsonb(h) order by created desc),'[]') from (select topic,facts,created from kavelyq_private.operator_history where business_id=b and created>now()-interval '30 days' order by created desc limit 12)h);
 end if;
 if cmd='read' then
 return jsonb_build_object('business',b,
 'loyalty',(select to_jsonb(l) from kavelyq_private.loyalty l where business_id=b),
 'benefits',coalesce((select jsonb_agg(to_jsonb(t)) from kavelyq_private.benefit t where business_id=b and balance>0 and expires>=current_date),'[]'),
 'campaigns',kavelyq_private.campaign_report(b),
 'ratings',coalesce((select jsonb_agg(jsonb_build_object('id',id,'stars',stars,'text',note,'state',state)) from kavelyq_private.feedback where business_id=b),'[]'),
 'listing',(select to_jsonb(l) from kavelyq_private.listing l where business_id=b),
 'ledger',coalesce((select jsonb_agg(to_jsonb(r) order by created desc) from (select * from kavelyq_private.sandbox_sale where business_id=b order by created desc limit 200) r),'[]'),
 'memory',coalesce((select jsonb_agg(to_jsonb(h) order by created desc) from (select topic,facts,created from kavelyq_private.operator_history where business_id=b and created>now()-interval '30 days' order by created desc limit 12)h),'[]'),
 'performance',coalesce((select jsonb_agg(to_jsonb(r)) from (select s.display_name,s.id,count(appt.id) visits,coalesce(sum(appt.booked_price_cents),0) gross,coalesce(sum(round(appt.booked_price_cents::numeric*coalesce((select bps from kavelyq_private.commission where staff=s.id and from_day<=(appt.starts_at at time zone zone)::date order by from_day desc limit 1),0)/10000)),0) commission
 from public.staff s left join public.bookings appt on appt.staff_id=s.id and appt.business_id=b and appt.status='completed' and appt.starts_at between now()-interval '30 days' and now() where s.business_id=b group by s.id)r),'[]'));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if bk is not null then select * into strict x from public.bookings where business_id=b and id=bk for update;end if;
 if cmd='loyalty' then
 insert into kavelyq_private.loyalty values(b,units,(p->>'days')::int) on conflict(business_id) do update set points=excluded.points,days=excluded.days;
 elsif cmd='commission' then
 if not exists(select from public.staff where business_id=b and id=emp) then raise exception 'STAFF';end if;
 insert into kavelyq_private.commission values(emp,(p->>'day')::date,(p->>'bps')::int) on conflict(staff,from_day) do update set bps=excluded.bps;
 elsif cmd='issue' then
 if not exists(select from public.customers where business_id=b and id=cust and deleted_at is null) or (p->>'expires')::date<current_date
 or (sv is not null and not exists(select from public.services where business_id=b and id=sv and active)) then raise exception 'BENEFIT';end if;
 insert into kavelyq_private.benefit(business_id,customer,service,kind,expires,issued,balance) values(b,cust,sv,typ,(p->>'expires')::date,units,units) returning id into rid;
 return to_jsonb(rid);
 elsif cmd='redeem' then
 select * into strict credit from kavelyq_private.benefit where id=rid and business_id=b and expires>=current_date for update;
 if x.id is null or x.status<>'completed' or x.customer_id is distinct from credit.customer or (credit.service is not null and credit.service<>x.service_id)
 or (credit.kind in ('package','membership') and (units<>1 or exists(select from kavelyq_private.redemption a join kavelyq_private.benefit t on a.benefit=t.id where a.booking=bk and t.kind in ('package','membership'))))
 or credit.version is distinct from (p->>'version')::int or units>credit.balance or (credit.kind='gift' and units+coalesce((select sum(a.units) from kavelyq_private.redemption a join kavelyq_private.benefit t on a.benefit=t.id where a.booking=bk and t.kind='gift'),0)>x.booked_price_cents) then raise exception 'REDEMPTION';end if;
 insert into kavelyq_private.redemption(benefit,booking,units) values(rid,bk,units);
 update kavelyq_private.benefit set balance=balance-units,version=version+1 where id=rid;
 elsif cmd='campaign' then
 insert into kavelyq_private.campaign(business_id,segment,title,cost,due) values(b,p->>'segment',p->>'title',(p->>'cost')::int,coalesce((p->>'due')::timestamp at time zone zone,now())) returning id into rid;
 return to_jsonb(rid);
 elsif cmd in ('approve','cancel') then
 update kavelyq_private.campaign set status=case when cmd='approve' then 'approved' else 'cancelled' end,approved_by=auth.uid() where business_id=b and id=rid and (status='draft' or (status='approved' and cmd='cancel'));
 if not found then raise exception 'CAMPAIGN_STATE';end if;
 elsif cmd='process' then
 for c in select * from kavelyq_private.campaign where business_id=b and status='approved' and due<=now() order by due limit 20 for update loop
 insert into kavelyq_private.audience select c.id,y.id from public.customers y where y.business_id=b and y.deleted_at is null and y.marketing_consent and y.email is not null
 and (c.segment='all' or (c.segment='regular' and y.visit_count>=3) or (c.segment='new' and y.visit_count=0) or (c.segment='due' and y.next_due_at<now())) for share;
 update kavelyq_private.campaign set status='simulated',processed=clock_timestamp() where id=c.id;
 end loop;
 elsif cmd='moderate' then
 update kavelyq_private.feedback set state=p->>'state' where business_id=b and id=rid;
 if not found then raise exception 'REVIEW';end if;
 elsif cmd='listing' then
 insert into kavelyq_private.listing values(b,btrim(p->>'city'),(p->>'enabled')::boolean) on conflict(business_id) do update set city=excluded.city,enabled=excluded.enabled;
 elsif cmd='forget' then delete from kavelyq_private.operator_history where business_id=b;
 elsif cmd='analyse' then
 snap:=jsonb_build_object('revenue',(select coalesce(sum(booked_price_cents),0) from public.bookings where business_id=b and status='completed' and starts_at between now()-interval '30 days' and now()),
 'capacity',(select count(*) from public.bookings where business_id=b and status='confirmed' and starts_at between now() and now()+interval '7 days'),
 'inventory',(select count(*) from kavelyq_private.plans where business_id=b and kind='inventory' and not archived and amount<target),
 'rebook',(select count(*) from public.customers where business_id=b and marketing_consent and deleted_at is null and next_due_at<now()));
 delete from kavelyq_private.operator_history where business_id=b and (created<now()-interval '30 days' or id in (select id from kavelyq_private.operator_history where business_id=b order by created desc offset 99));
 insert into kavelyq_private.operator_history(business_id,topic,facts,actor) values(b,p->>'topic',snap,auth.uid());
 return snap;
 elsif cmd='sale' then
 if not exists(select from public.businesses where id=b and currency='EUR') then raise exception 'EUR_ONLY';end if;
 if x.id is null or units is null or units not between 1 and 100000000 or typ is null then raise exception 'INVALID_SALE';end if;
 select count(*),coalesce(sum(cents),0) into rev,paid from kavelyq_private.sandbox_sale where booking=bk and business_id=b;
 if rev is distinct from (p->>'revision')::int then raise exception 'STALE';end if;
 if typ='refund' then
 select * into strict original from kavelyq_private.sandbox_sale where business_id=b and booking=bk and id=rid and cents>0;
 if units>original.cents+coalesce((select sum(cents) from kavelyq_private.sandbox_sale where reference=rid),0) then raise exception 'REFUND_LIMIT';end if;
 rate:=original.tax_bps;
 due_amount:=-units;
 tax:=round((coalesce((select sum(cents) from kavelyq_private.sandbox_sale where reference=rid),0)-units)::numeric*rate/(10000+rate))-
 coalesce((select sum(tax_cents) from kavelyq_private.sandbox_sale where reference=rid),0);
 else
 if (typ='deposit' and x.status<>'confirmed') or (typ='balance' and x.status<>'completed') or (typ='no_show' and x.status<>'no_show')
 or paid+units>x.booked_price_cents or typ not in ('deposit','balance','no_show') then raise exception 'CHARGE_LIMIT';end if;
 rate:=(p->>'bps')::int;
 if rate is null or rate not between 0 and 10000 then raise exception 'TAX';end if;
 due_amount:=units;tax:=round(units::numeric*rate/(10000+rate));rid:=null;
 end if;
 select count(*)+1 into seq from kavelyq_private.sandbox_sale where business_id=b;
 details:=jsonb_build_object('sandbox',true,'number','TEST-'||seq,'currency','EUR','issuer','Synthetic seller','recipient','Synthetic guest',
 'issued',clock_timestamp(),'appointment',x.starts_at,'service',x.service_id,'quantity',1,'gross',due_amount,'tax',tax,'rateBps',rate,'net',due_amount-tax,'kind',typ,'original',rid,'fiscalized',false);
 insert into kavelyq_private.sandbox_sale(business_id,booking,revision,kind,cents,tax_bps,tax_cents,reference,document)
 values(b,bk,rev+1,typ,due_amount,rate,tax,rid,details);
 return details;
 else raise exception 'UNSUPPORTED';end if;
 return 'true'::jsonb;
end $$;
alter table kavelyq_private.benefit enable row level security;
revoke all on kavelyq_private.benefit from public,anon,authenticated;
alter table kavelyq_private.redemption enable row level security;
revoke all on kavelyq_private.redemption from public,anon,authenticated;
alter table kavelyq_private.commission enable row level security;
revoke all on kavelyq_private.commission from public,anon,authenticated;
alter table kavelyq_private.campaign enable row level security;
revoke all on kavelyq_private.campaign from public,anon,authenticated;
alter table kavelyq_private.audience enable row level security;
revoke all on kavelyq_private.audience from public,anon,authenticated;
alter table kavelyq_private.feedback enable row level security;
revoke all on kavelyq_private.feedback from public,anon,authenticated;
alter table kavelyq_private.listing enable row level security;
revoke all on kavelyq_private.listing from public,anon,authenticated;
alter table kavelyq_private.sandbox_sale enable row level security;
revoke all on kavelyq_private.sandbox_sale from public,anon,authenticated;
alter table kavelyq_private.operator_history enable row level security;
revoke all on kavelyq_private.operator_history from public,anon,authenticated;
revoke all on function kavelyq_private.forget_business_data() from public,anon,authenticated;
revoke all on function kavelyq_private.forget_review() from public,anon,authenticated;
revoke all on function kavelyq_private.campaign_report(uuid) from public,anon,authenticated;
revoke all on function public.business_tools(jsonb) from public,anon;
grant execute on function public.business_tools(jsonb) to authenticated;
revoke all on function public.salon_directory(text) from public,anon;
grant execute on function public.salon_directory(text) to authenticated;
revoke all on function public.submit_review(uuid,integer,text) from public,anon;
grant execute on function public.submit_review(uuid,integer,text) to authenticated;
grant execute on function public.salon_directory(text) to anon;
grant execute on function public.submit_review(uuid,integer,text) to anon;
notify pgrst,'reload schema';
commit;
