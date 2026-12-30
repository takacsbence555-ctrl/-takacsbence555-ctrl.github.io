-- Discretionary spend only. Use worst-case integer micro-EUR. No live billing.
begin;
create table kavelyq_private.spend_limit(
 business_id uuid references public.businesses on delete cascade, period date,
 cap bigint not null check(cap between 0 and 9007199254740991),
 reserved bigint not null default 0 check(reserved between 0 and cap),
 primary key(business_id,period),check(extract(day from period)=1));
create table kavelyq_private.spend_ticket(
 business_id uuid not null,period date not null,request_id uuid not null,
 amount bigint not null check(amount>0),primary key(business_id,request_id),
 foreign key(business_id,period) references kavelyq_private.spend_limit on delete cascade);
alter table kavelyq_private.spend_limit enable row level security;
alter table kavelyq_private.spend_ticket enable row level security;
revoke all on kavelyq_private.spend_limit,kavelyq_private.spend_ticket from public,anon,authenticated,service_role;
create function public.nela_reserve_cost(b uuid,r uuid,maximum_micro bigint) returns text language plpgsql security definer set search_path='' as $$
declare m date:=date_trunc('month',clock_timestamp() at time zone 'UTC')::date;
 lim kavelyq_private.spend_limit;
begin
 if r is null or maximum_micro is null or maximum_micro<=0 then return 'deny';end if;
 select * into lim from kavelyq_private.spend_limit where business_id=b and period=m for update;
 if not found or maximum_micro>lim.cap-lim.reserved then return 'deny';end if;
 insert into kavelyq_private.spend_ticket values(b,m,r,maximum_micro) on conflict do nothing;
 if not found then return 'duplicate';end if;
 update kavelyq_private.spend_limit set reserved=reserved+maximum_micro where business_id=b and period=m;
 return case when (lim.reserved+maximum_micro)*10>=lim.cap*8 then 'allow_warn' else 'allow' end;
end $$;
revoke all on function public.nela_reserve_cost(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.nela_reserve_cost(uuid,uuid,bigint) to service_role;
commit;
