-- Apply only at explicit coordinated cutover after controls and guest ACL validation.
begin;
set local lock_timeout='3s';
-- Read-only after nearby. Include overloads and effective anonymous EXECUTE.
do $$
declare fn regprocedure; expected oid[]:=array[
 'public.cancel_public_booking(uuid)'::regprocedure,
 'public.create_public_booking_local_v2(text,text,text,date,time,text,text,text)'::regprocedure,
 'public.get_public_availability(text,text,text,date)'::regprocedure,
 'public.get_public_booking_catalog(text)'::regprocedure,
 'public.get_public_booking_manage(uuid)'::regprocedure,
 'public.get_public_branding(text)'::regprocedure,
 'public.get_public_manage_availability(uuid,date)'::regprocedure,
 'public.join_public_waitlist(text,text,text,text,text,text,date,date,boolean)'::regprocedure,
 'public.reschedule_public_booking_local(uuid,date,time)'::regprocedure,
 'public.withdraw_public_waitlist(uuid)'::regprocedure,
 'public.site_availability(text,text,text,date)'::regprocedure,
 'public.book_at_site(text,text,text,date,time,text,text,text,uuid)'::regprocedure,
 'public.booking_rights(uuid,text,text,boolean)'::regprocedure,
 'public.book_quoted(text,text,text,date,time,text,text,text,uuid,int)'::regprocedure,
 'public.waitlist_offer(uuid,uuid)'::regprocedure,
 'public.salon_directory(text)'::regprocedure,
 'public.submit_review(uuid,integer,text)'::regprocedure,
 'public.visit_options(jsonb)'::regprocedure,
 'public.reserve_visit(jsonb)'::regprocedure,
 'public.manage_visit(uuid,jsonb)'::regprocedure,
 'public.find_salons(jsonb)'::regprocedure,
 'public.find_openings(text,text,date)'::regprocedure,
 'public.report_review(uuid)'::regprocedure,
 'public.customer_access(jsonb)'::regprocedure,
 'public.find_nearby(jsonb)'::regprocedure,
 'public.calendar_window(text,text,text,date,boolean)'::regprocedure,
 'public.portal_guest(uuid,jsonb)'::regprocedure
]::oid[];
begin
 if exists(select from pg_proc p where pronamespace='public'::regnamespace and
 ((p.prosecdef and has_function_privilege('anon',p.oid,'execute') and not (p.oid=any(expected))) or
 (p.oid=any(expected) and (not has_function_privilege('anon',p.oid,'execute') or
 exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) e where e.grantee=0 and e.privilege_type='EXECUTE')))))
 then raise exception 'guest privilege drift'; end if;
 foreach fn in array expected loop
 execute format('revoke execute on function %s from public,anon,authenticated',fn);
 execute format('grant execute on function %s to service_role',fn);
 if has_function_privilege('anon',fn,'execute') or has_function_privilege('authenticated',fn,'execute') then raise exception 'residual guest grant'; end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
