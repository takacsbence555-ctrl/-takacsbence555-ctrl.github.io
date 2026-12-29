import {rules} from './guest_policy.mjs';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {dashboard} from './reports.mjs';
const db='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
function valid(e){return e.SUPABASE_URL===db&&e.SUPABASE_SERVICE_ROLE_KEY?.length>=32&&/^https:\/\/[a-z0-9-]+\.(netlify\.app|pages\.dev)$/.test(e.APP_ORIGIN)}
async function rpc(e,name,args,net){
 const secret=e.SUPABASE_SERVICE_ROLE_KEY;
 const response=await net(db+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:secret,authorization:'Bearer '+secret,'content-type':'application/json'},
 body:JSON.stringify(args),signal:AbortSignal.timeout(8000),redirect:'error',credentials:'omit'});
 if(!response.ok)throw Error('refused');
 return response.json();
}
async function bounded(req){
 const reader=req.body.getReader(),chunks=[];let n=0;
 const stop=AbortSignal.timeout(3000);
 const cancel=()=>reader.cancel().catch(()=>{});
 stop.addEventListener('abort',cancel,{once:true});
 try{
  for(;;){const {done,value}=await reader.read();stop.throwIfAborted();if(done)break;
   n+=value.length;if(n>32768)throw Error();chunks.push(value)}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
 }finally{stop.removeEventListener('abort',cancel);cancel()}
}
export async function guest(req,e,ip,net=fetch){
 const headers={'cache-control':'private, no-store',vary:'Origin','content-type':'application/json','x-content-type-options':'nosniff'};
 const reply=(status,data)=>new Response(data===undefined?null:JSON.stringify(data),{status,headers});
 if(!valid(e)||e.NELA_GUEST!=='approved'||!(e.GUEST_SCOPE_KEY?.length>=32)||e.GUEST_SCOPE_KEY===e.SUPABASE_SERVICE_ROLE_KEY)return reply(503);
 if(req.headers.get('origin')!==e.APP_ORIGIN||new URL(req.url).search)return reply(403);
 headers['access-control-allow-origin']=e.APP_ORIGIN;
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'access-control-allow-methods':'POST','access-control-allow-headers':'Content-Type'}});
 if(req.method!=='POST'||!ip||!/^[a-f0-9.:]{2,45}$/i.test(ip)||req.headers.get('content-type')!=='application/json')return reply(400);
 let payload;try{payload=await bounded(req)}catch{return reply(400)}
 const rule=rules.get(payload?.fn);
 if(!rule||!payload.params||typeof payload.params!=='object'||Array.isArray(payload.params))return reply(400);
 try{
  const p_scope=createHmac('sha256',e.GUEST_SCOPE_KEY).update(ip).digest('hex');
  const ok=await rpc(e,'nela_admit',{p_scope,p_lane:payload.fn==='calendar_window'?'calendar':rule.group},net);
  if(ok!==true)return reply(ok===false?429:503);
  return reply(200,await rpc(e,payload.fn,payload.params,net));
 }catch{return reply(503)}
}
export async function status(req,e,net=fetch){
 const headers={'cache-control':'no-store','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"};
 const fail=status=>new Response(null,{status,headers});
 if(!valid(e)||e.NELA_DASHBOARD!=='approved'||!(e.OPERATOR_TOKEN?.length>=40)||e.OPERATOR_TOKEN===e.GUEST_SCOPE_KEY||e.OPERATOR_TOKEN===e.SUPABASE_SERVICE_ROLE_KEY)return fail(503);
 const actual=Buffer.from(req.headers.get('authorization')||''),expected=Buffer.from('Bearer '+e.OPERATOR_TOKEN);
 if(req.method!=='GET'||new URL(req.url).search||actual.length!==expected.length||!timingSafeEqual(actual,expected))return fail(401);
 try{const data=await rpc(e,'nela_dashboard',{},net);if(!Number.isSafeInteger(data?.documents_action))return fail(503);return new Response(dashboard(data),{headers:{...headers,'content-type':'text/html; charset=utf-8'}})}catch{return fail(503)}
}
