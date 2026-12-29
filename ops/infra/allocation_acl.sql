do $$
declare p oid:='public.sandbox_page(timestamptz,uuid)'::regprocedure;
 a oid:='kavelyq_private.allocate_test_sale()'::regprocedure;
begin
 if has_function_privilege('anon',p,'execute') or not has_function_privilege('authenticated',p,'execute')
 or has_function_privilege('authenticated',a,'execute') or has_function_privilege('anon',a,'execute')
 or (select count(*) from pg_proc where oid in (p,a) and prosecdef and 'search_path=""'=any(proconfig))<>2
 or not exists(select from pg_trigger where tgrelid='kavelyq_private.sandbox_sale'::regclass
 and tgname='zz_allocate_test' and tgfoid=a and tgenabled in ('O','A'))
 or (select count(*) from pg_index where indrelid='kavelyq_private.sandbox_sale'::regclass and indisvalid
 and indexrelid in ('kavelyq_private.sandbox_post_once'::regclass,'kavelyq_private.sandbox_refunds'::regclass,'kavelyq_private.sandbox_pages'::regclass))<>3
 or not exists(select from pg_index where indexrelid='kavelyq_private.sandbox_post_once'::regclass and indisunique)
 then raise exception 'allocation guard';end if;
end $$;
