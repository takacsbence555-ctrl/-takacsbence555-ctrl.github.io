do $$
begin
 if (select count(*) from pg_class where relnamespace='kavelyq_private'::regnamespace and relkind='r' and relrowsecurity and relname in ('resources','offering','busy','visit','slot_offer','lot') and not exists(select from pg_policy where polrelid=pg_class.oid))<>6 then raise exception 'salon table or policy drift';end if;
 if exists(select from (values ('kavelyq_private.slot_ok(uuid,uuid,uuid,timestamptz,timestamptz,uuid)'::regprocedure,false,false),
('kavelyq_private.resource_guard()'::regprocedure,false,false),
('kavelyq_private.offer_slot()'::regprocedure,false,false),
('kavelyq_private.advance_offers(uuid,uuid)'::regprocedure,false,false),
('kavelyq_private.lot_open()'::regprocedure,false,false),
('kavelyq_private.lot_change()'::regprocedure,false,false),
('public.salon_desk(jsonb)'::regprocedure,false,true),
('public.staff_capacity()'::regprocedure,false,true),
('public.book_quoted(text,text,text,date,time,text,text,text,uuid,int)'::regprocedure,true,true),
('public.waitlist_offer(uuid,uuid)'::regprocedure,true,true)) as a(fid,guest,member)
 join pg_proc p on p.oid=a.fid where not p.prosecdef or not coalesce('search_path=""'=any(p.proconfig),false)
 or has_function_privilege('anon',p.oid,'execute')<>guest or has_function_privilege('authenticated',p.oid,'execute')<>member
 or exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) e where e.grantee=0 and e.privilege_type='EXECUTE')) then raise exception 'salon RPC drift';end if;
 if (select count(*) from pg_trigger where tgenabled in ('O','A') and (tgname,tgrelid,tgfoid) in (('zz_price_guard','public.bookings'::regclass,'kavelyq_private.resource_guard()'::regprocedure),
('reserve_resources','public.bookings'::regclass,'kavelyq_private.resource_guard()'::regprocedure),
('waitlist_hold','public.bookings'::regclass,'kavelyq_private.offer_slot()'::regprocedure),
('waitlist_release','public.waitlist_requests'::regclass,'kavelyq_private.offer_slot()'::regprocedure),
('opening_batch','kavelyq_private.material'::regclass,'kavelyq_private.lot_open()'::regprocedure),
('batch_change','kavelyq_private.stock_log'::regclass,'kavelyq_private.lot_change()'::regprocedure)))<>6 then raise exception 'salon trigger drift';end if;
end $$;
