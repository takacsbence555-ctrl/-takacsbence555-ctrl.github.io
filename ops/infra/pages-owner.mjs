// Pages Function source. Copy only into an isolated app package.
import {handle} from '../../server/owner-priority.mjs';
export async function onRequest({request,env}){
 const u=new URL(request.url);
 if(env.NELA_ENV!=='production'||env.OWNER_PRIORITY!=='approved'||u.origin!==env.APP_ORIGIN||
  !/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test(u.origin)||u.pathname!=='/api/owner-priority'||u.search||
  env.SUPABASE_SERVICE_ROLE_KEY||env.RESEND_API_KEY||env.CF_AI_TOKEN||
  env.NELA_SUPABASE_URL!=='https://lpnewhfsbpwyjgdpoxqj.supabase.co'||!env.NELA_PUBLISHABLE_KEY?.startsWith('sb_publishable_'))
  return new Response(null,{status:503,headers:{'cache-control':'no-store'}});
 return handle(request,{NELA_SUPABASE_URL:env.NELA_SUPABASE_URL,NELA_PUBLISHABLE_KEY:env.NELA_PUBLISHABLE_KEY,NELA_MODEL:'rules'});
}
