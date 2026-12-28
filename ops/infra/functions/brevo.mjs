// Evidence inbox only. No account, consent or queue mutation.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {runtime} from '../deployment.mjs';
export const config={path:'/api/brevo-events'};
const origin='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
const kinds=new Set(['request','deferred','delivered','soft_bounce','hard_bounce','invalid_email','spam','blocked','unsubscribed']);
const response=status=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});
async function parse(req){
 const reader=req.body.getReader(), chunks=[];
 let n=0, timer;
 try{
  const expired=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),3000)});
  for(;;){
   const {done,value}=await Promise.race([reader.read(),expired]);
   if(done)break;
   n+=value.length;
   if(n>16384)throw Error();
   chunks.push(value);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
 }finally{clearTimeout(timer);reader.cancel().catch(()=>{})}
}
export async function receive(req,env,net=fetch){
 const {BREVO_INGRESS_TOKEN:token,BREVO_EVENT_KEY:key,SUPABASE_SERVICE_ROLE_KEY:service}=env;
 if(env.NELA_BREVO!=='approved'||env.URL===env.APP_ORIGIN||env.SUPABASE_URL!==origin||
    ![token,key,service].every(s=>typeof s==='string'&&s.length>=32&&s.length<=512&&/^[!-~]+$/.test(s))||
    new Set([token,key,service]).size!==3)return response(503);
 if(req.method!=='POST'||new URL(req.url).search)return response(400);
 const got=Buffer.from(req.headers.get('authorization')||''),wanted=Buffer.from('Bearer '+token);
 if(got.length!==wanted.length||!timingSafeEqual(got,wanted))return response(401);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')||req.headers.has('content-encoding'))return response(415);
 if(Number(req.headers.get('content-length'))>16384)return response(413);
 let payload;
 try{
  const data=await parse(req),id=data['message-id'],ts=data.ts_event;
  if(!kinds.has(data.event)||typeof id!=='string'||!/^[!-~]{1,512}$/.test(id)||
    !Number.isSafeInteger(ts)||ts<Date.now()/1000-86400||ts>Date.now()/1000+120)return response(422);
  payload={p_ref:createHmac('sha256',key).update(id).digest('hex'),p_kind:data.event,p_stamp:ts};
 }catch{return response(400)}
 try{
  const r=await net(origin+'/rest/v1/rpc/nela_brevo_event',{method:'POST',redirect:'error',credentials:'omit',
   signal:AbortSignal.timeout(6000),headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},
   body:JSON.stringify(payload)});
  if(r.ok&&typeof await r.json()==='boolean')return response(204);
 }catch{}
 return response(503);
}
export default (req,ctx)=>receive(req,runtime(ctx,process.env,req));
