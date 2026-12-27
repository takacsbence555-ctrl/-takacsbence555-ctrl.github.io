import {guarded} from '../fixture.mjs';
import {runtime} from '../deployment.mjs';
import {handle} from '../../../server/owner-priority.mjs';
export const config={path:'/api/owner-priority'};
export default async function endpoint(req,context){
 const env=runtime(context,process.env,req);
 if(env.URL!==env.APP_ORIGIN||env.SUPABASE_SERVICE_ROLE_KEY||env.OWNER_PRIORITY!=='approved'||env.URL!==new URL(req.url).origin||
  env.NELA_SUPABASE_URL!==env.SUPABASE_URL||env.SUPABASE_URL!=='https://lpnewhfsbpwyjgdpoxqj.supabase.co'||
  !env.NELA_PUBLISHABLE_KEY?.startsWith('sb_publishable_'))return new Response(null,{status:503});
 // Hosted advisory stays deterministic. No loopback or remote processing of tenant metrics.
 return handle(req,{NELA_SUPABASE_URL:env.NELA_SUPABASE_URL,NELA_PUBLISHABLE_KEY:env.NELA_PUBLISHABLE_KEY,
  NELA_MODEL:env.NELA_MODEL==='fixture'?'fixture':'rules',CF_FREE_FIXTURE:env.CF_FREE_FIXTURE,CF_ACCOUNT:env.CF_ACCOUNT,CF_AI_TOKEN:env.CF_AI_TOKEN},guarded(env,req));
}
