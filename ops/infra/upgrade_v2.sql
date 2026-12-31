-- Append-only optional v2. Wrapped by upgrade_ci.py in one transaction on a locked disposable clone.
create table kavelyq_private.proven_contact(
 business_id uuid not null references public.businesses on delete cascade,
 customer_id uuid not null references public.customers on delete cascade,
 subject_id uuid not null, evidence uuid unique not null, valid_until timestamptz not null check(isfinite(valid_until)),
 primary key(business_id,customer_id), unique(business_id,subject_id));
alter table kavelyq_private.proven_contact enable row level security;
revoke all on kavelyq_private.proven_contact from public,anon,authenticated,service_role;

create function kavelyq_private.drop_contact_proof() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email is distinct from old.email or new.business_id is distinct from old.business_id or new.deleted_at is not null then
  delete from kavelyq_private.proven_contact where customer_id=old.id;
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.drop_contact_proof() from public,anon,authenticated,service_role;
create trigger drop_contact_proof after update of business_id,email,deleted_at on public.customers
 for each row execute function kavelyq_private.drop_contact_proof();

-- Caller is the private fresh-session verifier. No enrollment via this function.
create function public.nela_issue_bound(b uuid,subject uuid,verified text,purpose text) returns uuid
language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 select c.id into cid from public.customers c join kavelyq_private.proven_contact k
  on k.customer_id=c.id and k.business_id=c.business_id
  where k.business_id=b and k.subject_id=subject and k.valid_until>clock_timestamp()
  and c.deleted_at is null and c.email::text=verified for update of c,k;
 if not found then return null;end if;
 if not public.nela_admit(encode(sha256(uuid_send(cid)||uuid_send(b)),'hex'),'reserve') then return null;end if;
 return public.issue_customer_challenge(b,cid,verified,purpose);
end $$;
revoke all on function public.nela_issue_bound(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.nela_issue_bound(uuid,uuid,text,text) to service_role;

-- Transactional event journal. No names, addresses, tokens, or provider requests.
create table kavelyq_private.booking_event(
 id bigint generated always as identity primary key,
 business_id uuid not null references public.businesses on delete cascade,
 booking uuid not null references public.bookings on delete cascade,
 kind text not null check(kind in ('confirmed','moved','cancelled')),
 starts_at timestamptz not null, occurred timestamptz not null default clock_timestamp(),
 state text not null default 'pending' check(state in ('pending','prepared','obsolete','expired')),
 unique(id,business_id));
create index booking_event_pending_v2 on kavelyq_private.booking_event(business_id,id) where state='pending';
create index booking_event_history_v2 on kavelyq_private.booking_event(booking,id);
alter table kavelyq_private.booking_event enable row level security;
revoke all on kavelyq_private.booking_event from public,anon,authenticated,service_role;
revoke all on sequence kavelyq_private.booking_event_id_seq from public,anon,authenticated,service_role;
create function kavelyq_private.capture_booking_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare k text;
begin
 if tg_op='INSERT' and new.status='confirmed' then k:='confirmed';
 elsif tg_op='UPDATE' then
  if new.status='cancelled' and old.status is distinct from new.status then k:='cancelled';
  elsif new.status='confirmed' and old.status is distinct from new.status then k:='confirmed';
  elsif new.status='confirmed' and old.starts_at is distinct from new.starts_at then k:='moved';
  end if;
 end if;
 if k is not null then
  update kavelyq_private.booking_event set state='obsolete' where booking=new.id and state='pending';
  insert into kavelyq_private.booking_event(business_id,booking,kind,starts_at) values(new.business_id,new.id,k,new.starts_at);
 end if;
 return new;
end $$;
revoke all on function kavelyq_private.capture_booking_event() from public,anon,authenticated,service_role;
create trigger capture_booking_event after insert or update of starts_at,status on public.bookings
 for each row execute function kavelyq_private.capture_booking_event();

-- Only explicitly routed businesses may prepare these documents. Never run two transports for one event.
create table kavelyq_private.event_route(
 business_id uuid primary key references public.businesses on delete cascade,
 expires timestamptz not null check(isfinite(expires)));
create table kavelyq_private.event_document(
 event_id bigint not null references kavelyq_private.booking_event on delete cascade,
 job uuid unique not null references kavelyq_private.delivery_job on delete cascade,
 kind text not null, evidence uuid not null, primary key(event_id,kind));
alter table kavelyq_private.event_route enable row level security;
alter table kavelyq_private.event_document enable row level security;
revoke all on kavelyq_private.event_route,kavelyq_private.event_document from public,anon,authenticated,service_role;

create function public.nela_prepare_event(b uuid,e bigint,k text,content bytea,cutoff timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare evt kavelyq_private.booking_event; ref_id uuid; proof uuid; job_id uuid;
begin
 select * into evt from kavelyq_private.booking_event where business_id=b and id=e for update;
 if not found or evt.state not in ('pending','prepared') or cutoff is null or cutoff<=clock_timestamp()
  or not isfinite(cutoff) or k is null or
  not ((evt.kind='cancelled' and k='cancel') or
   (evt.kind in ('confirmed','moved') and k in ('confirmation','reminder') and cutoff<=evt.starts_at))
  then return null;end if;
 select p.evidence into proof from public.bookings x join kavelyq_private.proven_contact p
 on p.customer_id=x.customer_id and p.business_id=x.business_id
 join kavelyq_private.event_route r on r.business_id=x.business_id
 where x.id=evt.booking and x.business_id=b and p.valid_until>clock_timestamp() and r.expires>clock_timestamp()
 and ((evt.kind='cancelled' and x.status='cancelled') or
      (evt.kind<>'cancelled' and x.status='confirmed' and x.starts_at=evt.starts_at))
 and not exists(select from kavelyq_private.booking_event later where later.booking=x.id and later.id>e);
 if not found then return null;end if;
 select j.ref into ref_id from kavelyq_private.event_document m join kavelyq_private.delivery_job j on m.job=j.id
 where m.event_id=e and m.kind=k;
 job_id:=public.nela_due(b,coalesce(ref_id,gen_random_uuid()),k,content,cutoff);
 insert into kavelyq_private.event_document values(e,job_id,k,proof) on conflict(event_id,kind) do nothing;
 update kavelyq_private.booking_event set state='prepared' where id=e;
 return job_id;
end $$;

-- Re-check just before dispatch. The privileged transport resolves the address separately.
create function public.nela_recipient(b uuid,j uuid,l uuid) returns uuid
language sql security definer set search_path='' as $$
 select p.customer_id from kavelyq_private.delivery_job d
 join kavelyq_private.event_document m on m.job=d.id and m.kind=d.kind
 join kavelyq_private.booking_event ev on ev.id=m.event_id and ev.business_id=d.business_id
 join public.bookings x on x.id=ev.booking and x.business_id=b
 join kavelyq_private.proven_contact p on p.customer_id=x.customer_id and p.business_id=b and p.evidence=m.evidence
 join kavelyq_private.event_route r on r.business_id=b
 where d.business_id=b and d.id=j and d.lease=l and d.status='leased' and d.due>clock_timestamp()
 and d.deadline>clock_timestamp() and p.valid_until>clock_timestamp() and r.expires>clock_timestamp()
 and not exists(select from kavelyq_private.delivery_hold h where h.business_id=b and h.ref=d.ref)
 and ev.state='prepared' and not exists(select from kavelyq_private.booking_event later where later.booking=x.id and later.id>ev.id)
 and ((ev.kind='cancelled' and x.status='cancelled') or (ev.kind<>'cancelled' and x.status='confirmed' and x.starts_at=ev.starts_at))
$$;
revoke all on function public.nela_prepare_event(uuid,bigint,text,bytea,timestamptz),public.nela_recipient(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.nela_prepare_event(uuid,bigint,text,bytea,timestamptz),public.nela_recipient(uuid,uuid,uuid) to service_role;
