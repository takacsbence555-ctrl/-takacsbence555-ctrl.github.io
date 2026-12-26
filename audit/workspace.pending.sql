-- Apply only after backup, owner hours and notification adapter. No external actions.
begin;
set local lock_timeout='3s';
create table kavelyq_private.plans(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 kind text not null check(kind in ('inventory','goals','locations','simulator')),
 label text not null check(length(btrim(label)) between 1 and 80),
 amount bigint not null check(amount between 0 and 1000000000),
 target bigint not null check(target between 0 and 1000000000),
 location_id uuid references kavelyq_private.plans(id), version int not null default 1,
 changed_by uuid not null, changed_at timestamptz not null default now(), archived boolean not null default false
);
create unique index active_plan_title on kavelyq_private.plans(business_id,kind,coalesce(location_id,business_id),lower(label)) where not archived;
alter table kavelyq_private.plans enable row level security;
create table kavelyq_private.action_results(
 draft_id uuid primary key references public.business_action_drafts on delete cascade,
 business_id uuid not null references public.businesses on delete cascade,
 actor uuid not null, executed_at timestamptz not null default now(),
 booking_id uuid unique references public.bookings on delete set null, linked_at timestamptz, linked_by uuid
);
alter table kavelyq_private.action_results enable row level security;
revoke all on kavelyq_private.plans,kavelyq_private.action_results from public,anon,authenticated;
-- Retain prior outcomes. Only one unfinished decision per subject and kind.
alter table public.business_action_drafts add column closed_at timestamptz;
alter table public.business_action_drafts drop constraint business_action_drafts_business_id_kind_subject_id_key;
create unique index open_decision on public.business_action_drafts(business_id,kind,subject_id)
 where closed_at is null and status<>'cancelled';
create or replace function public.owner_prepare_business_action(p_kind text,p_subject_id uuid)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare bid uuid:=kavelyq_private.require_business_owner(); row_data public.business_action_drafts;
begin
 if auth.uid() is null or (select count(*) from public.business_members where user_id=auth.uid() and role in ('owner','manager'))<>1 then
  raise exception 'AMBIGUOUS_WORKSPACE' using errcode='42501';
 end if;
 if p_kind in ('reactivation','rebooking') then
  perform 1 from public.customers where id=p_subject_id and business_id=bid and marketing_consent and deleted_at is null for share;
  if not found then raise exception 'CONSENT_REQUIRED';end if;
 elsif p_kind='waitlist' then
  perform 1 from public.waitlist_requests where id=p_subject_id and business_id=bid and status='waiting' and contact_permission and date_to>=current_date for share;
  if not found then raise exception 'REQUEST_UNAVAILABLE';end if;
 else raise exception 'INVALID_ACTION';end if;
 insert into public.business_action_drafts(business_id,kind,subject_id,created_by)
 values(bid,p_kind,p_subject_id,auth.uid())
 on conflict(business_id,kind,subject_id) where closed_at is null and status<>'cancelled'
 do update set kind=excluded.kind returning * into row_data;
 return to_jsonb(row_data);
end $$;
revoke all on function public.owner_prepare_business_action(text,uuid) from public,anon;
grant execute on function public.owner_prepare_business_action(text,uuid) to authenticated;
revoke insert,update,delete on public.business_action_drafts from public,anon,authenticated;

create function public.owner_workspace(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 bid uuid:=kavelyq_private.require_business_owner();
 op text:=coalesce(p->>'op','read'); k text:=p->>'kind';
 rid uuid:=(p->>'id')::uuid; loc uuid:=(p->>'location')::uuid;
 item kavelyq_private.plans; a public.business_action_drafts; result kavelyq_private.action_results;
 booking public.bookings; w public.waitlist_requests;
begin
 if bid is null or auth.uid() is null or (select count(*) from public.business_members where user_id=auth.uid() and role in ('owner','manager'))<>1 then
  raise exception 'AMBIGUOUS_WORKSPACE' using errcode='42501';
 end if;
 if op='read' then
  return jsonb_build_object('business',bid,'items',coalesce((select jsonb_agg(jsonb_build_object(
   'id',i.id,'kind',i.kind,'label',i.label,'amount',i.amount,'target',i.target,'location',i.location_id,'version',i.version)
   order by i.label,i.id) from kavelyq_private.plans i where business_id=bid and not archived),'[]'::jsonb),
   'decisions',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'subject',case when d.status='cancelled' then null
    when d.kind='waitlist' then (select display_name from public.waitlist_requests where business_id=bid and id=d.subject_id and contact_permission)
    else (select display_name from public.customers where business_id=bid and id=d.subject_id and deleted_at is null) end,'status',d.status,'executed',r.executed_at,
   'linked',r.linked_at,'value',case when b.status='completed' then b.booked_price_cents end) order by d.created_at desc)
   from public.business_action_drafts d left join kavelyq_private.action_results r on r.draft_id=d.id and r.business_id=bid
   left join public.bookings b on b.id=r.booking_id and b.business_id=bid where d.business_id=bid),'[]'::jsonb));
 elsif op in ('save','archive') then
  perform pg_advisory_xact_lock(hashtextextended(bid::text,0));
  if rid is not null then
   select * into item from kavelyq_private.plans where id=rid and business_id=bid and not archived for update;
   if item.id is null or item.version is distinct from (p->>'version')::int then raise exception 'STALE_RECORD'; end if;
   if op='archive' then
    if exists(select from kavelyq_private.plans where location_id=rid and not archived) then raise exception 'LOCATION_IN_USE';end if;
    update kavelyq_private.plans set archived=true,changed_at=now(),changed_by=auth.uid(),version=version+1 where id=rid;
    return 'true'::jsonb;
   end if;
   if k is distinct from item.kind then raise exception 'INVALID_KIND';end if;
  elsif op='archive' then raise exception 'INVALID_RECORD';
  end if;
  if k='simulator' and (p->>'amount')::numeric*(p->>'target')::numeric>9007199254740991 then raise exception 'INVALID_AMOUNT';end if;
  if loc is not null and (k not in ('inventory','simulator') or not exists(select from kavelyq_private.plans where id=loc and business_id=bid and kind='locations' and not archived)) then raise exception 'INVALID_LOCATION'; end if;
  if k in ('goals','simulator') and (p->>'target')::bigint=0 then raise exception 'PRICE_REQUIRED';end if;
  if rid is null then
   insert into kavelyq_private.plans(business_id,kind,label,amount,target,location_id,changed_by)
   values(bid,k,btrim(p->>'label'),(p->>'amount')::bigint,(p->>'target')::bigint,loc,auth.uid()) returning id into rid;
  else
   update kavelyq_private.plans set label=btrim(p->>'label'),amount=(p->>'amount')::bigint,target=(p->>'target')::bigint,
   location_id=loc,changed_at=now(),changed_by=auth.uid(),version=version+1 where id=rid;
  end if;
  return to_jsonb(rid);
 elsif op in ('execute','link','cancel') then
  select * into a from public.business_action_drafts where business_id=bid and id=rid for update;
  if a.id is null or a.status='cancelled' then raise exception 'UNAVAILABLE';end if;
  select * into result from kavelyq_private.action_results where draft_id=rid and business_id=bid;
  if op='cancel' and result.draft_id is null then
   update public.business_action_drafts set status='cancelled',closed_at=now() where id=rid;return 'true'::jsonb;
  end if;
  if a.status<>'approved' or a.approved_by is null then raise exception 'APPROVAL_REQUIRED';end if;
  if op='execute' and result.draft_id is null then
   if a.kind='waitlist' then
    perform 1 from public.waitlist_requests where business_id=bid and id=a.subject_id and contact_permission and status='waiting' and date_to>=current_date for share;
   else
    perform 1 from public.customers where business_id=bid and id=a.subject_id and marketing_consent and deleted_at is null for share;
   end if;
   if not found then raise exception 'PERMISSION_REQUIRED';end if;
   insert into kavelyq_private.action_results(draft_id,business_id,actor) values(rid,bid,auth.uid());
   return 'true'::jsonb;
  elsif op='link' and result.draft_id is not null and result.linked_at is null then
   select * into booking from public.bookings where business_id=bid and id=(p->>'booking')::uuid and status='completed' and created_at>=result.executed_at for share;
   if booking.id is null then raise exception 'INELIGIBLE_BOOKING';end if;
   if a.kind='waitlist' then
    select * into w from public.waitlist_requests where id=a.subject_id and business_id=bid;
    if w.id is null or w.service_id<>booking.service_id or (w.staff_id is not null and w.staff_id<>booking.staff_id) or (booking.starts_at at time zone (select timezone from public.businesses where id=bid))::date not between w.date_from and w.date_to or not exists(select from public.customers c where c.business_id=bid and c.id=booking.customer_id and c.deleted_at is null and
     (lower(nullif(c.email,''))=lower(w.email) or nullif(c.phone,'')=w.phone)) then raise exception 'UNRELATED_BOOKING';end if;
   elsif booking.customer_id is distinct from a.subject_id then raise exception 'UNRELATED_BOOKING';end if;
   update public.business_action_drafts set closed_at=now() where id=rid and business_id=bid;
   update kavelyq_private.action_results set booking_id=booking.id,linked_at=now(),linked_by=auth.uid() where draft_id=rid;
   return 'true'::jsonb;
  end if;
 end if;
 raise exception 'INVALID_TRANSITION';
end $$;
revoke all on function public.owner_workspace(jsonb) from public,anon;
grant execute on function public.owner_workspace(jsonb) to authenticated;
commit;
