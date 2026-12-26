begin;
set local plpgsql.check_asserts=on;
do $$
declare u uuid; b uuid; x jsonb;
begin
 assert not has_table_privilege('authenticated','kavelyq_private.infra_budget','select,update,insert,delete');
 assert not has_function_privilege('authenticated','public.nela_dispatch_slot()','execute');
 assert not has_function_privilege('anon','public.nela_owner_advice_input()','execute');
 assert not has_function_privilege('authenticated','public.nela_health()','execute');
 assert has_function_privilege('service_role','public.nela_health()','execute');
 assert (public.nela_health()->>'isolation')::boolean;
 assert public.nela_dispatch_slot();
 assert not public.nela_dispatch_slot();
 update kavelyq_private.infra_budget set used=96,slot=slot-1 where scope='dispatch';
 assert not public.nela_dispatch_slot();
 update kavelyq_private.infra_budget set day=day-1 where scope='dispatch';
 assert public.nela_dispatch_slot();
 select m.user_id,m.business_id into strict u,b from public.business_members m
 where m.role='owner' and kavelyq_private.business_accepts_live_operations(m.business_id)
 and (select count(*) from public.business_members where user_id=m.user_id and role in ('owner','manager'))=1 limit 1;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 x:=public.nela_owner_advice_input();
 assert (x->>'allowed')::boolean and (x-'allowed'-'waitlist'-'overdue'-'prices')='{}'::jsonb;
 assert not (public.nela_owner_advice_input()->>'allowed')::boolean;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
 begin perform public.nela_owner_advice_input(); raise exception 'missed denial';exception when insufficient_privilege then null;end;
 alter table public.bookings disable trigger pilot_intake;
 assert not (public.nela_health()->>'isolation')::boolean;
end $$;
rollback;
