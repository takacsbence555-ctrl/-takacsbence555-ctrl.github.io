-- Separate opt-in gate. Requires Supabase Auth and a working admin provisioning procedure.
begin;
set local lock_timeout='3s';
create table kavelyq_private.pilot_invitations(
 email text primary key check(email=lower(btrim(email)) and email like '%@%'),
 expires_at timestamptz not null, used_at timestamptz
);
alter table kavelyq_private.pilot_invitations enable row level security;
revoke all on kavelyq_private.pilot_invitations from public,anon,authenticated;
create function kavelyq_private.consume_pilot_invitation() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 update kavelyq_private.pilot_invitations set used_at=clock_timestamp()
 where email=lower(btrim(new.email)) and used_at is null and expires_at>clock_timestamp();
 if not found then raise exception 'INVITATION_REQUIRED' using errcode='42501';end if;
 return new;
end $$;
revoke all on function kavelyq_private.consume_pilot_invitation() from public,anon,authenticated;
create trigger nelavudari_invitation before insert on auth.users for each row execute function kavelyq_private.consume_pilot_invitation();
commit;
