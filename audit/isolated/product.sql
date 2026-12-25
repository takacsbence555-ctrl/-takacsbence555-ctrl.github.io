begin;
do $test$
declare b uuid;u uuid;st uuid;sv uuid;cust uuid;bk uuid;tok uuid;item uuid;site uuid;v uuid;foreign_item uuid; payload jsonb;
begin
 select m.business_id,m.user_id,s.id,d.id into strict b,u,st,sv from public.business_members m join public.staff s on s.business_id=m.business_id join public.services d on d.business_id=m.business_id where m.role='owner' and s.active and d.active and not exists(select from kavelyq_private.demo_businesses where business_id=m.business_id) limit 1;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 assert not has_function_privilege('anon','public.owner_operations(jsonb)','execute');
 assert not has_table_privilege('authenticated','kavelyq_private.pilot_terms','update');
 insert into kavelyq_private.pilot_grants values(u,61,now()+interval '1 day');
 assert kavelyq_private.pilot_duration()=interval '61 days';
 insert into public.customers(business_id,display_name) values(b,'Synthetic') returning id into cust;
 begin
 insert into public.bookings(business_id,staff_id,service_id,customer_id,starts_at,ends_at,source,status) values(b,st,sv,cust,now(),now()+interval '30 min','guest','completed');
 raise exception 'open gate';
 exception when insufficient_privilege then assert sqlerrm='PUBLIC_INTAKE_CLOSED';end;
 insert into kavelyq_private.pilot_terms(business_id,intake,withdrawal,valid_until) values(b,'reservation',true,now()+interval '2 days');
 insert into public.bookings(business_id,staff_id,service_id,customer_id,starts_at,ends_at,source,status) values(b,st,sv,cust,now(),now()+interval '30 min','guest','completed') returning id,manage_token into bk,tok;
 assert public.booking_rights(tok,'Synthetic','qa@example.invalid',true)->>'received' is not null;
 perform public.booking_rights(tok,'Synthetic','qa@example.invalid',true);
 assert (select count(*) from kavelyq_private.withdrawals where booking=bk)=1;
 execute 'set local role authenticated';
 site:=(public.owner_workspace('{"op":"save","kind":"locations","label":"Synthetic test branch","amount":0,"target":0}')#>>'{}')::uuid;
 item:=(public.owner_workspace('{"op":"save","kind":"inventory","label":"Synthetic material","amount":4,"target":10}')#>>'{}')::uuid;
 perform public.owner_operations('{"op":"supplier","name":"Synthetic supplier"}');
 select (e->>'id')::uuid into strict v from jsonb_array_elements(public.owner_operations('{}')->'vendors') e where e->>'name'='Synthetic supplier';
 perform public.owner_operations(jsonb_build_object('op','receive','id',item,'vendor',v,'version',1,'quantity',6));
 perform public.owner_operations(jsonb_build_object('op','consume','id',item,'booking',bk,'version',2,'quantity',3));
 begin
 perform public.owner_operations(jsonb_build_object('op','consume','id',item,'booking',bk,'version',3,'quantity',3));
 raise exception 'duplicate consumption';exception when unique_violation then null;end;
 payload:=jsonb_build_object('op','shift','id',site,'staff',st,'start','2037-01-05T10:00','end','2037-01-05T16:00');
 perform public.owner_operations(payload);
 begin perform public.owner_operations(payload);raise exception 'double assignment';exception when exclusion_violation then null;end;
 execute 'reset role';
 assert (select amount from kavelyq_private.plans where id=item)=7;
 assert (select sum(delta) from kavelyq_private.stock_log l where l.item=(select id from kavelyq_private.plans where business_id=b and label='Synthetic material'))=7;
 select id into foreign_item from public.staff where business_id<>b limit 1;
 assert foreign_item is not null;
 begin perform public.owner_operations(payload||jsonb_build_object('staff',foreign_item));raise exception 'foreign employee';exception when raise_exception then assert sqlerrm='INVALID_ASSIGNMENT';end;
 update public.bookings set customer_id=null where id=bk;
 assert not exists(select from kavelyq_private.withdrawals where booking=bk);
end $test$;
rollback;
