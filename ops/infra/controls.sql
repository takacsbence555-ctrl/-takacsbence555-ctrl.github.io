-- Optional after 21 and optional.sql. Service-only. No external actions.
begin;
set local lock_timeout='3s';
create table kavelyq_private.api_window(
 scope text check(scope ~ '^[0-9a-f]{64}$'), lane text, started timestamptz not null, used int not null check(used>0), primary key(scope,lane));
create index api_expiry on kavelyq_private.api_window(started);
create function public.nela_admit(p_scope text,p_lane text) returns boolean language plpgsql security definer set search_path='' as $$
declare weight int:=case when p_lane='calendar' then 5 else 1 end;
 cap int:=case p_lane when 'calendar' then 60 when 'browse' then 60 when 'reserve' then 6 when 'capability' then 20 when 'moderation' then 5 else 0 end;
begin
 if p_lane='calendar' then p_lane:='browse';end if;
 if cap=0 or p_scope is null or p_scope!~'^[0-9a-f]{64}$' then return false;end if;
 insert into kavelyq_private.api_window as w values(p_scope,p_lane,clock_timestamp(),weight)
 on conflict(scope,lane) do update set
 used=case when w.started<=clock_timestamp()-interval '60 seconds' then weight else w.used+weight end,
 started=case when w.started<=clock_timestamp()-interval '60 seconds' then clock_timestamp() else w.started end
 where w.started<=clock_timestamp()-interval '60 seconds' or w.used+weight<=cap;
 return found;
end $$;

create table kavelyq_private.delivery_job(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete cascade,
 ref uuid not null,kind text not null check(kind in ('contract','withdrawal','confirmation','reminder','cancel')),
 document bytea not null check(octet_length(document) between 1 and 262144),
 digest bytea generated always as (sha256(document)) stored,
 status text not null default 'ready' check(status in ('ready','leased','review','accepted','dead','blocked')),
 due timestamptz not null default now(),attempts int not null default 0,
 lease uuid,receipt uuid,unique(business_id,ref,kind));
create index delivery_due on kavelyq_private.delivery_job(due,id) where status in ('ready','leased');
create table kavelyq_private.usage_day(business_id uuid references public.businesses on delete cascade,day date,
 kind text,attempts bigint not null,bytes bigint not null,primary key(business_id,day,kind));
create table kavelyq_private.delivery_hold(business_id uuid references public.businesses on delete cascade,ref uuid,
 reason text not null check(reason in ('complaint','bounce','optout')),primary key(business_id,ref));
create function public.nela_enqueue(b uuid,r uuid,k text,d bytea) returns uuid language plpgsql security definer set search_path='' as $$
declare item uuid;
begin
 insert into kavelyq_private.delivery_job as j(business_id,ref,kind,document) values(b,r,k,d)
 on conflict(business_id,ref,kind) do update set ref=j.ref where j.document=excluded.document returning id into item;
 if item is null then raise exception 'DOCUMENT_CONFLICT'; end if;
 perform pg_notify('nela_ready','');
 return item;
end $$;
create function public.nela_claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare x kavelyq_private.delivery_job;
begin
 -- A worker crash after submission cannot safely be retried without evidence.
 update kavelyq_private.delivery_job set status='review' where id in
 (select id from kavelyq_private.delivery_job where status='leased' and due<=now() order by due limit 100 for update skip locked);
 -- A held reference must not hide another tenant's due work.
 update kavelyq_private.delivery_job set status='blocked' where id in
 (select j.id from kavelyq_private.delivery_job j where j.status='ready' and j.due<=now()
  and exists(select from kavelyq_private.delivery_hold h where h.business_id=j.business_id and h.ref=j.ref)
  order by j.due,j.id limit 100 for update of j skip locked);
 select j.* into x from kavelyq_private.delivery_job j where j.status='ready' and j.due<=now()
 and not exists(select from kavelyq_private.delivery_hold h where h.business_id=j.business_id and h.ref=j.ref)
 order by j.due,j.id limit 1 for update of j skip locked;
 if not found then return null;end if;
 if exists(select from kavelyq_private.delivery_hold where business_id=x.business_id and ref=x.ref) then
 update kavelyq_private.delivery_job set status='blocked' where id=x.id;return null;end if;
 update kavelyq_private.delivery_job set lease=gen_random_uuid(),attempts=attempts+1,status='leased',due=now()+interval '5 minutes'
 where id=x.id returning * into x;
 insert into kavelyq_private.usage_day as u values(x.business_id,(now() at time zone 'UTC')::date,x.kind,1,octet_length(x.document))
 on conflict(business_id,day,kind) do update set attempts=u.attempts+1,bytes=u.bytes+excluded.bytes;
 return jsonb_build_object('id',x.id,'lease',x.lease,'digest',encode(x.digest,'hex'),'body',encode(x.document,'base64'));
end $$;
create function public.nela_finish(j uuid,l uuid,outcome text,evidence uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if outcome is null or outcome not in ('accepted','unknown','rejected') or (outcome='accepted' and evidence is null) then return false;end if;
 update kavelyq_private.delivery_job set status=case when outcome='accepted' then 'accepted' when outcome='unknown' then 'review'
 when attempts>=5 then 'dead' else 'ready' end,receipt=evidence,
 due=now()+make_interval(mins=>(5<<(attempts-1))),lease=null
 where id=j and lease=l and status='leased' and due>now();
 return found;
end $$;
create function public.nela_resolve(j uuid,evidence uuid,accepted boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if evidence is null or accepted is null then return false;end if;
 update kavelyq_private.delivery_job set status=case when accepted then 'accepted' when attempts>=5 then 'dead' else 'ready' end,
 receipt=evidence,lease=null,due=now() where id=j and status='review';
 return found;
end $$;
create index delivery_pending on kavelyq_private.delivery_job(status,due) where status<>'accepted';
create function public.nela_dashboard() returns jsonb language sql security definer set search_path='' as $$
 select public.nela_ops_status() || jsonb_build_object(
 'gateway_locked',(
   select count(*)=27 and bool_and(
     not has_function_privilege('anon',f,'execute') and
     not has_function_privilege('authenticated',f,'execute') and
     has_function_privilege('service_role',f,'execute'))
   from unnest(array[
 'public.cancel_public_booking(uuid)'::regprocedure,
 'public.create_public_booking_local_v2(text,text,text,date,time,text,text,text)'::regprocedure,
 'public.get_public_availability(text,text,text,date)'::regprocedure,
 'public.get_public_booking_catalog(text)'::regprocedure,
 'public.get_public_booking_manage(uuid)'::regprocedure,
 'public.get_public_branding(text)'::regprocedure,
 'public.get_public_manage_availability(uuid,date)'::regprocedure,
 'public.join_public_waitlist(text,text,text,text,text,text,date,date,boolean)'::regprocedure,
 'public.reschedule_public_booking_local(uuid,date,time)'::regprocedure,
 'public.withdraw_public_waitlist(uuid)'::regprocedure,
 'public.site_availability(text,text,text,date)'::regprocedure,
 'public.book_at_site(text,text,text,date,time,text,text,text,uuid)'::regprocedure,
 'public.booking_rights(uuid,text,text,boolean)'::regprocedure,
 'public.book_quoted(text,text,text,date,time,text,text,text,uuid,int)'::regprocedure,
 'public.waitlist_offer(uuid,uuid)'::regprocedure,
 'public.salon_directory(text)'::regprocedure,
 'public.submit_review(uuid,integer,text)'::regprocedure,
 'public.visit_options(jsonb)'::regprocedure,
 'public.reserve_visit(jsonb)'::regprocedure,
 'public.manage_visit(uuid,jsonb)'::regprocedure,
 'public.find_salons(jsonb)'::regprocedure,
 'public.find_openings(text,text,date)'::regprocedure,
 'public.report_review(uuid)'::regprocedure,
 'public.customer_access(jsonb)'::regprocedure,
 'public.find_nearby(jsonb)'::regprocedure,
 'public.calendar_window(text,text,text,date,boolean)'::regprocedure,
 'public.portal_guest(uuid,jsonb)'::regprocedure
]::oid[]) as guest(f)
 ) and not exists(select from pg_proc p where p.pronamespace='public'::regnamespace
     and p.prosecdef and has_function_privilege('anon',p.oid,'execute')),
 'documents_ready',count(*) filter(where status='ready'),
 'documents_action',count(*) filter(where status in ('review','dead','blocked')
 or (status='leased' and due<=now()) or (status='ready' and due<now()-interval '15 minutes')))
 from kavelyq_private.delivery_job where status<>'accepted'
$$;
create function public.nela_prune() returns bigint language sql security definer set search_path='' as $$
 with stale as (select scope,lane from kavelyq_private.api_window where started<now()-interval '10 minutes'
 order by started limit 5000 for update skip locked),
 removed as (delete from kavelyq_private.api_window w using stale s where w.scope=s.scope and w.lane=s.lane returning 1)
 select count(*) from removed
$$;
create function public.nela_hold(b uuid,r uuid,why text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 insert into kavelyq_private.delivery_hold(business_id,ref,reason)
 select b,r,why where exists(select from kavelyq_private.delivery_job where business_id=b and ref=r)
 on conflict do nothing;
 return exists(select from kavelyq_private.delivery_hold where business_id=b and ref=r);
end $$;
do $$
declare t text; f regprocedure;
begin
 foreach t in array array['api_window','delivery_job','usage_day','delivery_hold'] loop
 execute format('alter table kavelyq_private.%I enable row level security',t);
 execute format('revoke all on kavelyq_private.%I from public,anon,authenticated',t);
 end loop;
 foreach f in array array['public.nela_dashboard()'::regprocedure,'public.nela_prune()'::regprocedure,'public.nela_hold(uuid,uuid,text)'::regprocedure,'public.nela_admit(text,text)'::regprocedure,'public.nela_enqueue(uuid,uuid,text,bytea)'::regprocedure,
 'public.nela_claim()'::regprocedure,'public.nela_finish(uuid,uuid,text,uuid)'::regprocedure,'public.nela_resolve(uuid,uuid,boolean)'::regprocedure] loop
 execute format('revoke all on function %s from public,anon,authenticated',f);
 execute format('grant execute on function %s to service_role',f);
 end loop;
end $$;
commit;
