begin;
set local plpgsql.check_asserts=on;
do $$
declare u uuid; b uuid; x jsonb;
begin
 assert not has_table_privilege('authenticated','kavelyq_private.infra_budget','select,update,insert,delete');
 assert not has_function_privilege('authenticated','public.nela_dispatch_slot()','execute');
 assert not has_function_privilege('anon','public.nela_health()','execute');
 assert not has_function_privilege('authenticated','public.nela_health()','execute');
 assert has_function_privilege('service_role','public.nela_health()','execute');
 assert (public.nela_health()->>'isolation')::boolean;
 assert public.nela_dispatch_slot();
 assert not public.nela_dispatch_slot();
 update kavelyq_private.infra_budget set used=96,slot=slot-1 where scope='dispatch';
 assert not public.nela_dispatch_slot();
 update kavelyq_private.infra_budget set day=day-1 where scope='dispatch';
 assert public.nela_dispatch_slot();
 alter table public.bookings disable trigger pilot_intake;
 assert not (public.nela_health()->>'isolation')::boolean;
end $$;
rollback;
