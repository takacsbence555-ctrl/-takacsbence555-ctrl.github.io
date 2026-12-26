-- Extension 10 only. Require all private tables to pass the generic ACL loop too.
do $$
declare fn regprocedure;
begin
 if (select count(*) from pg_class where relnamespace='kavelyq_private'::regnamespace
 and relkind='r' and relrowsecurity and relname in ('test_plans','test_ledger','sim_queue'))<>3 then raise exception 'sandbox tables';end if;
 foreach fn in array array['public.owner_sandbox(jsonb)'::regprocedure,'public.owner_simulation(boolean,boolean)'::regprocedure,
 'kavelyq_private.schedule_sim()'::regprocedure,'kavelyq_private.purge_sim()'::regprocedure] loop
 if not exists(select from pg_proc where oid=fn and prosecdef and 'search_path=""'=any(proconfig)
 and not has_function_privilege('anon',oid,'execute')
 and has_function_privilege('authenticated',oid,'execute')=(pronamespace='public'::regnamespace)) then raise exception 'simulation privileges %',fn;end if;
 end loop;
 if (select count(*) from pg_trigger where tgenabled in ('O','A')
 and tgfoid in ('kavelyq_private.schedule_sim()'::regprocedure,'kavelyq_private.purge_sim()'::regprocedure)
 and (tgrelid,tgname) in (('public.customers'::regclass,'sim_return'),('public.bookings'::regclass,'sim_reminder'),
 ('public.waitlist_requests'::regclass,'sim_opening'),('kavelyq_private.withdrawals'::regclass,'sim_receipt'),
 ('kavelyq_private.withdrawals'::regclass,'sim_purge_receipt'),('public.bookings'::regclass,'sim_purge_book'),
 ('public.customers'::regclass,'sim_purge_customer'),('public.waitlist_requests'::regclass,'sim_purge_list')))<>8 then raise exception 'simulation trigger drift';end if;
 if position('site_at' in pg_get_functiondef('public.get_public_manage_availability(uuid,date)'::regprocedure))=0 then raise exception 'manage patch';end if;
end $$;
