begin;
set local lock_timeout='3s';
-- An order cannot be orphaned, and a labelled stock row must use a transfer.
create function kavelyq_private.protect_stock() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.kind='inventory' and exists(select from kavelyq_private.material where item=old.id) then
  if old.location_id is distinct from new.location_id then raise exception 'USE_TRANSFER';end if;
  if new.archived and exists(select from kavelyq_private.orders where item=old.id and state='open') then raise exception 'OPEN_ORDER';end if;
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.protect_stock() from public,anon,authenticated;
create trigger protect_stock before update of location_id,archived on kavelyq_private.plans for each row execute function kavelyq_private.protect_stock();
notify pgrst,'reload schema';
commit;
