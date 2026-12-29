do $$
begin
 if not exists(select from pg_trigger where tgrelid='public.bookings'::regclass and tgname='site_time_guard' and tgenabled in ('O','A')) then raise exception 'clock guard'; end if;
 if exists(select from pg_proc where pronamespace='kavelyq_private'::regnamespace and proname in ('wall_instant','require_wall','site_time_guard','clear_customer_links')
 and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute') or not coalesce('search_path=""'=any(proconfig),false))) then raise exception 'clock or link ACL';end if;
 if to_regclass('kavelyq_private.customer_link') is not null then
 if not exists(select from pg_trigger where tgrelid='public.customers'::regclass and tgname='clear_customer_links' and tgenabled in ('O','A'))
 or has_function_privilege('anon','public.customer_desk(jsonb)','execute') or not has_function_privilege('authenticated','public.customer_desk(jsonb)','execute')
 or not has_function_privilege('anon','public.customer_access(jsonb)','execute') then raise exception 'customer access ACL'; end if;
 end if;
 if exists(select from pg_proc where pronamespace='public'::regnamespace and proname in ('find_nearby','customer_access','customer_desk')
 and (not prosecdef or not coalesce('search_path=""'=any(proconfig),false))) then raise exception 'definer drift';end if;
end $$;
