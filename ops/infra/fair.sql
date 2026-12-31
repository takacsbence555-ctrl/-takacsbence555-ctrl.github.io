-- Optional, fresh isolated clone only, after controls. Not part of product migrations.
begin;
set local lock_timeout='3s';
alter table kavelyq_private.delivery_job add column deadline timestamptz not null default 'infinity';
alter table kavelyq_private.delivery_job add column last_attempt uuid;
update kavelyq_private.delivery_job set last_attempt=lease where lease is not null;
create index delivery_pending_by_tenant on kavelyq_private.delivery_job(business_id,deadline,due,id) where status='ready';
create index delivery_expiry on kavelyq_private.delivery_job(deadline) where status='ready';
create table kavelyq_private.delivery_turn(
 business_id uuid primary key references public.businesses on delete cascade,
 touched timestamptz not null default '-infinity');
insert into kavelyq_private.delivery_turn select distinct business_id from kavelyq_private.delivery_job;
create table kavelyq_private.requeue_log(
 evidence uuid primary key, job uuid not null references kavelyq_private.delivery_job on delete cascade,
 attempts int not null, at_time timestamptz not null default now(), unique(job));
alter table kavelyq_private.delivery_turn enable row level security;
alter table kavelyq_private.requeue_log enable row level security;
revoke all on kavelyq_private.delivery_turn,kavelyq_private.requeue_log from public,anon,authenticated,service_role;
create function kavelyq_private.ensure_turn() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into kavelyq_private.delivery_turn(business_id) values(new.business_id) on conflict do nothing;
 return new;
end $$;
revoke all on function kavelyq_private.ensure_turn() from public,anon,authenticated,service_role;
create trigger ensure_turn after insert on kavelyq_private.delivery_job for each row execute function kavelyq_private.ensure_turn();
create function public.nela_due(b uuid,r uuid,k text,d bytea,cutoff timestamptz) returns uuid
language plpgsql security definer set search_path='' as $$
declare item uuid;
begin
 if cutoff is null or not isfinite(cutoff) or cutoff<=clock_timestamp() then raise exception 'INVALID_CUTOFF';end if;
 insert into kavelyq_private.delivery_job as j(business_id,ref,kind,document,deadline) values(b,r,k,d,cutoff)
 on conflict(business_id,ref,kind) do update set ref=j.ref where j.document=excluded.document and j.deadline=excluded.deadline returning id into item;
 if item is null then raise exception 'DOCUMENT_CONFLICT';end if;
 perform pg_notify('nela_ready','');
 return item;
end $$;
create or replace function public.nela_claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare x kavelyq_private.delivery_job;
begin
 update kavelyq_private.delivery_job set status='dead' where id in
 (select id from kavelyq_private.delivery_job where status='ready' and deadline<=clock_timestamp()
 order by deadline limit 100 for update skip locked);
 -- A worker crash after submission cannot safely be retried without evidence.
 update kavelyq_private.delivery_job set status='review' where id in
 (select id from kavelyq_private.delivery_job where status='leased' and due<=now() order by due limit 100 for update skip locked);
 -- A held reference must not hide another tenant's due work.
 update kavelyq_private.delivery_job set status='blocked' where id in
 (select j.id from kavelyq_private.delivery_job j where j.status='ready' and j.due<=now()
  and exists(select from kavelyq_private.delivery_hold h where h.business_id=j.business_id and h.ref=j.ref)
  order by j.due,j.id limit 100 for update of j skip locked);
 select j.* into x from kavelyq_private.delivery_job j
 join kavelyq_private.delivery_turn t on t.business_id=j.business_id
 where j.status='ready' and j.due<=now() and j.deadline>clock_timestamp()
 and not exists(select from kavelyq_private.delivery_hold h where h.business_id=j.business_id and h.ref=j.ref)
 order by t.touched,j.deadline,j.due,j.id limit 1 for update of t,j skip locked;
 if not found then return null;end if;
 if exists(select from kavelyq_private.delivery_hold where business_id=x.business_id and ref=x.ref) then
 update kavelyq_private.delivery_job set status='blocked' where id=x.id;return null;end if;
 update kavelyq_private.delivery_turn set touched=clock_timestamp() where business_id=x.business_id;
 update kavelyq_private.delivery_job set lease=gen_random_uuid(),attempts=attempts+1,status='leased',due=now()+interval '5 minutes'
 where id=x.id returning * into x;
 insert into kavelyq_private.usage_day as u values(x.business_id,(now() at time zone 'UTC')::date,x.kind,1,octet_length(x.document))
 on conflict(business_id,day,kind) do update set attempts=u.attempts+1,bytes=u.bytes+excluded.bytes;
 update kavelyq_private.delivery_job set last_attempt=x.lease where id=x.id;
 return jsonb_build_object('id',x.id,'business',x.business_id,'deadline',x.deadline,'lease',x.lease,'digest',encode(x.digest,'hex'),'body',encode(x.document,'base64'));
end $$;

-- Only after reviewed evidence of definitive non-acceptance. Never re-open uncertain or expired jobs.
create function public.nela_reopen(b uuid,j uuid,proof uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if proof is null then return false;end if;
 select attempts into n from kavelyq_private.delivery_job x where x.business_id=b and x.id=j and x.status='dead'
 and x.deadline>clock_timestamp() and not exists(select from kavelyq_private.delivery_hold h where h.business_id=b and h.ref=x.ref)
 for update;
 if not found then return false;end if;
 insert into kavelyq_private.requeue_log(evidence,job,attempts) values(proof,j,n) on conflict do nothing;
 if not found then return false;end if;
 update kavelyq_private.delivery_job set status='ready',due=now(),attempts=0,lease=null,receipt=null where id=j;
 return true;
end $$;
revoke all on function public.nela_due(uuid,uuid,text,bytea,timestamptz),public.nela_reopen(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.nela_due(uuid,uuid,text,bytea,timestamptz),public.nela_reopen(uuid,uuid,uuid) to service_role;
-- Bind delayed provider evidence to the exact review state under a row lock.
create table kavelyq_private.delivery_proof(
 evidence uuid primary key, job uuid not null references kavelyq_private.delivery_job on delete cascade,
 attempt uuid unique not null, accepted boolean not null, recorded timestamptz not null default now());
alter table kavelyq_private.delivery_proof enable row level security;
revoke all on kavelyq_private.delivery_proof from public,anon,authenticated,service_role;
create function public.nela_review(b uuid,j uuid,attempt_id uuid,content_hash text,proof uuid,ok boolean)
returns boolean language plpgsql security definer set search_path='' as $$ 
begin
 if proof is null or ok is null then return false;end if;
 perform 1 from kavelyq_private.delivery_job x where x.id=j and x.business_id=b and x.status='review'
 and x.last_attempt=attempt_id and encode(x.digest,'hex')=content_hash for update;
 if not found then return false;end if;
 insert into kavelyq_private.delivery_proof(evidence,job,attempt,accepted) values(proof,j,attempt_id,ok)
 on conflict do nothing;
 if not found then return false;end if;
 if public.nela_resolve(j,proof,ok) is not true then raise exception 'REVIEW_CONFLICT';end if;
 return true;
end $$;
revoke all on function public.nela_review(uuid,uuid,uuid,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.nela_review(uuid,uuid,uuid,text,uuid,boolean) to service_role;
commit;
