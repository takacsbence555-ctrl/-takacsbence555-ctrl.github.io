-- Extension 10 after commerce. Simulation only. No provider or entitlement writes.
begin;
set local lock_timeout='3s';
create table kavelyq_private.test_plans(
 code text primary key, monthly_cents integer not null check(monthly_cents between 0 and 99999999),
 seats integer not null check(seats>0), sites integer not null check(sites>0), enabled boolean not null default true);
insert into kavelyq_private.test_plans values ('solo',2900,1,1,true),('team',7900,10,3,true);
create table kavelyq_private.test_ledger(
 business_id uuid references public.businesses on delete cascade, revision integer not null, document uuid unique not null default gen_random_uuid(),
 code text references kavelyq_private.test_plans not null, cents int not null, state text not null, event text not null,
 seats int not null,sites int not null, effective timestamptz not null default now(),through_date timestamptz not null,
 primary key(business_id,revision));
create function public.owner_sandbox(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner(); a text:=coalesce(p->>'op','read'); r kavelyq_private.test_ledger; plan kavelyq_private.test_plans; next_state text; deadline timestamptz;
begin
 perform pg_advisory_xact_lock(hashtextextended(b::text,0));
 select * into r from kavelyq_private.test_ledger where business_id=b order by revision desc limit 1;
 if a='read' then
 return jsonb_build_object('business',b,'sandbox',true,'revision',coalesce(r.revision,0),'state',coalesce(r.state,'none'),
 'entitled',coalesce(r.state in ('active','ending') and r.through_date>now(),false),
 'plans',(select jsonb_agg(to_jsonb(t) order by monthly_cents) from kavelyq_private.test_plans t where enabled),
 'documents',coalesce((select jsonb_agg(to_jsonb(d)-'business_id' order by revision desc) from (select * from kavelyq_private.test_ledger where business_id=b order by revision desc limit 50)d),'[]'));
 end if;
 if (p->>'revision')::int is distinct from coalesce(r.revision,0) then raise exception 'STALE';end if;
 select * into strict plan from kavelyq_private.test_plans where code=case when a in ('start','change') then p->>'code' else r.code end;
 deadline:=r.through_date;
 if a='start' and plan.enabled and (r.state is null or r.state='closed') then next_state:='pending';deadline:=now();
 elsif a='settle' and r.state in ('pending','past_due') then next_state:='active';deadline:=greatest(now(),deadline)+interval '1 month';
 elsif a='fail' and r.state='pending' then next_state:='past_due';
 elsif a='change' and plan.enabled and r.state='active' and r.code<>plan.code then next_state:='pending';deadline:=now();
 elsif a='cancel' and r.state='active' then next_state:='ending';
 elsif a='resume' and r.state='ending' and deadline>now() then next_state:='active';
 elsif a='close' and (r.state in ('pending','past_due') or (r.state='ending' and deadline<=now())) then next_state:='closed';
 elsif a='renew' and r.state='active' and deadline<=now() and plan.enabled then next_state:='pending';
 else raise exception 'INVALID_TRANSITION';end if;
 insert into kavelyq_private.test_ledger(business_id,revision,code,cents,state,event,seats,sites,through_date)
 values(b,coalesce(r.revision,0)+1,plan.code,case when next_state='pending' then plan.monthly_cents else r.cents end,next_state,a,
 case when next_state='pending' then plan.seats else r.seats end,case when next_state='pending' then plan.sites else r.sites end,deadline);
 return 'true'::jsonb;
end $$;

-- Minimal references only. Re-evaluate the authoritative record at processing time.
create table kavelyq_private.sim_queue(
 business_id uuid not null references public.businesses on delete cascade,kind text not null check(kind in ('return','reminder','opening','withdrawal')),
 subject uuid not null,due timestamptz not null,attempts int not null default 0,
 next_run timestamptz not null,state text not null default 'queued' check(state in ('queued','retry','simulated','blocked','failed')),
 checked timestamptz,primary key(business_id,kind,subject,due));
create index sim_pending on kavelyq_private.sim_queue(business_id,next_run) where state in ('queued','retry');
create function kavelyq_private.schedule_sim() returns trigger language plpgsql security definer set search_path='' as $$
declare t timestamptz; k text; ref uuid;
begin
 if tg_table_name='customers' then
 k:='return';ref:=new.id;
 if new.deleted_at is null and new.marketing_consent then t:=new.next_due_at;end if;
 elsif tg_table_name='bookings' then
 k:='reminder';ref:=new.id;
 if new.status='confirmed' and new.customer_id is not null and new.starts_at>now() then t:=new.starts_at-interval '24 hours';end if;
 if new.status='cancelled' and new.starts_at>now() then
 insert into kavelyq_private.sim_queue(business_id,kind,subject,due,next_run)
 select w.business_id,'opening',w.id,new.starts_at,now() from public.waitlist_requests w join public.businesses y on y.id=w.business_id
 where w.business_id=new.business_id and w.status='waiting' and w.contact_permission and w.service_id=new.service_id and (w.staff_id is null or w.staff_id=new.staff_id)
 and (new.starts_at at time zone y.timezone)::date between w.date_from and w.date_to on conflict do nothing;
 end if;
 elsif tg_table_name='waitlist_requests' then
 if not new.contact_permission or new.status<>'waiting' then delete from kavelyq_private.sim_queue where business_id=new.business_id and subject=new.id and kind='opening';end if;
 return new;
 else k:='withdrawal';ref:=new.booking;t:=new.received;
 end if;
 delete from kavelyq_private.sim_queue where business_id=new.business_id and kind=k and subject=ref and (t is null or (due<>t and state in ('queued','retry')));
 if t is not null then
 insert into kavelyq_private.sim_queue(business_id,kind,subject,due,next_run) values(new.business_id,k,ref,t,t) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger sim_return after insert or update of next_due_at,deleted_at,marketing_consent on public.customers for each row execute function kavelyq_private.schedule_sim();
create trigger sim_reminder after insert or update of status,starts_at,customer_id on public.bookings for each row execute function kavelyq_private.schedule_sim();
create trigger sim_opening after update of status,contact_permission on public.waitlist_requests for each row execute function kavelyq_private.schedule_sim();
create trigger sim_receipt after insert on kavelyq_private.withdrawals for each row execute function kavelyq_private.schedule_sim();
create function kavelyq_private.purge_sim() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='withdrawals' then delete from kavelyq_private.sim_queue where business_id=old.business_id and subject=old.booking and kind='withdrawal';
 else delete from kavelyq_private.sim_queue where business_id=old.business_id and subject=old.id;end if;
 return old;
end $$;
create trigger sim_purge_receipt after delete on kavelyq_private.withdrawals for each row execute function kavelyq_private.purge_sim();
create trigger sim_purge_book after delete on public.bookings for each row execute function kavelyq_private.purge_sim();
create trigger sim_purge_customer after delete on public.customers for each row execute function kavelyq_private.purge_sim();
create trigger sim_purge_list after delete on public.waitlist_requests for each row execute function kavelyq_private.purge_sim();

create function public.owner_simulation(p_run boolean default false,p_failure boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner(); j kavelyq_private.sim_queue; allowed boolean;
begin
 if p_run then
 delete from kavelyq_private.sim_queue where business_id=b and checked<now()-interval '90 days' and state in ('simulated','blocked','failed');
 for j in select * from kavelyq_private.sim_queue where business_id=b and next_run<=now() and state in ('queued','retry') order by next_run limit 100 for update skip locked
 loop
 allowed:=case j.kind
 when 'return' then exists(select from public.customers c where c.id=j.subject and c.business_id=b and c.deleted_at is null and c.marketing_consent and c.next_due_at=j.due and c.email is not null and not exists(select from public.bookings x where x.business_id=b and x.customer_id=c.id and x.status in ('confirmed','pending') and x.starts_at>=now()))
 when 'opening' then exists(select from public.waitlist_requests w join public.businesses z on z.id=w.business_id where w.id=j.subject and w.business_id=b and w.contact_permission and w.status='waiting' and j.due>now() and (j.due at time zone z.timezone)::date between w.date_from and w.date_to and exists(select from public.bookings x join public.staff s on s.id=x.staff_id join public.services v on v.id=x.service_id where x.business_id=b and x.status='cancelled' and x.starts_at=j.due and x.service_id=w.service_id and (w.staff_id is null or w.staff_id=x.staff_id) and public.get_public_availability(z.public_slug,s.public_slug,v.public_slug,(j.due at time zone z.timezone)::date) ? to_char(j.due at time zone z.timezone,'HH24:MI')))
 when 'reminder' then exists(select from public.bookings x join public.customers c on c.id=x.customer_id and c.business_id=b where x.business_id=b and x.id=j.subject and x.status='confirmed' and x.starts_at>now() and x.starts_at-interval '24 hours'=j.due and c.deleted_at is null and c.email is not null)
 when 'withdrawal' then exists(select from kavelyq_private.withdrawals w where w.business_id=b and w.booking=j.subject and w.received=j.due and w.acknowledged is null)
 else false end;
 update kavelyq_private.sim_queue set attempts=attempts+1,checked=now(),next_run=now()+make_interval(mins=>1<<attempts),
 state=case when not allowed then 'blocked' when not coalesce(p_failure,false) then 'simulated' when attempts>=4 then 'failed' else 'retry' end
 where business_id=b and kind=j.kind and subject=j.subject and due=j.due;
 end loop;
 end if;
 return jsonb_build_object('business',b,'simulation',true,'rows',coalesce((select jsonb_agg(to_jsonb(t)) from
 (select kind,state,count(*) as jobs,min(next_run) filter(where state in ('queued','retry')) as next_run from kavelyq_private.sim_queue where business_id=b group by kind,state order by kind,state)t),'[]'));
end $$;
alter table kavelyq_private.test_plans enable row level security;
revoke all on kavelyq_private.test_plans from public,anon,authenticated;
alter table kavelyq_private.test_ledger enable row level security;
revoke all on kavelyq_private.test_ledger from public,anon,authenticated;
alter table kavelyq_private.sim_queue enable row level security;
revoke all on kavelyq_private.sim_queue from public,anon,authenticated;
revoke all on function kavelyq_private.schedule_sim() from public,anon,authenticated;
revoke all on function kavelyq_private.purge_sim() from public,anon,authenticated;
revoke all on function public.owner_sandbox(jsonb) from public,anon;
grant execute on function public.owner_sandbox(jsonb) to authenticated;
revoke all on function public.owner_simulation(boolean,boolean) from public,anon;
grant execute on function public.owner_simulation(boolean,boolean) to authenticated;
-- Preserve the booked location during public self-service.
do $patch$
declare f text:=pg_get_functiondef('public.get_public_manage_availability(uuid,date)'::regprocedure);
begin
 if position('where wh.staff_id=st.id' in f)=0 then raise exception 'MANAGE_DRIFT';end if;
 execute replace(f,'where wh.staff_id=st.id',$body$where wh.staff_id=st.id
 and kavelyq_private.site_at(b.id,st.id,bk.starts_at) is not distinct from kavelyq_private.site_at(b.id,st.id,gs at time zone b.timezone)
 and not exists(select from kavelyq_private.site_shifts h where h.business_id=b.id and h.staff=st.id and h.begins<(gs at time zone b.timezone)+make_interval(mins=>sv.duration_minutes) and h.finishes>(gs at time zone b.timezone) and (h.begins>(gs at time zone b.timezone) or h.finishes<(gs at time zone b.timezone)+make_interval(mins=>sv.duration_minutes)))$body$);
end $patch$;
notify pgrst,'reload schema';
commit;
