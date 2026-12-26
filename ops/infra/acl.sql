do $$
declare fn regprocedure; n int;
begin
 foreach fn in array array['public.notification_claim_current(uuid,integer)'::regprocedure,'public.notification_finish_claim(uuid,integer,text)'::regprocedure,'public.notification_fail_claim(uuid,integer,text,boolean)'::regprocedure,'public.notification_record_event(text,text,text)'::regprocedure,'public.claim_due_email_notifications(integer)'::regprocedure] loop
  if has_function_privilege('anon',fn,'execute') or has_function_privilege('authenticated',fn,'execute') or not has_function_privilege('service_role',fn,'execute') then raise exception 'unexpected queue grant %',fn;end if;
 end loop;
 foreach fn in array array['public.owner_workspace(jsonb)'::regprocedure,'public.owner_prepare_business_action(text,uuid)'::regprocedure,'public.owner_set_staff_week_hours(uuid,jsonb)'::regprocedure,'public.owner_delete_customer_data(uuid)'::regprocedure] loop
  if has_function_privilege('anon',fn,'execute') or not has_function_privilege('authenticated',fn,'execute') then raise exception 'unexpected owner grant %',fn;end if;
 end loop;
 select count(*) into n from pg_class where relnamespace='kavelyq_private'::regnamespace and relrowsecurity and relname in ('plans','action_results','notification_delivery_events','notification_delivery_state','notification_suppressions');
 if n<>5 then raise exception 'missing private protections';end if;
end $$;
