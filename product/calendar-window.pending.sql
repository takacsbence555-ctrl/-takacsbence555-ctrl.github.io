-- 20. Bounded public calendar. No new read paths into tenant tables.
begin;
set local lock_timeout='3s';
create function public.calendar_window(p_business_slug text,p_staff_slug text,p_service_slug text,p_date date,p_local boolean)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if p_date is null or not isfinite(p_date) or p_date not between date '2000-01-01' and date '2100-12-31'
 or p_local is null or length(p_business_slug)>256 or length(p_service_slug)>256 or length(p_staff_slug)>256 then return '[]';end if;
 -- Civil clocks can be over 24 hours apart. Keep the original day/time for the booking lock.
 return (with days as materialized (
  select d,public.site_availability(p_business_slug,p_staff_slug,p_service_slug,d) as slots
  from (select p_date+i-(case when p_local then 2 else 0 end) d from generate_series(0,4) i) dates
 ) select coalesce(jsonb_agg(x||jsonb_build_object('businessDay',to_char(d,'YYYY-MM-DD'))
 order by (case when p_local then x->>'siteLocal' else to_char(d,'YYYY-MM-DD')||' '||(x->>'time') end),d,x->>'site'),'[]')
 from days cross join lateral jsonb_array_elements(slots) x
 where not p_local or left(x->>'siteLocal',10)=to_char(p_date,'YYYY-MM-DD'));
end $$;
revoke all on function public.calendar_window(text,text,text,date,boolean) from public;
grant execute on function public.calendar_window(text,text,text,date,boolean) to anon,authenticated;
do $upgrade$
declare f text:=pg_get_functiondef('public.get_public_booking_catalog(text)'::regprocedure);
begin
 if position('''site_booking'',true' in f)=0 then raise exception 'CATALOG_DRIFT';end if;
 execute replace(f,'''site_booking'',true','''calendar_window'',true,''site_booking'',true');
end $upgrade$;
notify pgrst,'reload schema';
commit;
