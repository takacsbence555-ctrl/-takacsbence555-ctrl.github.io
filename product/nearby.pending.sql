-- 19. Explicitly shared coordinates only. No location history.
begin;
set local lock_timeout='3s';
create index listing_pin on kavelyq_private.listing using gist
 (point(longitude::float8,latitude::float8)) where enabled and latitude is not null and longitude is not null;

create function public.find_nearby(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 y float8; x float8; radius float8; dy float8; dx float8; skip int;
begin
 if to_regclass('kavelyq_private.pilot_terms') is null or p is null or length(p::text)>2048 then return '[]';end if;
 if not coalesce(jsonb_typeof(p->'lat')='number' and jsonb_typeof(p->'lon')='number' and jsonb_typeof(p->'km')='number'
 and (p->>'lat')::numeric between -90 and 90 and (p->>'lon')::numeric between -180 and 180
 and (p->>'km')::numeric between 0.1 and 500 and coalesce(p->>'page','0') ~ '^[0-9]{1,5}$'
 and coalesce(p->>'stars','0') ~ '^[0-5]$',false) then return '[]';end if;
 y:=(p->>'lat')::float8; x:=(p->>'lon')::float8; radius:=(p->>'km')::float8;
 skip:=coalesce((p->>'page')::int,0)*10;
 dy:=degrees(radius/6371.0)+0.000001;
 dx:=case when abs(y)+dy>=90 then 180 else degrees(asin(least(1.0,sin(radians(dy))/cos(radians(y)))))+0.000001 end;
 return (with candidates as materialized (
  select business_id,12742*asin(sqrt(least(1.0,
   sin(radians(latitude::float8-y)/2)^2+cos(radians(y))*cos(radians(latitude::float8))*sin(radians(longitude::float8-x)/2)^2))) as km
  from kavelyq_private.listing where enabled and latitude is not null and longitude is not null and (
   point(longitude::float8,latitude::float8) <@ box(point(x-dx,y-dy),point(x+dx,y+dy))
   or point(longitude::float8,latitude::float8) <@ box(point(x-360-dx,y-dy),point(x-360+dx,y+dy))
   or point(longitude::float8,latitude::float8) <@ box(point(x+360-dx,y-dy),point(x+360+dx,y+dy)))
 ) select coalesce(jsonb_agg(to_jsonb(d)),'[]') from (
 select c.km,b.name,b.public_slug,l.city,l.bio,l.latitude,l.longitude,b.timezone,b.currency,b.business_type,
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select f.id,f.stars,f.note,f.reply from kavelyq_private.feedback f where f.business_id=b.id and f.state='published' order by f.id limit 20)t)reviews,
 (select coalesce(jsonb_agg(jsonb_build_object('name',s.name,'slug',s.public_slug,'minutes',s.duration_minutes,'cents',s.price_cents) order by s.name),'[]') from public.services s where s.active and s.business_id=b.id)services
 from candidates c join kavelyq_private.listing l using(business_id) join public.businesses b on b.id=l.business_id
 join kavelyq_private.pilot_terms a on a.business_id=b.id and a.intake='reservation' and a.valid_until>now()
 where c.km<=radius and l.enabled and kavelyq_private.business_accepts_live_operations(b.id)
 and (coalesce(btrim(p->>'city'),'')='' or lower(l.city)=lower(btrim(p->>'city')))
 and (coalesce(btrim(p->>'term'),'')='' or position(lower(btrim(p->>'term')) in lower(b.name||' '||b.business_type))>0 or exists(select from public.services s where s.active and s.business_id=b.id and position(lower(btrim(p->>'term')) in lower(s.name))>0))
 and coalesce((select avg(stars) from kavelyq_private.feedback where business_id=b.id and state='published'),0)>=coalesce((p->>'stars')::int,0)

 order by c.km,b.name,b.id limit 11 offset skip)d);
exception when invalid_text_representation or numeric_value_out_of_range then return '[]';
end $$;
revoke all on function public.find_nearby(jsonb) from public;
grant execute on function public.find_nearby(jsonb) to anon,authenticated;
commit;
