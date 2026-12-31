-- 21. Synthetic EUR only. No payout, tax certification or bank settlement.
begin;
set local lock_timeout='3s';
create unique index sandbox_post_once on kavelyq_private.sandbox_sale(business_id,(document->>'requestKey'))
 where document->>'requestKey' is not null;
create index sandbox_refunds on kavelyq_private.sandbox_sale(business_id,reference) where reference is not null;
create index sandbox_pages on kavelyq_private.sandbox_sale(business_id,created desc,id desc);

-- Keep a fixed original basis. Reverse differences of rounded outstanding pools.
create function kavelyq_private.allocate_test_sale() returns trigger language plpgsql security definer set search_path='' as $$
declare
 basis jsonb; emp uuid; helper uuid; rate int; share int; prior bigint:=0; remaining bigint;
 pool_before bigint; pool_after bigint; assistant_delta bigint; pool_delta bigint;
begin
 if new.reference is null then
  select x.staff_id,coalesce((select c.bps from kavelyq_private.commission c
   where c.staff=x.staff_id and c.from_day<=(x.starts_at at time zone b.timezone)::date order by c.from_day desc limit 1),0),
   s.id,case when s.id is null then 0 else a.bps end into strict emp,rate,helper,share
  from public.bookings x join public.businesses b on b.id=x.business_id
  join public.staff main_staff on main_staff.id=x.staff_id and main_staff.business_id=b.id
  left join kavelyq_private.share_rule a on a.booking=x.id
  left join public.staff s on s.id=a.assistant and s.business_id=b.id and s.id<>x.staff_id
  where x.business_id=new.business_id and x.id=new.booking;
  if new.kind='no_show' then rate:=0;end if;
 else
  select document->'allocation',cents into strict basis,prior from kavelyq_private.sandbox_sale
   where business_id=new.business_id and booking=new.booking and id=new.reference and cents>0;
  if basis is null then
   new.document:=new.document||jsonb_build_object('allocationStatus','legacy_review');
   return new;
  end if;
  emp:=(basis->>'staff')::uuid; helper:=(basis->>'assistant')::uuid;
  rate:=(basis->>'rateBps')::int; share:=(basis->>'shareBps')::int;
  prior:=prior+(select coalesce(sum(cents),0) from kavelyq_private.sandbox_sale
   where business_id=new.business_id and reference=new.reference);
 end if;
 remaining:=prior+new.cents;
 if remaining<0 then raise exception 'REFUND_LIMIT';end if;
 pool_before:=round(prior::numeric*rate/10000);
 pool_after:=round(remaining::numeric*rate/10000);
 pool_delta:=pool_after-pool_before;
 assistant_delta:=round(pool_after::numeric*share/10000)-round(pool_before::numeric*share/10000);
 new.document:=new.document||jsonb_build_object('allocation',jsonb_build_object(
 'staff',emp,'assistant',helper,'rateBps',rate,'shareBps',share,'poolCents',pool_delta,
 'primaryCents',pool_delta-assistant_delta,'assistantCents',assistant_delta,'paidOut',false));
 return new;
end $$;
revoke all on function kavelyq_private.allocate_test_sale() from public,anon,authenticated;
create trigger zz_allocate_test before insert on kavelyq_private.sandbox_sale for each row execute function kavelyq_private.allocate_test_sale();

-- The existing owner/booking checks and advisory lock precede this branch.
do $upgrade$
declare f text:=pg_get_functiondef('public.business_tools(jsonb)'::regprocedure);
begin
 if position('select count(*)+1 into seq' in f)=0 or position('return details;' in f)=0
 or position('if rev is distinct from' in f)=0 or position('rid,details);' in f)=0 then raise exception 'SALE_DRIFT';end if;
 f:=replace(f,'if rev is distinct from',$patch$
 if p->>'requestKey' is not null then
  select * into original from kavelyq_private.sandbox_sale where business_id=b and document->>'requestKey'=((p->>'requestKey')::uuid)::text;
  if found then
   if original.booking is distinct from bk or original.kind is distinct from typ or abs(original.cents) is distinct from units
   or original.revision is distinct from (p->>'revision')::int+1
   or (typ='refund' and original.reference is distinct from rid)
   or (typ<>'refund' and original.tax_bps is distinct from (p->>'bps')::int) then raise exception 'REQUEST_CONFLICT';end if;
   return original.document;
  end if;
 end if;
 if rev is distinct from$patch$);
 f:=replace(f,'select count(*)+1 into seq from kavelyq_private.sandbox_sale where business_id=b;','seq:=rev+1;');
 f:=replace(f,'rid,details);',$patch$rid,details||jsonb_build_object('requestKey',(p->>'requestKey')::uuid,'actor',auth.uid())) returning document into details;$patch$);
 execute f;
end $upgrade$;

create function public.sandbox_page(p_before timestamptz,p_last uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b uuid:=kavelyq_private.single_owner();
begin
 if (p_before is null)<>(p_last is null) then raise exception 'CURSOR';end if;
 return (select jsonb_build_object('business',b,'rows',coalesce(jsonb_agg(to_jsonb(d) order by d.created desc,d.id desc),'[]'))
 from (select id,created,booking,revision,kind,cents,tax_bps,tax_cents,document from kavelyq_private.sandbox_sale
 where business_id=b and (p_before is null or (created,id)<(p_before,p_last)) order by created desc,id desc limit 201)d);
end $$;
revoke all on function public.sandbox_page(timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.sandbox_page(timestamptz,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
