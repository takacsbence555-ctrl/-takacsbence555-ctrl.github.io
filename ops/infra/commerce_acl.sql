-- Only if the optional commerce extension was applied.
do $$
declare fn regprocedure; n int;
begin
 select count(*) into n from pg_class where relnamespace='kavelyq_private'::regnamespace and relrowsecurity and relname in ('model_policy','material','orders','recipe','capacity')
 and not has_table_privilege('anon',oid,'select,insert,update,delete,truncate,references,trigger')
 and not has_table_privilege('authenticated',oid,'select,insert,update,delete,truncate,references,trigger');
 if n<>5 then raise exception 'missing commerce protections';end if;
 foreach fn in array array['public.owner_priority()'::regprocedure,'public.owner_supply(jsonb)'::regprocedure,
  'kavelyq_private.check_seats()'::regprocedure,'kavelyq_private.single_owner()'::regprocedure,'kavelyq_private.consume_recipe()'::regprocedure] loop
  if has_function_privilege('anon',fn,'execute') or
   has_function_privilege('authenticated',fn,'execute') is distinct from
    (select pronamespace='public'::regnamespace from pg_proc where oid=fn)
   or not exists(select from pg_proc where oid=fn and prosecdef and 'search_path=""'=any(proconfig))
  then raise exception 'unexpected commerce function %',fn;end if;
 end loop;
 if (select count(*) from pg_trigger where tgenabled in ('O','A') and (tgrelid,tgname) in
   (('public.bookings'::regclass,'recipe_completion'),('kavelyq_private.site_shifts'::regclass,'shift_seats'),
    ('kavelyq_private.capacity'::regclass,'site_seats')))<>3 then raise exception 'commerce trigger drift';end if;
end $$;
do $$
declare fn regprocedure;
begin
 foreach fn in array array['public.site_availability(text,text,text,date)'::regprocedure,'public.book_at_site(text,text,text,date,time,text,text,text,uuid)'::regprocedure,
 'kavelyq_private.site_at(uuid,uuid,timestamptz)'::regprocedure,'kavelyq_private.keep_site()'::regprocedure] loop
 if not exists(select from pg_proc where oid=fn and prosecdef and 'search_path=""'=any(proconfig)
 and has_function_privilege('anon',oid,'execute')=(pronamespace='public'::regnamespace)
 and has_function_privilege('authenticated',oid,'execute')=(pronamespace='public'::regnamespace)) then raise exception 'site privileges %',fn;end if;
 end loop;
 if (select count(*) from pg_trigger where tgenabled in ('O','A') and (tgrelid,tgname) in
  (('public.bookings'::regclass,'preserve_site'),('kavelyq_private.site_shifts'::regclass,'prevent_reassignment')))<>2 then raise exception 'site trigger drift';end if;
end $$;
