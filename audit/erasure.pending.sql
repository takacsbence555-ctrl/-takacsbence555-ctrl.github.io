-- Remove residual free text and reset both consent columns on an authorised erasure.
-- Do not run while a legal hold is active. Refuse an unexpected function body.
begin;
set local lock_timeout='3s';
do $patch$
declare
 f regprocedure:='public.owner_delete_customer_data(uuid)'::regprocedure;
 body text:=pg_get_functiondef(f);
begin
 if position('set customer_id=null,manage_token=gen_random_uuid()' in body)=0
 or position('marketing_consent=false,deleted_at=now()' in body)=0
 or position('kavelyq_private.can_manage_business(bid)' in body)=0
 then raise exception 'INCOMPATIBLE_ERASURE_BASE';end if;
 body:=replace(body,'set customer_id=null,manage_token=gen_random_uuid()',
   'set customer_id=null,notes=null,manage_token=gen_random_uuid()');
 body:=replace(body,'marketing_consent=false,deleted_at=now()',
   'marketing_consent=false,consent_marketing=false,consent_updated_at=now(),deleted_at=now()');
 execute body;
end
$patch$;
commit;
