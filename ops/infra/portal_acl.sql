do $$
begin
 if (select count(*) from pg_class where relnamespace='kavelyq_private'::regnamespace and relkind='r' and relrowsecurity and relname in ('portal_pass','moderation_log','maintenance') and not exists(select from pg_policy where polrelid=pg_class.oid))<>3 then raise exception 'portal private ACL';end if;
 if exists(select from (values
 ('kavelyq_private.revoke_pass()'::regprocedure,false,false),
 ('kavelyq_private.log_review()'::regprocedure,false,false),
 ('kavelyq_private.assign_variant()'::regprocedure,false,false),
 ('kavelyq_private.cover_resource(uuid,tstzrange)'::regprocedure,false,false),
 ('kavelyq_private.route_resource()'::regprocedure,false,false),
 ('kavelyq_private.slot_ok(uuid,uuid,uuid,timestamptz,timestamptz,uuid)'::regprocedure,false,false),
 ('public.portal_admin(jsonb)'::regprocedure,false,true),
 ('public.portal_guest(uuid,jsonb)'::regprocedure,true,true)) as a(fid,guest,member)
 join pg_proc p on p.oid=a.fid where not p.prosecdef or not coalesce('search_path=""'=any(p.proconfig),false)
 or has_function_privilege('anon',p.oid,'execute')<>guest or has_function_privilege('authenticated',p.oid,'execute')<>member
 or exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) e where e.grantee=0 and e.privilege_type='EXECUTE')) then raise exception 'portal RPC drift';end if;
 if (select count(*) from pg_trigger where tgenabled in ('O','A') and (tgrelid,tgname,tgfoid) in
 (('public.customers'::regclass,'revoke_pass','kavelyq_private.revoke_pass()'::regprocedure),
 ('kavelyq_private.audience'::regclass,'assign_variant','kavelyq_private.assign_variant()'::regprocedure),
 ('kavelyq_private.feedback'::regclass,'log_review','kavelyq_private.log_review()'::regprocedure),
 ('kavelyq_private.busy'::regclass,'route_resource','kavelyq_private.route_resource()'::regprocedure),
 ('kavelyq_private.offering'::regclass,'reserve_spare','kavelyq_private.route_resource()'::regprocedure)))<>5 then raise exception 'portal trigger drift';end if;
end $$;
