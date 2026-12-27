do $$
begin
 if (select count(*) from pg_class where relnamespace='kavelyq_private'::regnamespace and relkind='r' and relrowsecurity and relname in ('leave_period','site_delegate') and not exists(select from pg_policy where polrelid=pg_class.oid))<>2 then raise exception 'visits table or policy drift';end if;
 if exists(select from (values ('kavelyq_private.leave_guard()'::regprocedure,false,false),
('kavelyq_private.visit_guard()'::regprocedure,false,false),
('kavelyq_private.clear_delegate()'::regprocedure,false,false),
('public.team_time(jsonb)'::regprocedure,false,true),
('public.visit_options(jsonb)'::regprocedure,true,true),
('public.reserve_visit(jsonb)'::regprocedure,true,true),
('public.manage_visit(uuid,jsonb)'::regprocedure,true,true)) as a(fid,guest,member)
 join pg_proc p on p.oid=a.fid where not p.prosecdef or not coalesce('search_path=""'=any(p.proconfig),false)
 or has_function_privilege('anon',p.oid,'execute')<>guest or has_function_privilege('authenticated',p.oid,'execute')<>member
 or exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) e where e.grantee=0 and e.privilege_type='EXECUTE')) then raise exception 'visits RPC drift';end if;
 if (select count(*) from pg_trigger where tgenabled in ('O','A') and (tgname,tgrelid,tgfoid) in (('leave_guard','public.bookings'::regclass,'kavelyq_private.leave_guard()'::regprocedure),
('visit_guard','public.bookings'::regclass,'kavelyq_private.visit_guard()'::regprocedure),
('clear_delegate','public.business_members'::regclass,'kavelyq_private.clear_delegate()'::regprocedure)))<>3 then raise exception 'visits trigger drift';end if;
end $$;
