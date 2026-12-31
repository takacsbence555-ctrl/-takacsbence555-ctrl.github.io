-- Only a newly restored, locked qa_lanes database. Never depend on hosted demos.
begin;
do $fixture$
declare b uuid; s uuid; v uuid; kind text;
begin
 if current_database() !~ '^qa_lanes_[0-9a-f]{32}$' or (public.nela_dashboard()->>'gateway_locked') is distinct from 'true'
 then raise exception 'ISOLATED_CLONE_REQUIRED';end if;
 foreach kind in array array['beauty','nails'] loop
  insert into public.businesses(name,public_slug,business_type,onboarding_complete,trial_ends_at)
   values('Synthetic '||kind,'qa-locked-'||kind,kind,true,now()+interval '10 days') returning id into b;
  insert into public.staff(business_id,display_name,public_slug) values(b,'QA Professional','qa-staff') returning id into s;
  insert into public.services(business_id,name,duration_minutes,price_cents,public_slug)
   values(b,'Synthetic service',30,2500,'qa-service') returning id into v;
  insert into public.staff_services(staff_id,service_id) values(s,v);
  insert into public.working_hours(staff_id,weekday,start_time,end_time)
   select s,d,'09:00'::time,'18:00'::time from generate_series(0,6) d;
  insert into kavelyq_private.pilot_terms(business_id,intake,valid_until)
   values(b,'reservation',now()+interval '2 hours');
  assert public.get_public_booking_catalog('qa-locked-'||kind)#>>'{business,calendar_window}'='true';
  assert jsonb_array_length(public.calendar_window('qa-locked-'||kind,'qa-staff','qa-service',current_date+2,false))>0;
 end loop;
end $fixture$;
commit;
