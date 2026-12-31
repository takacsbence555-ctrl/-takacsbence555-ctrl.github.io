-- After lockdown, no accounts or communications, QA clone only.
begin;
do $fleet$
declare b uuid; s uuid; v uuid; n int; i int; j int;
begin
 if current_database() !~ '^qa_lanes_[0-9a-f]{32}$' or (public.nela_dashboard()->>'gateway_locked') is distinct from 'true'
 then raise exception 'ISOLATED_CLONE_REQUIRED';end if;
 for n in 1..60 loop
  insert into public.businesses(name,public_slug,business_type,onboarding_complete,trial_ends_at)
   values('Synthetic fleet '||n,'qa-fleet-'||n,'beauty',true,now()+interval '10 days') returning id into b;
  insert into kavelyq_private.pilot_terms(business_id,intake,valid_until) values(b,'reservation',now()+interval '1 hour');
  for i in 1..3 loop
   insert into public.staff(business_id,display_name,public_slug) values(b,'Team '||i,'qa-staff-'||i) returning id into s;
   insert into public.working_hours(staff_id,weekday,start_time,end_time)
    select s,d,make_time(8+i,0,0),make_time(16+i,0,0) from generate_series(1,6) d;
  end loop;
  for j in 1..2 loop
   insert into public.services(business_id,name,duration_minutes,price_cents,public_slug)
    values(b,'Treatment '||j,j*30,2500*j,'qa-service-'||j) returning id into v;
   insert into public.staff_services(staff_id,service_id) select id,v from public.staff where business_id=b;
  end loop;
 end loop;
end $fleet$;
commit;
