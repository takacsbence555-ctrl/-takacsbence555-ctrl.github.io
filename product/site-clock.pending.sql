-- 17. Site wall clocks. Keep existing RPC date keys in salon time.
begin;
set local lock_timeout='3s';
alter table kavelyq_private.plans add column site_zone text check(site_zone is null or kind='locations');

-- Require a single round-tripping instant. Probe both neighboring offsets
-- for modern IANA transitions including half-hour and date-line changes.
create function kavelyq_private.wall_instant(w timestamp,z text) returns timestamptz
 language sql stable strict set search_path='' as $$
 with probe as (select w at time zone z t),
 candidates as (select distinct (w-((d at time zone z)-(d at time zone 'UTC'))) at time zone 'UTC' as u
 from probe cross join lateral (values(t-interval '36 hours'),(t),(t+interval '36 hours')) a(d))
 select case when count(*)=1 then min(u) end from candidates where u at time zone z=w and isfinite(w)
$$;
create function kavelyq_private.require_wall(w timestamp,z text) returns timestamptz
 language plpgsql stable set search_path='' as $$
declare t timestamptz:=kavelyq_private.wall_instant(w,z);
begin
 if t is null then raise exception 'INVALID_OR_AMBIGUOUS_LOCAL_TIME';end if;
 return t;
end $$;
revoke all on function kavelyq_private.wall_instant(timestamp,text),kavelyq_private.require_wall(timestamp,text) from public,anon,authenticated;

create function kavelyq_private.site_time_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare z text;
begin
 if new.status in ('confirmed','pending') then
 select coalesce(i.site_zone,b.timezone) into strict z from public.businesses b left join kavelyq_private.plans i
 on i.business_id=b.id and i.id=kavelyq_private.site_at(b.id,new.staff_id,new.starts_at) where b.id=new.business_id;
 perform kavelyq_private.require_wall(new.starts_at at time zone z,z);
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.site_time_guard() from public,anon,authenticated;
create trigger site_time_guard before insert or update of starts_at,staff_id on public.bookings for each row execute function kavelyq_private.site_time_guard();

-- Keep the existing function ACLs, inventory and availability predicates.
do $upgrade$
declare f text; patched text;
begin
 f:=pg_get_functiondef('public.owner_operations(jsonb)'::regprocedure);
 patched:=replace(f,$a$'owner',is_owner,'zone',zone,$a$,$b$'owner',is_owner,'zone',zone,
 'clocks',coalesce((select jsonb_object_agg(i.id,coalesce(i.site_zone,zone)) from kavelyq_private.plans i where i.business_id=b and i.kind='locations' and not i.archived),'{}'::jsonb),$b$);
 if patched=f then raise exception 'CLOCK_READ_DRIFT';end if;
 f:=patched;
 patched:=replace(f,$a$elsif is_owner and op='shift' then$a$,$b$elsif is_owner and op='site_zone' then
 if not exists(select from pg_catalog.pg_timezone_names n where n.name=p->>'zone'
 and (n.name='UTC' or (n.name like '%/%' and n.name !~ '^(posix|right|SystemV)/'))) then raise exception 'INVALID_ZONE';end if;
 if exists(select from kavelyq_private.site_shifts h where h.site=rid and h.business_id=b and h.finishes>now()) then raise exception 'SITE_SCHEDULED';end if;
 update kavelyq_private.plans set site_zone=p->>'zone',version=version+1,changed_at=now(),changed_by=u
 where id=rid and business_id=b and kind='locations' and not archived and version=(p->>'version')::int;
 if not found then raise exception 'STALE_SITE';end if;
 elsif is_owner and op='shift' then
 select coalesce(i.site_zone,zone) into strict zone from kavelyq_private.plans i where i.id=rid and i.business_id=b and i.kind='locations' and not i.archived;
 perform kavelyq_private.require_wall((p->>'start')::timestamp,zone);
 perform kavelyq_private.require_wall((p->>'end')::timestamp,zone);$b$);
 if patched=f then raise exception 'SHIFT_DRIFT';end if;
 execute patched;
 f:=pg_get_functiondef('public.site_availability(text,text,text,date)'::regprocedure);
 patched:=replace(f,$a$'label',l.label$a$,$b$'label',l.label,'siteZone',coalesce(l.site_zone,b.timezone),
 'siteLocal',to_char(t.ts at time zone coalesce(l.site_zone,b.timezone),'YYYY-MM-DD HH24:MI')$b$);
 if patched=f then raise exception 'CLOCK_SLOT_DRIFT';end if;
 f:=patched;
 patched:=replace(f,'where kavelyq_private.slot_ok', $q$where kavelyq_private.wall_instant(p_date+slot::time,b.timezone)=t.ts
 and kavelyq_private.wall_instant(t.ts at time zone coalesce(l.site_zone,b.timezone),coalesce(l.site_zone,b.timezone))=t.ts
 and kavelyq_private.slot_ok$q$);
 if patched=f then raise exception 'CLOCK_SLOT_GUARD_DRIFT';end if;
 execute patched;
 f:=pg_get_functiondef('public.team_time(jsonb)'::regprocedure);
 patched:=replace(f,$a$elsif cmd='leave' then$a$,$b$elsif cmd='leave' then
 if loc is not null then
 select coalesce(i.site_zone,tz) into strict tz from kavelyq_private.plans i where i.id=loc and i.business_id=b and i.kind='locations' and not i.archived;
 end if;
 perform kavelyq_private.require_wall((p->>'start')::timestamp,tz);
 perform kavelyq_private.require_wall((p->>'end')::timestamp,tz);$b$);
 if patched=f then raise exception 'CLOCK_LEAVE_DRIFT';end if;
 execute patched;
 f:=pg_get_functiondef('public.manage_visit(uuid,jsonb)'::regprocedure);
 patched:=replace(f,'select timezone into tz from public.businesses where id=anchor.business_id;',
 $q$select coalesce(i.site_zone,y.timezone) into strict tz from public.businesses y left join kavelyq_private.plans i
 on i.business_id=y.id and i.id=kavelyq_private.site_at(y.id,anchor.staff_id,anchor.starts_at) where y.id=anchor.business_id;$q$);
 if patched=f then raise exception 'CLOCK_VISIT_DRIFT';end if;
 f:=patched;
 patched:=replace(f,$a$ts:=(p->>'start')::timestamp at time zone tz;$a$,$b$if action='move' then ts:=kavelyq_private.require_wall((p->>'start')::timestamp,tz);end if;$b$);
 if patched=f then raise exception 'CLOCK_MOVE_DRIFT';end if;
 execute patched;
end $upgrade$;
notify pgrst,'reload schema';
commit;
