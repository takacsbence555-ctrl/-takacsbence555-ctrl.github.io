import handlers from '../../server/notification-runtime.cjs';
import delivery from '../../server/notifications.cjs';
const project='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
const off=()=>new Response(null,{status:204});
const stop=()=>{throw new Error('OPERATION_UNAVAILABLE')};
function valid(env){
 return env.SITE_ID && env.SITE_ID===env.NELA_SITE_ID &&
 env.URL!==env.APP_ORIGIN && (/^https:\/\/[a-z0-9-]+\.netlify\.app$/.test(env.APP_ORIGIN) ||
 (env.NELA_EDGE==='approved'&&env.NELA_ENV==='production'&&env.NELA_CLOCK==='edge'&&env.URL===env.OPS_ORIGIN&&
 /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(env.URL)&&/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test(env.APP_ORIGIN))) &&
 env.SUPABASE_URL===project && env.SUPABASE_SERVICE_ROLE_KEY?.length>=32;
}
function bounded(net,deadline){
 return (url,options={})=>net(url,{...options,redirect:'error',credentials:'omit',
  signal:options.signal?AbortSignal.any([deadline,options.signal]):deadline});
}
async function rpc(env,call,name){
 const key=env.SUPABASE_SERVICE_ROLE_KEY;
 const response=await call(project+'/rest/v1/rpc/'+name,{method:'POST',
  headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},body:'{}'});
 if(!response.ok)stop();
 return response.json();
}
function runtime(env,call){
 return handlers.createNotificationHandlers({env,
  queueFactory:()=>delivery.createSupabaseQueue({origin:project,serviceRoleKey:env.SUPABASE_SERVICE_ROLE_KEY,fetchImpl:call}),
  providerFactory:()=>delivery.createResendProvider({apiKey:env.RESEND_API_KEY,fetchImpl:call})});
}
function pulseId(id){return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)}
async function pulse(call,id,failed){
 if(!pulseId(id))stop();
 const r=await call('https://hc-ping.com/'+id+(failed?'/fail':''),{method:'POST',body:''});
 if(!r.ok)stop();
}
function limit(env){
 if(!valid(env)||env.NOTIFICATIONS_ENABLED!=='true'||env.NOTIFICATIONS_PROVIDER_VERIFIED!=='true'||
 env.NOTIFICATIONS_WEBHOOK_ENABLED!=='true'||!env.RESEND_WEBHOOK_SECRET||!env.RESEND_API_KEY||
 !(env.NOTIFICATION_WORKER_SECRET?.length>=32))stop();
 const batch=env.NELA_DISPATCH_LIMIT??'1';
 if(typeof batch!=='string'||!/^([1-9]|10)$/.test(batch))stop();
 return Number(batch);
}
async function consume(env,net){
 const batch=limit(env),deadline=AbortSignal.timeout(21000);
 const call=bounded(net,deadline);
  for(let i=0;i<Number(batch);i++){
   deadline.throwIfAborted();
   const result=await runtime(env,call).worker(new Request('https://internal.invalid/worker',
   {method:'POST',headers:{authorization:'Bearer '+env.NOTIFICATION_WORKER_SECRET}}));
  if(!result.ok)stop();
  const summary=await result.json();
  if(summary.failed!==0||summary.unacknowledged!==0||summary.skipped!==0||summary.disabled!==false||![0,1].includes(summary.accepted))stop();
   if(!summary.accepted)break;
  }
}
function queued(e){
 if(e.NELA_DELIVERY_MODE===undefined||e.NELA_DELIVERY_MODE==='inline')return false;
 if(e.NELA_DELIVERY_MODE!=='queue'||e.NELA_CLOCK!=='edge'||e.NELA_EDGE!=='approved'||e.NELA_ENV!=='production'||
  !/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test(e.APP_ORIGIN)||typeof e.NELA_WAKE?.sendBatch!=='function'||
  !/^[a-z0-9-]{1,63}$/.test(e.NELA_WAKE_NAME??''))stop();
 return true;
}
// Queue contains only short-lived hints. SQL retains all jobs and controls eligibility.
// Configure consumer batch size ONE, limited concurrency, bounded retries and a DLQ.
export async function consumeWake(batch,e,net=fetch){
 if(e.NELA_SCHEDULE!=='approved'||!pulseId(e.DISPATCH_PULSE)||!queued(e)||batch.queue!==e.NELA_WAKE_NAME||batch.messages?.length!==1)stop();
 const msg=batch.messages[0],value=msg.body;
 if(!Number.isSafeInteger(value)||value>Date.now()+30000)stop();
 if(value<Date.now()-1200000){msg.ack();return}
 try{
  await consume(e,net);
  msg.ack();
 }catch{
  msg.retry({delaySeconds:60});
  await pulse(bounded(net,AbortSignal.timeout(3500)),e.DISPATCH_PULSE,true).catch(()=>{});
 }
}
export async function dispatch(env,net=fetch){
 if(env.NELA_SCHEDULE!=='approved')return off();
 const batch=limit(env),fanout=queued(env);
 const deadline=AbortSignal.timeout(21000);
 const call=bounded(net,deadline);
 const alert=bounded(net,AbortSignal.timeout(25500));
 const id=env.DISPATCH_PULSE;
 if(!pulseId(id))stop();
 try{
  const slot=await rpc(env,call,'nela_dispatch_slot');
  if(slot===false)return off();
  if(slot!==true)stop();
  if(fanout){
   const ready=await rpc(env,call,'nela_dispatch_depth');
   if(!Number.isSafeInteger(ready)||ready<0||ready>1001)stop();
   const n=Math.min(100,Math.ceil(ready/batch));
   const stamp=Date.now();
   if(n)await env.NELA_WAKE.sendBatch(Array.from({length:n},(_,i)=>({body:stamp,delaySeconds:Math.floor(i*600/n)})));
   if(ready>100*batch)stop();
  }else await consume(env,call);
  await pulse(alert,id,false);
  return off();
 }catch{await pulse(alert,id,true).catch(()=>{});stop()}
}
export async function health(env,net=fetch){
 if(env.NELA_HEALTH!=='approved')return off();
 const call=bounded(net,AbortSignal.timeout(12000));
 const alert=bounded(net,AbortSignal.timeout(19000));
 let severity='P1';
 try{
  if(!valid(env))stop();
  const report=await rpc(env,call,'nela_dashboard');
  const data=report?.health;
  if(data?.isolation===false||report?.gateway_locked!==true)severity='P0';
  if(data?.isolation!==true||report?.gateway_locked!==true)stop();
  if(env.NELA_PRUNE==='approved'){
   const removed=await rpc(env,call,'nela_prune');
   if(!Number.isSafeInteger(removed)||removed<0||removed>=5000)stop();
  }
  if(env.NELA_USAGE_PRUNE==='approved'){
   const count=await rpc(env,call,'nela_usage_prune');
   if(!Number.isSafeInteger(count)||count<0||count>=5000)stop();
  }
  if(report?.brevo_overdue!==false||!Array.isArray(report?.lanes)||report.lanes.length!==4||report.lanes.some(x=>x.failures!==0)||report.dead_email!==0)stop();
  if(data?.isolation!==true||data.stale!==false||data.unacknowledged!==false)stop();
  const now=Date.now(), snapshot=Date.parse(report.snapshot);
  if(!Number.isFinite(snapshot)||Math.abs(snapshot-now)>120000||report.documents_action!==0||
   !Number.isSafeInteger(report.documents_ready)||report.documents_ready<0)stop();
  for(const [task,minutes] of Object.entries({offers:15,campaigns:45,retention:150,renewals:150})){
   const rows=report.lanes.filter(x=>x.task===task);
   if(rows.length!==1)stop();
   if(env['NELA_'+task.toUpperCase()]!=='approved')continue;
   const last=Date.parse(rows[0].succeeded);
   if(!Number.isFinite(last)||last>snapshot||snapshot-last>minutes*60000)stop();
  }
  const r=await call(env.APP_ORIGIN+'/',{cache:'no-store'});
  if(r.status!==200||!r.headers.get('cache-control')?.includes('no-store')||
   !r.headers.get('content-security-policy')?.includes("frame-ancestors 'none'")||
   !r.headers.get('x-robots-tag')?.includes('noindex')||r.headers.get('referrer-policy')!=='no-referrer'||
   !(await r.text()).includes('data-invite-only'))stop();
  await pulse(alert,env.HEALTH_PULSE,false);
  return off();
 }catch{await pulse(alert,env.HEALTH_PULSE,true).catch(()=>{});throw Error(severity)}
}
export async function webhook(request,env,net=fetch){
 if(!valid(env)||env.NOTIFICATIONS_WEBHOOK_ENABLED!=='true')return new Response(null,{status:503});
 return runtime(env,bounded(net,AbortSignal.timeout(15000))).webhook(request);
}
export async function recurring(task,env,net=fetch){
 if(!['offers','campaigns','retention','renewals'].includes(task))stop();
 const key=task.toUpperCase();
 if(env['NELA_'+key]!=='approved')return off();
 const id=env[key+'_PULSE'];
 if(!valid(env)||!pulseId(id))stop();
 const alert=bounded(net,AbortSignal.timeout(24000));
 try{
  const result=await rpc(env,bounded(net,AbortSignal.timeout(18000)),'nela_'+task);
  if(result===false)return off();
  if(result!==true)stop();
  await pulse(alert,id,false);
  return off();
 }catch{await pulse(alert,id,true).catch(()=>{});stop()}
}
