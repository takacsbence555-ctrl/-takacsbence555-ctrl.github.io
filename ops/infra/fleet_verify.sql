begin;
do $verify$
declare x public.bookings; e bigint; proof uuid:=gen_random_uuid(); job uuid; item jsonb; l uuid; until_at timestamptz:=now()+interval '1 hour';
begin
 assert (select count(*)=60 and count(distinct x0.business_id)=60 from public.bookings x0 join public.businesses b on b.id=x0.business_id where b.public_slug like 'qa-fleet-%');
 assert (select count(*)=60 from kavelyq_private.booking_event ev join public.businesses b on b.id=ev.business_id where b.public_slug like 'qa-fleet-%' and ev.kind='confirmed');
 select x0.* into strict x from public.bookings x0 join public.businesses b on b.id=x0.business_id where b.public_slug='qa-fleet-1';
 select id into strict e from kavelyq_private.booking_event where booking=x.id;
 assert public.nela_prepare_event(x.business_id,e,'confirmation','test',until_at) is null;
 insert into kavelyq_private.event_route values(x.business_id,until_at);
 assert public.nela_prepare_event(x.business_id,e,'confirmation','test',until_at) is null;
 insert into kavelyq_private.proven_contact values(x.business_id,x.customer_id,gen_random_uuid(),proof,until_at);
 job:=public.nela_prepare_event(x.business_id,e,'confirmation','test',until_at);
 assert job is not null and job=public.nela_prepare_event(x.business_id,e,'confirmation','test',until_at);
 item:=public.nela_claim();
 assert (item->>'id')::uuid=job;
 l:=(item->>'lease')::uuid;
 assert public.nela_recipient(x.business_id,job,l)=x.customer_id;
 assert public.nela_recipient(gen_random_uuid(),job,l) is null;
 assert public.nela_hold(x.business_id,(select ref from kavelyq_private.delivery_job where id=job),'bounce');
 assert public.nela_recipient(x.business_id,job,l) is null;
 update public.customers set email='new-test@example.invalid' where id=x.customer_id;
 assert not exists(select from kavelyq_private.proven_contact where customer_id=x.customer_id);
 assert public.nela_finish(job,l,'unknown',null);
 assert (select status='review' from kavelyq_private.delivery_job where id=job);
end $verify$;
rollback;
