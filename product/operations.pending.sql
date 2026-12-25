-- Product extension after workspace. Never run as an Auth user.
begin;
set local lock_timeout='3s';
create table kavelyq_private.site_shifts(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 site uuid not null references kavelyq_private.plans,staff uuid not null references public.staff,
 begins timestamptz not null, finishes timestamptz not null,actor uuid not null,
 check(finishes>begins and finishes-begins<=interval '24 hours'),
 exclude using gist(staff with =,tstzrange(begins,finishes,'[)') with &&));
create table kavelyq_private.vendors(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 name text not null check(length(btrim(name)) between 1 and 80),unique(business_id,name));
create table kavelyq_private.stock_log(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 item uuid not null references kavelyq_private.plans,revision integer not null,unique(item,revision),delta bigint not null,balance bigint not null,
 kind text not null, vendor uuid references kavelyq_private.vendors,booking uuid references public.bookings on delete set null,
 actor uuid not null,created timestamptz not null default clock_timestamp(),unique(item,booking));
alter table kavelyq_private.site_shifts enable row level security;
alter table kavelyq_private.vendors enable row level security;
alter table kavelyq_private.stock_log enable row level security;
revoke all on kavelyq_private.site_shifts,kavelyq_private.vendors,kavelyq_private.stock_log from public,anon,authenticated;
create function kavelyq_private.inventory_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='locations' and new.archived and exists(select from kavelyq_private.site_shifts where site=new.id and finishes>now()) then raise exception 'SITE_SCHEDULED';end if;
 if new.kind='inventory' and (tg_op='INSERT' or new.amount<>old.amount or new.archived<>old.archived) then
 insert into kavelyq_private.stock_log(business_id,item,revision,delta,balance,kind,actor)
 values(new.business_id,new.id,new.version,new.amount-coalesce(old.amount,0),new.amount,
 case when tg_op='INSERT' then 'opening' when new.archived then 'archive' else 'adjustment' end,new.changed_by);
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.inventory_history() from public,anon,authenticated;
create trigger inventory_history after insert or update on kavelyq_private.plans for each row execute function kavelyq_private.inventory_history();
create table kavelyq_private.roster_access(
 business_id uuid not null, user_id uuid not null,site uuid not null references kavelyq_private.plans,
 primary key(business_id,user_id,site),foreign key(business_id,user_id) references public.business_members on delete cascade);
alter table kavelyq_private.roster_access enable row level security;
revoke all on kavelyq_private.roster_access from public,anon,authenticated;
create function public.staff_schedule() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('site',i.label,'zone',b.timezone,'staff',s.display_name,'start',h.begins,'end',h.finishes) order by h.begins),'[]')
 from kavelyq_private.roster_access r join public.business_members m using(business_id,user_id)
 join kavelyq_private.plans i on i.business_id=r.business_id and i.id=r.site and not i.archived
 join kavelyq_private.site_shifts h on h.business_id=r.business_id and h.site=r.site
 join public.businesses b on b.id=h.business_id
 join public.staff s on s.business_id=b.id and s.id=h.staff and s.active
 where r.user_id=auth.uid() and m.role='staff' and h.finishes>=now() and kavelyq_private.business_accepts_live_operations(b.id)
$$;
revoke all on function public.staff_schedule() from public,anon;
grant execute on function public.staff_schedule() to authenticated;
create function public.owner_operations(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.require_business_owner(); u uuid:=auth.uid(); op text:=coalesce(p->>'op','read');
 rid uuid:=(p->>'id')::uuid; emp uuid:=(p->>'staff')::uuid; v uuid:=(p->>'vendor')::uuid; bk uuid:=(p->>'booking')::uuid;
 qty bigint:=(p->>'quantity')::bigint; rec kavelyq_private.plans; a timestamptz; z timestamptz;
 zone text; is_owner boolean; logid uuid;
begin
 if u is null or (select count(*) from public.business_members where user_id=u and role in ('owner','manager'))<>1 then raise exception 'AMBIGUOUS' using errcode='42501';end if;
 select role='owner' into is_owner from public.business_members where user_id=u and business_id=b;
 select timezone into zone from public.businesses where id=b;
 if op='read' then
 return jsonb_build_object('business',b,'owner',is_owner,'zone',zone,
 'members',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'sites',coalesce((select jsonb_agg(site) from kavelyq_private.roster_access where business_id=b and user_id=m.user_id),'[]'))) from public.business_members m where m.business_id=b and m.role='staff'),'[]') else '[]'::jsonb end,'staff',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',display_name) order by display_name) from public.staff where business_id=b and active),'[]'),
 'vendors',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from kavelyq_private.vendors where business_id=b),'[]'),
 'movements',coalesce((select jsonb_agg(to_jsonb(t)) from (select i.label,l.delta,l.balance,l.created,l.kind,s.name vendor from kavelyq_private.stock_log l join kavelyq_private.plans i on i.id=l.item and i.business_id=b left join kavelyq_private.vendors s on s.id=l.vendor and s.business_id=b where l.business_id=b order by l.created desc limit 100)t),'[]'),
 'shifts',coalesce((select jsonb_agg(to_jsonb(t)) from (select h.id,h.site,i.label,s.display_name,h.begins,h.finishes,
 (select coalesce(jsonb_agg(jsonb_build_object('start',x.starts_at,'end',x.ends_at,'status',x.status) order by x.starts_at),'[]') from public.bookings x where x.business_id=b and x.staff_id=h.staff and x.starts_at>=h.begins and x.ends_at<=h.finishes and x.status<>'cancelled') slots
 from kavelyq_private.site_shifts h join public.staff s on s.id=h.staff and s.business_id=b join kavelyq_private.plans i on i.id=h.site and i.business_id=b where h.business_id=b and h.finishes>now()-interval '30 days' order by h.begins)t),'[]'));
 end if;
 if not kavelyq_private.business_accepts_live_operations(b) then raise exception 'INACTIVE';end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if op in ('receive','consume') then
 select * into rec from kavelyq_private.plans where id=rid and business_id=b and kind='inventory' and not archived for update;
 if rec.id is null or rec.version is distinct from (p->>'version')::integer or qty is null or qty not between 1 and 1000000000 then raise exception 'INVALID_MOVEMENT';end if;
 if op='receive' then
 if bk is not null or not exists(select from kavelyq_private.vendors where id=v and business_id=b) then raise exception 'INVALID_VENDOR';end if;
 else
 if v is not null or not exists(select from public.bookings x where x.id=bk and x.business_id=b and x.status='completed' and (rec.location_id is null or exists(select from kavelyq_private.site_shifts h where h.site=rec.location_id and h.business_id=b and h.staff=x.staff_id and h.begins<=x.starts_at and h.finishes>=x.ends_at))) then raise exception 'INVALID_COMPLETION';end if;
 qty:=-qty;
 end if;
 update kavelyq_private.plans set amount=amount+qty,version=version+1,changed_by=u,changed_at=now() where id=rid;
 select id into strict logid from kavelyq_private.stock_log where item=rid and revision=rec.version+1;
 update kavelyq_private.stock_log set vendor=v,booking=bk,kind=op where id=logid;
 elsif is_owner and op='transfer' then
 select * into rec from kavelyq_private.plans where id=rid and business_id=b and kind='inventory' and not archived for update;
 if rec.id is null or rec.version is distinct from (p->>'version')::integer or qty is null or qty not between 1 and rec.amount then raise exception 'INVALID_TRANSFER';end if;
 update kavelyq_private.plans set amount=amount+qty,version=version+1,changed_by=u,changed_at=now()
 where business_id=b and kind='inventory' and not archived and id=(p->>'destination')::uuid and version=(p->>'targetVersion')::int and lower(label)=lower(rec.label) and location_id is distinct from rec.location_id;
 if not found then raise exception 'INVALID_DESTINATION';end if;
 update kavelyq_private.plans set amount=amount-qty,version=version+1,changed_by=u,changed_at=now() where id=rid;
 update kavelyq_private.stock_log set kind='transfer out' where item=rid and revision=rec.version+1;
 update kavelyq_private.stock_log set kind='transfer in' where item=(p->>'destination')::uuid and revision=(p->>'targetVersion')::integer+1;
 elsif is_owner and op in ('allow','deny') then
 if not exists(select from public.business_members where business_id=b and user_id=emp and role='staff') or not exists(select from kavelyq_private.plans where business_id=b and id=rid and kind='locations' and not archived) then raise exception 'INVALID_ACCESS';end if;
 if op='allow' then insert into kavelyq_private.roster_access values(b,emp,rid) on conflict do nothing;
 else delete from kavelyq_private.roster_access where business_id=b and user_id=emp and site=rid;end if;
 elsif is_owner and op='supplier' then
 insert into kavelyq_private.vendors(business_id,name) values(b,btrim(p->>'name'));
 elsif is_owner and op='shift' then
 if not exists(select from kavelyq_private.plans where id=rid and business_id=b and kind='locations' and not archived) or not exists(select from public.staff where id=emp and business_id=b and active) then raise exception 'INVALID_ASSIGNMENT';end if;
 a:=(p->>'start')::timestamp at time zone zone;z:=(p->>'end')::timestamp at time zone zone;
 if (a at time zone zone)<>(p->>'start')::timestamp or (z at time zone zone)<>(p->>'end')::timestamp then raise exception 'INVALID_LOCAL_TIME';end if;
 if exists(select from public.bookings where business_id=b and staff_id=emp and status<>'cancelled' and starts_at<z and ends_at>a and (starts_at<a or ends_at>z)) then raise exception 'SPLIT_BOOKING';end if;
 insert into kavelyq_private.site_shifts(business_id,site,staff,begins,finishes,actor) values(b,rid,emp,a,z,u);
 elsif is_owner and op='remove' then
 delete from kavelyq_private.site_shifts h where h.business_id=b and h.id=rid and h.begins>now() and not exists(select from public.bookings x where x.business_id=b and x.staff_id=h.staff and x.status<>'cancelled' and x.starts_at<h.finishes and x.ends_at>h.begins);
 if not found then raise exception 'SHIFT_LOCKED';end if;
 else raise exception 'FORBIDDEN' using errcode='42501';end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.owner_operations(jsonb) from public,anon;
grant execute on function public.owner_operations(jsonb) to authenticated;
create function kavelyq_private.shift_boundary() returns trigger language plpgsql security definer set search_path='' as $shift$
begin
 if new.status in ('confirmed','pending') then
 perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));
 if exists(select from kavelyq_private.site_shifts h where h.business_id=new.business_id and h.staff=new.staff_id and h.begins<new.ends_at and h.finishes>new.starts_at and (h.begins>new.starts_at or h.finishes<new.ends_at)) then raise exception 'SPLIT_BOOKING';end if;
 end if;
 return new;
end $shift$;
revoke all on function kavelyq_private.shift_boundary() from public,anon,authenticated;
create trigger shift_boundary before insert or update of starts_at,ends_at,staff_id on public.bookings for each row execute function kavelyq_private.shift_boundary();
notify pgrst, 'reload schema';
commit;
