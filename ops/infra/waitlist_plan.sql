-- Disposable CI only. No live table modifications. Compare natural plans on an empty structural copy.
begin;
create temp table probe (like public.waitlist_requests including defaults);
insert into probe(business_id,service_id,staff_id,display_name,date_from,date_to)
select gen_random_uuid(),md5((n%2000)::text)::uuid,md5((n%5000)::text)::uuid,'QA',current_date,current_date
from generate_series(1,50000) n;
analyze probe;
do $$
declare k text; plan json;
begin
 foreach k in array array['service_id','staff_id'] loop
  execute format('explain (format json,analyze,buffers) select id from probe where %I=$1',k)
   into plan using md5('1')::uuid;
  if plan::text not like '%Seq Scan%' then raise exception 'baseline plan'; end if;
  execute format('create index %I on probe(%I)', 'probe_'||k,k);
  execute format('explain (format json,analyze,buffers) select id from probe where %I=$1',k)
   into plan using md5('1')::uuid;
  if position(('probe_'||k) in plan::text)=0 then raise exception 'missing index path'; end if;
 end loop;
end $$;
rollback;
