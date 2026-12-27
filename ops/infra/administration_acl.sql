do $$
begin
 if (select count(*) from pg_class where relnamespace='kavelyq_private'::regnamespace and relkind='r' and relrowsecurity and relname in ('templates','return_credit','stocktake','reward_event','share_rule','proposal') and not exists(select from pg_policy where polrelid=pg_class.oid))<>6 then raise exception 'administration private ACL';end if;
 if exists(select from (values ('kavelyq_private.test_document()'::regprocedure,false,false),
 ('public.commercial_ops(jsonb)'::regprocedure,false,true),
 ('public.find_salons(jsonb)'::regprocedure,true,true),
 ('public.find_openings(text,text,date)'::regprocedure,true,true),
 ('public.report_review(uuid)'::regprocedure,true,true)) as a(fid,guest,member)
 join pg_proc p on p.oid=a.fid where not p.prosecdef or not coalesce('search_path=""'=any(p.proconfig),false)
 or has_function_privilege('anon',p.oid,'execute')<>guest or has_function_privilege('authenticated',p.oid,'execute')<>member
 or exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) e where e.grantee=0 and e.privilege_type='EXECUTE')) then raise exception 'administration RPC drift';end if;
 if not exists(select from pg_trigger where tgname='test_document' and tgrelid='kavelyq_private.sandbox_sale'::regclass
 and tgfoid='kavelyq_private.test_document()'::regprocedure and tgenabled in ('O','A')) then raise exception 'missing test document guard';end if;
end $$;
