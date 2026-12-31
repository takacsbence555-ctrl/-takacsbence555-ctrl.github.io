-- First transaction, before hours. Only reviewed signatures. Never grant CREATE to API roles.
begin;
set local lock_timeout='3s';
do $$ begin
 if has_schema_privilege('anon','public','create') or has_schema_privilege('authenticated','public','create')
 then raise exception 'UNTRUSTED_PUBLIC_SCHEMA';end if;
end $$;
alter function public.cancel_public_booking(uuid) set search_path = pg_catalog, public, pg_temp;
alter function public.complete_email_notification(uuid,text) set search_path = pg_catalog, public, pg_temp;
alter function public.create_owner_business(text,text,text,text,integer,integer) set search_path = pg_catalog, public, pg_temp;
alter function public.create_public_booking_local_v2(text,text,text,date,time without time zone,text,text,text) set search_path = pg_catalog, public, pg_temp;
alter function public.create_public_booking_v2(text,text,text,timestamp with time zone,text,text,text) set search_path = pg_catalog, public, pg_temp;
alter function public.create_public_booking(text,text,text,timestamp with time zone,text,text,text) set search_path = pg_catalog, public, pg_temp;
alter function public.create_public_operator_booking(text,uuid,text,text,timestamp with time zone,text) set search_path = pg_catalog, public, pg_temp;
alter function public.create_public_operator_booking(text,uuid,text,text,timestamp with time zone) set search_path = pg_catalog, public, pg_temp;
alter function public.expire_finished_trials() set search_path = pg_catalog, public, pg_temp;
alter function public.fail_email_notification(uuid,text) set search_path = pg_catalog, public, pg_temp;
alter function public.get_public_availability(text,text,text,date) set search_path = pg_catalog, public, pg_temp;
alter function public.get_public_booking_catalog(text) set search_path = pg_catalog, public, pg_temp;
alter function public.get_public_booking_manage(uuid) set search_path = pg_catalog, public, pg_temp;
alter function public.get_public_manage_availability(uuid,date) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_add_service(text,integer,integer) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_add_staff(text) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_add_time_off(uuid,timestamp with time zone,timestamp with time zone,text) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_remove_time_off(uuid) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_set_staff_service(uuid,uuid,boolean) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_set_working_hours(uuid,integer,time without time zone,time without time zone,boolean) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_setup_snapshot() set search_path = pg_catalog, public, pg_temp;
alter function public.owner_subscription_snapshot() set search_path = pg_catalog, public, pg_temp;
alter function public.owner_update_business_settings(text,text,text,integer,integer,text,text,text) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_update_service(uuid,text,integer,integer,boolean) set search_path = pg_catalog, public, pg_temp;
alter function public.owner_update_staff(uuid,text,boolean) set search_path = pg_catalog, public, pg_temp;
alter function public.queue_booking_notifications() set search_path = pg_catalog, public, pg_temp;
alter function public.reschedule_public_booking_local(uuid,date,time without time zone) set search_path = pg_catalog, public, pg_temp;
alter function public.reschedule_public_booking(uuid,timestamp with time zone) set search_path = pg_catalog, public, pg_temp;
commit;
