-- 14 after business. Append only. Public visit capabilities never expose other visits.
begin;
set local lock_timeout='3s';
create table kavelyq_private.leave_period(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 employee uuid not null references public.staff on delete cascade,cover uuid references public.staff,
 span tstzrange not null,check(not isempty(span) and employee is distinct from cover),
 exclude using gist(employee with =,span with &&));
alter table kavelyq_private.leave_period enable row level security;
revoke all on kavelyq_private.leave_period from public,anon,authenticated;
create function kavelyq_private.leave_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('confirmed','pending') then
 perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));
 if exists(select from kavelyq_private.leave_period where employee=new.staff_id and span && tstzrange(new.starts_at,new.ends_at,'[)')) then raise exception 'STAFF_ABSENT';end if;
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.leave_guard() from public,anon,authenticated;
create trigger leave_guard before insert or update of status,staff_id,starts_at,ends_at on public.bookings for each row execute function kavelyq_private.leave_guard();
do $patch$
declare f text:=pg_get_functiondef('kavelyq_private.slot_ok(uuid,uuid,uuid,timestamptz,timestamptz,uuid)'::regprocedure);
begin
 if position('select not exists(select from kavelyq_private.offering' in f)=0 then raise exception 'SLOT_VERSION';end if;
 execute replace(f,'select not exists(select from kavelyq_private.offering',
 $q$select not exists(select from kavelyq_private.leave_period where employee=s and span && tstzrange(a,z,'[)')) and not exists(select from kavelyq_private.offering$q$);
end $patch$;
create function public.visit_options(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare biz public.businesses;day0 date:=(p->>'day')::date;part jsonb;svc public.services;emp public.staff;
 choices jsonb;acc jsonb:='[]';n int:=0;offset_m int:=0;
begin
 select * into strict biz from public.businesses where public_slug=p->>'salon';
 if jsonb_typeof(p->'parts') is distinct from 'array' or jsonb_array_length(p->'parts') not between 2 and 8 or day0 is null or day0 not between (now() at time zone biz.timezone)::date and (now() at time zone biz.timezone)::date+4000 then raise exception 'VISIT_INPUT';end if;
 if not exists(select from kavelyq_private.pilot_terms where business_id=biz.id and intake='reservation' and valid_until>now()) then return '[]';end if;
 for part in select value from jsonb_array_elements(p->'parts') loop
 select * into strict svc from public.services where business_id=biz.id and public_slug=part->>'service' and active;
 select * into strict emp from public.staff where business_id=biz.id and public_slug=part->>'staff' and active;
 if not exists(select from public.staff_services where staff_id=emp.id and service_id=svc.id) then return '[]';end if;
 choices:=public.site_availability(biz.public_slug,emp.public_slug,svc.public_slug,day0);
 n:=n+1;
 if n=1 then
 select coalesce(jsonb_agg(a||jsonb_build_object('total',(a->>'cents')::bigint,'prices',jsonb_build_array(a->'cents'))),'[]') into acc from jsonb_array_elements(choices) a;
 else
 select coalesce(jsonb_agg(a||jsonb_build_object('total',(a->>'total')::bigint+(z->>'cents')::bigint,'prices',(a->'prices')||jsonb_build_array(z->'cents')) order by a->>'time'),'[]') into acc
 from jsonb_array_elements(acc) a join jsonb_array_elements(choices) z on z->>'site' is not distinct from a->>'site'
 and day0+(z->>'time')::time=day0+(a->>'time')::time+make_interval(mins=>offset_m)
 and ((day0+(z->>'time')::time) at time zone biz.timezone)=((day0+(a->>'time')::time) at time zone biz.timezone)+make_interval(mins=>offset_m);
 end if;
 offset_m:=offset_m+svc.duration_minutes;
 if acc='[]'::jsonb then exit;end if;
 end loop;
 return acc;
end $$;
create function public.reserve_visit(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare biz public.businesses;slot jsonb;part jsonb;svc public.services;emp public.staff;first_result jsonb;
 grp uuid:=gen_random_uuid();idx int:=0;cid uuid;bid uuid;start0 timestamptz;price int;
begin
 if p->'accepted' is distinct from 'true'::jsonb then raise exception 'POLICY';end if;
 select * into strict biz from public.businesses where public_slug=p->>'salon';
 perform pg_advisory_xact_lock(hashtextextended(biz.id::text,0));
 select a into strict slot from jsonb_array_elements(public.visit_options(p)) a where a->>'time'=p->>'time'
 and a->>'site' is not distinct from p->>'site' and a->'prices'=p->'prices';
 start0:=((p->>'day')::date+(slot->>'time')::time) at time zone biz.timezone;
 for part in select value from jsonb_array_elements(p->'parts') loop
 select * into strict svc from public.services where business_id=biz.id and public_slug=part->>'service' and active for share;
 select * into strict emp from public.staff where business_id=biz.id and public_slug=part->>'staff' and active for share;
 if idx=0 then
 first_result:=public.book_quoted(biz.public_slug,emp.public_slug,svc.public_slug,(p->>'day')::date,(slot->>'time')::time,p->>'name',p->>'email',p->>'phone',(slot->>'site')::uuid,(slot#>>'{prices,0}')::int);
 bid:=(first_result->>'booking_id')::uuid;
 select customer_id into strict cid from public.bookings where id=bid and business_id=biz.id;
 else
 perform kavelyq_private.assert_booking_slot(biz.id,emp.id,svc.id,start0,null);
 insert into public.bookings(business_id,customer_id,staff_id,service_id,starts_at,ends_at,status,source)
 values(biz.id,cid,emp.id,svc.id,start0,start0+make_interval(mins=>svc.duration_minutes),'confirmed','guest') returning id,booked_price_cents into bid,price;
 if price is distinct from (slot->'prices'->>idx)::int then raise exception 'PRICE_CHANGED';end if;
 end if;
 idx:=idx+1;insert into kavelyq_private.visit values(bid,grp,idx);
 start0:=start0+make_interval(mins=>svc.duration_minutes);
 end loop;
 return first_result||jsonb_build_object('parts',idx,'total',slot->'total');
end $$;
create function public.manage_visit(p_token uuid,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare anchor public.bookings;grp uuid;row0 record;tz text;action text:=coalesce(p->>'op','read');ts timestamptz;answer jsonb;gid uuid;
begin
 select * into anchor from public.bookings where manage_token=p_token and customer_id is not null;
 if not found then return '{}'::jsonb;end if;
 select group_id into grp from kavelyq_private.visit where booking=anchor.id;
 if grp is null then return '{}'::jsonb;end if;
 perform pg_advisory_xact_lock(hashtextextended(anchor.business_id::text,0));
 select timezone into tz from public.businesses where id=anchor.business_id;
 perform x.id from public.bookings x join kavelyq_private.visit v on v.booking=x.id where v.group_id=grp order by x.id for update of x;
 if not exists(select from public.bookings where id=anchor.id and manage_token=p_token and customer_id=anchor.customer_id)
 or exists(select from kavelyq_private.visit v join public.bookings x on x.id=v.booking where v.group_id=grp and (x.business_id<>anchor.business_id or x.customer_id is distinct from anchor.customer_id)) then return '{}'::jsonb;end if;
 if action not in ('read','cancel','move') then raise exception 'VISIT_ACTION';end if;
 if action<>'read' then
 perform set_config('nela.visit',grp::text,true);
 if p->'version' is distinct from (select jsonb_agg(jsonb_build_array(x.starts_at,x.status) order by v.position) from public.bookings x join kavelyq_private.visit v on x.id=v.booking where v.group_id=grp) then raise exception 'VISIT_CHANGED';end if;
 ts:=(p->>'start')::timestamp at time zone tz;
 if action='move' and (ts is null or ts<=now() or ts at time zone tz<>(p->>'start')::timestamp) then raise exception 'VISIT_TIME';end if;
 for row0 in select x.* from public.bookings x join kavelyq_private.visit v on v.booking=x.id where v.group_id=grp order by v.position loop
 if action='cancel' then perform public.cancel_public_booking(row0.manage_token);
 else
 if exists(select from kavelyq_private.pilot_terms t join public.businesses y on y.id=t.business_id where t.business_id=anchor.business_id and t.strict_cancel and now()>row0.starts_at-make_interval(hours=>y.cancellation_window_hours)) then raise exception 'POLICY';end if;
 perform public.reschedule_public_booking(row0.manage_token,ts);
 select ends_at into strict ts from public.bookings where id=row0.id;
 end if;
 end loop;
 end if;
 perform set_config('nela.visit','',true);
 select jsonb_build_object('zone',tz,'version',jsonb_agg(jsonb_build_array(x.starts_at,x.status) order by v.position),
 'parts',jsonb_agg(public.get_public_booking_manage(x.manage_token) order by v.position),'total',sum(x.booked_price_cents),
 'editable',bool_and(x.status in ('confirmed','pending') and x.starts_at>now())) into answer
 from public.bookings x join kavelyq_private.visit v on x.id=v.booking where v.group_id=grp;
 return answer;
end $$;

create function kavelyq_private.visit_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.source='guest' and (new.starts_at is distinct from old.starts_at or (new.status='cancelled' and old.status<>'cancelled'))
 and exists(select from kavelyq_private.visit where booking=old.id and group_id::text is distinct from current_setting('nela.visit',true))
 and not coalesce(kavelyq_private.can_manage_business(old.business_id),false) then raise exception 'GROUP_REQUIRED';end if;
 return new;
end $$;
revoke all on function kavelyq_private.visit_guard() from public,anon,authenticated;
create trigger visit_guard before update of starts_at,status on public.bookings for each row execute function kavelyq_private.visit_guard();
create table kavelyq_private.site_delegate(site uuid references kavelyq_private.plans on delete cascade,member uuid references auth.users on delete cascade,primary key(site,member));
alter table kavelyq_private.site_delegate enable row level security;
revoke all on kavelyq_private.site_delegate from public,anon,authenticated;
create function public.team_time(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid;tz text;employee_id uuid:=(p->>'staff')::uuid;replacement uuid:=(p->>'cover')::uuid;
 loc uuid:=(p->>'site')::uuid;actor uuid:=(p->>'member')::uuid;period tstzrange;r record;cmd text:=p->>'op';cnt int:=0;
begin
 if cmd='capacity' then
 return (select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (
 select i.id,i.label,x.id booking,x.starts_at,x.ends_at,s.display_name,x.status
 from kavelyq_private.site_delegate d join kavelyq_private.plans i on i.id=d.site and not i.archived
 join public.business_members m on m.business_id=i.business_id and m.user_id=d.member and m.role='staff'
 join public.bookings x on x.business_id=i.business_id and kavelyq_private.site_at(i.business_id,x.staff_id,x.starts_at)=i.id
 join public.staff s on s.id=x.staff_id where d.member=auth.uid() and x.status in ('confirmed','pending')
 and x.starts_at>=now() and x.starts_at<now()+interval '30 days' and kavelyq_private.business_accepts_live_operations(i.business_id)
 order by x.starts_at limit 300)d);
 end if;
 if cmd='confirm' then
 select x.business_id into strict b from public.bookings x where id=(p->>'booking')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 update public.bookings x set status='confirmed' where x.id=(p->>'booking')::uuid and x.business_id=b and x.status='pending' and x.starts_at>now()
 and kavelyq_private.business_accepts_live_operations(b) and exists(select from kavelyq_private.site_delegate d
 join public.business_members m on m.business_id=b and m.user_id=d.member and m.role='staff'
 join kavelyq_private.plans i on i.id=d.site and i.business_id=b and not i.archived
 where d.member=auth.uid() and d.site=kavelyq_private.site_at(b,x.staff_id,x.starts_at));
 if not found then raise exception 'DENIED' using errcode='42501';end if;
 return 'true';
 end if;
 b:=kavelyq_private.single_owner();
 select timezone into tz from public.businesses where id=b;
 if cmd='read' then return jsonb_build_object('periods',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'staff',employee,'start',lower(span),'end',upper(span),'cover',cover)),'[]') from kavelyq_private.leave_period where business_id=b and upper(span)>now()),
 'members',(select coalesce(jsonb_agg(jsonb_build_object('id',user_id,'name',user_id::text)),'[]') from public.business_members where business_id=b and role='staff'),
 'delegates',(select coalesce(jsonb_agg(to_jsonb(d)),'[]') from kavelyq_private.site_delegate d join kavelyq_private.plans i on i.id=d.site where i.business_id=b));end if;
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 if cmd in ('delegate','revoke') then
 if not exists(select from kavelyq_private.plans where id=loc and business_id=b and kind='locations' and not archived) then raise exception 'SITE';end if;
 if cmd='delegate' then
 if not exists(select from public.business_members where user_id=actor and business_id=b and role='staff') then raise exception 'MEMBER';end if;
 insert into kavelyq_private.site_delegate values(loc,actor) on conflict do nothing;
 else delete from kavelyq_private.site_delegate where site=loc and member=actor;end if;
 elsif cmd='remove_leave' then delete from kavelyq_private.leave_period where id=(p->>'id')::uuid and business_id=b;
 elsif cmd='leave' then
 period:=tstzrange((p->>'start')::timestamp at time zone tz,(p->>'end')::timestamp at time zone tz,'[)');
 if isempty(period) or not isfinite(lower(period)) or not isfinite(upper(period)) or lower_inf(period) or upper_inf(period) or lower(period)<now()
 or upper(period)-lower(period)>interval '366 days' or not exists(select from public.staff where id=employee_id and business_id=b and active)
 or (replacement is not null and not exists(select from public.staff where id=replacement and business_id=b and active)) then raise exception 'INVALID_LEAVE';end if;
 for r in select * from public.bookings where business_id=b and staff_id=employee_id and status in ('pending','confirmed') and period && tstzrange(starts_at,ends_at,'[)') order by starts_at for update loop
 if replacement is null or r.starts_at<=now() or not exists(select from public.staff_services where staff_id=replacement and service_id=r.service_id)
 or kavelyq_private.site_at(b,replacement,r.starts_at) is distinct from kavelyq_private.site_at(b,employee_id,r.starts_at) then raise exception 'COVER_REQUIRED';end if;
 perform kavelyq_private.assert_booking_slot(b,replacement,r.service_id,r.starts_at,r.id);
 update public.bookings set staff_id=replacement where id=r.id;cnt:=cnt+1;
 end loop;
 insert into kavelyq_private.leave_period(business_id,employee,cover,span) values(b,employee_id,replacement,period);
 else raise exception 'TIME_ACTION';end if;
 return jsonb_build_object('reassigned',cnt);
end $$;
create function kavelyq_private.clear_delegate() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from kavelyq_private.site_delegate d using kavelyq_private.plans i where d.site=i.id and i.business_id=old.business_id and d.member=old.user_id;
 return old;
end $$;
create trigger clear_delegate after delete or update of role,user_id,business_id on public.business_members for each row execute function kavelyq_private.clear_delegate();
revoke all on function kavelyq_private.clear_delegate() from public,anon,authenticated;
revoke all on function public.team_time(jsonb) from public,anon;
grant execute on function public.team_time(jsonb) to authenticated;
revoke all on function public.visit_options(jsonb),public.reserve_visit(jsonb),public.manage_visit(uuid,jsonb) from public;
grant execute on function public.visit_options(jsonb),public.reserve_visit(jsonb),public.manage_visit(uuid,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
