-- After Chromium. Synthetic credentials never leave this rollback-only transaction.
begin;
do $$
declare x public.bookings; pass uuid:=gen_random_uuid(); hist uuid; opts jsonb;
begin
 select z.* into strict x from public.bookings z join public.customers c on c.id=z.customer_id
 where c.display_name='QA Browser desktop' and z.status='cancelled' order by z.starts_at desc limit 1;
 opts:=jsonb_build_object('op','open','token',x.manage_token);
 begin
  perform public.customer_access(opts);
  raise exception 'booking token alone accepted';
 exception when raise_exception then if sqlerrm<>'DENIED' then raise;end if;end;
 insert into kavelyq_private.portal_pass(customer,business_id,code)
 values(x.customer_id,x.business_id,sha256(uuid_send(pass)))
 on conflict(customer) do update set code=excluded.code,expires=excluded.expires;
 opts:=opts||jsonb_build_object('code',pass);
 hist:=(public.customer_access(opts)#>>'{}')::uuid;
 assert hist is not null;
 begin
  perform public.customer_access(opts);
  raise exception 'code replay';
 exception when raise_exception then if sqlerrm<>'DENIED' then raise;end if;end;
 opts:=jsonb_build_object('op','history','key',hist);
 assert public.customer_access(opts) is not null;
 assert public.customer_access(jsonb_build_object('op','logout','key',hist))='true'::jsonb;
 begin
  perform public.customer_access(opts);
  raise exception 'logout replay';
 exception when raise_exception then if sqlerrm<>'DENIED' then raise;end if;end;
end $$;
rollback;
