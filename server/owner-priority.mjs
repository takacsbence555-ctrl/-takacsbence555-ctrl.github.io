import {analyse,allowed,localAnalysis} from './analysis.mjs';
import runtime from './product-runtime.cjs';
import adapters from './pilot-adapters.cjs';

const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export function cloudFixture(env,request){
 // Deliberately never accept a snapshot, identity, token or prompt from the salon.
 return async ({signal})=>{
  if(env.CF_FREE_FIXTURE!=='yes'||!/^([a-f0-9]{32})$/.test(env.CF_ACCOUNT||'')||!env.CF_AI_TOKEN)throw Error('disabled');
  const r=await request('https://api.cloudflare.com/client/v4/accounts/'+env.CF_ACCOUNT+'/ai/v1/responses',{
   method:'POST',redirect:'error',signal,headers:{Authorization:'Bearer '+env.CF_AI_TOKEN,'Content-Type':'application/json'},
   body:JSON.stringify({model:'@cf/openai/gpt-oss-20b',input:'Synthetic example: 3 upcoming visits, 2 missing prices. Reply only with JSON {"priority":"verify_prices"}',max_output_tokens:256,store:false})
  });
  if(!r.ok)throw Error('model unavailable');
  const data=await r.json();
  const answer=data.output?.find(m=>m.type==='message')?.content?.find(c=>c.type==='output_text')?.text;
  if(typeof answer!=='string'||answer.length>128)throw Error('invalid');
  return JSON.parse(answer);
 };
}
export async function handle(req,env=process.env,request=fetch){
 if(req.method!=='POST')return reply(405,{error:'post'});
 const token=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9_.-]{10,4096}$/.test(token))return reply(401,{error:'authentication'});
 if(req.body||req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin)return reply(403,{error:'request'});
 const topic=req.headers.get('x-nela-topic');
 if(topic!==null&&!allowed(topic))return reply(400,{error:'topic'});
 const base=env.NELA_SUPABASE_URL;
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(base||'')||!env.NELA_PUBLISHABLE_KEY)return reply(503,{error:'configuration'});
 const headers={Authorization:token,apikey:env.NELA_PUBLISHABLE_KEY,'Content-Type':'application/json'};
 try{
  const auth=await request(base+'/auth/v1/user',{redirect:'error',headers,signal:AbortSignal.timeout(3500)});
  if(!auth.ok||!(await auth.json()).id)return reply(401,{error:'authentication'});
  const r=await request(base+'/rest/v1/rpc/owner_priority',{method:'POST',redirect:'error',headers,body:'{}',signal:AbortSignal.timeout(4500)});
  if(!r.ok)return reply(r.status===403||r.status===401?403:503,{error:'unavailable'});
  const {provider,facts}=await r.json();
  if(topic){
   const history=await request(base+'/rest/v1/rpc/business_tools',{method:'POST',redirect:'error',headers,body:'{"p":{ "op":"history" }}',signal:AbortSignal.timeout(3000)});
   if(!history.ok)return reply(403,{error:'access'});
   return reply(200,await analyse(topic,await history.json(),provider==='local'&&env.NELA_MODEL==='local'?localAnalysis(request):null));
  }
  if(provider==='fixture'&&env.NELA_MODEL==='fixture'){
   const demo=await adapters.advise({upcoming:3,missingPrices:2},{enabled:true,provider:{generate:cloudFixture(env,request)}});
   return reply(200,{...await adapters.advise(facts),fixture:demo.source==='model'});
  }
  const enabled=provider==='local'&&env.NELA_MODEL==='local';
  return reply(200,await adapters.advise(facts,{enabled,provider:{generate:runtime.localModel(request)}}));
 }catch{return reply(503,{error:'unavailable'});}
}
export default async function endpoint(req){return handle(req);}
