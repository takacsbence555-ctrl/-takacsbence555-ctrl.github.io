do $$
begin
 if not exists(select from pg_proc p join pg_trigger t on t.tgfoid=p.oid
 where p.oid='kavelyq_private.protect_stock()'::regprocedure and p.prosecdef and 'search_path=""'=any(p.proconfig)
 and not has_function_privilege('anon',p.oid,'execute') and not has_function_privilege('authenticated',p.oid,'execute')
 and t.tgname='protect_stock' and t.tgrelid='kavelyq_private.plans'::regclass and t.tgenabled in ('O','A')
 and t.tgtype=19) then raise exception 'stock trigger drift';end if;
end $$;
