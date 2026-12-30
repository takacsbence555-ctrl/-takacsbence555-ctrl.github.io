// Optional alternative adapter. No schedule registration or account changes.
import gateway from './worker.mjs';
import {due} from './edge.mjs';
import {recurring,dispatch,health,webhook,consumeWake} from './scheduler.mjs';
import {receive} from './functions/brevo.mjs';
function config(e){
 if(e.NELA_EDGE!=='approved'||e.NELA_ENV!=='production'||
 !/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test(e.APP_ORIGIN)||
 !/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(e.OPS_ORIGIN)||
 e.URL!==e.OPS_ORIGIN||e.SITE_ID!==e.OPS_ORIGIN||e.NELA_SITE_ID!==e.OPS_ORIGIN)return null;
 return e;
}
const deny=()=>new Response(null,{status:503,headers:{'cache-control':'no-store'}});
export default {
 async fetch(req,env){
  const u=new URL(req.url),e=config(env);
  if(!e||!req.cf||req.headers.has('cf-worker')||u.origin!==e.OPS_ORIGIN)return deny();
  if(u.pathname==='/api/brevo-events')return receive(req,e);
  if(u.pathname==='/api/resend-webhook')return u.search?deny():webhook(req,e);
  return gateway.fetch(req,e);
 },
 async queue(batch,env){
  const e=config(env);
  if(!e)throw Error('QUEUE_DISABLED');
  return consumeWake(batch,e);
 },
 async scheduled(event,env){
  const e=config(env);
  if(!e||e.NELA_CLOCK!=='edge')return;
  if(event.cron!=='*/5 * * * *'||!Number.isSafeInteger(event.scheduledTime)||
   Math.abs(Date.now()-event.scheduledTime)>300000)throw Error('CLOCK_REFUSED');
  const results=await Promise.allSettled(due(event.scheduledTime).map(name=>
   name==='health'?health(e):name==='dispatch'?dispatch(e):recurring(name,e)));
  if(results.some(r=>r.status==='rejected'))throw Error('TASK_FAILURE');
 }
};
