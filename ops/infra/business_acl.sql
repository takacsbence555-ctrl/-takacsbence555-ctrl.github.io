do $$
begin
 if (select count(*) from pg_class where relnamespace='kavelyq_private'::regnamespace and relkind='r' and relrowsecurity and relname in ('benefit','redemption','loyalty','commission','campaign','audience','feedback','listing','sandbox_sale','operator_history') and not exists(select from pg_policy where polrelid=pg_class.oid))<>10 then raise exception 'business table or policy drift';end if;
 if exists(select from (values ('kavelyq_private.earn_visit()'::regprocedure,false,false),
('kavelyq_private.forget_business_data()'::regprocedure,false,false),
('kavelyq_private.forget_review()'::regprocedure,false,false),
('kavelyq_private.campaign_report(uuid)'::regprocedure,false,false),
('public.business_tools(jsonb)'::regprocedure,false,true),
('public.submit_review(uuid,integer,text)'::regprocedure,true,true),
('public.salon_directory(text)'::regprocedure,true,true)) as a(fid,guest,member)
 join pg_proc p on p.oid=a.fid where not p.prosecdef or not coalesce('search_path=""'=any(p.proconfig),false)
 or has_function_privilege('anon',p.oid,'execute')<>guest or has_function_privilege('authenticated',p.oid,'execute')<>member
 or exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) e where e.grantee=0 and e.privilege_type='EXECUTE')) then raise exception 'business RPC drift';end if;
 if (select count(*) from pg_trigger where tgenabled in ('O','A') and (tgname,tgrelid,tgfoid) in (('loyalty_visit','public.bookings'::regclass,'kavelyq_private.earn_visit()'::regprocedure),
('forget_business_data','public.customers'::regclass,'kavelyq_private.forget_business_data()'::regprocedure),
('forget_review','public.bookings'::regclass,'kavelyq_private.forget_review()'::regprocedure)))<>3 then raise exception 'business trigger drift';end if;
end $$;
