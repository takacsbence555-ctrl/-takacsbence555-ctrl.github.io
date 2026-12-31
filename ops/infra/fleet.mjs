// CI only, pinned loopback transport with no external fallback.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import edge from './edge-runtime.mjs';
let outage=false;
const part=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const data=part({alg:'HS256',typ:'JWT'})+'.'+part({role:'service_role',exp:Math.floor(Date.now()/1000)+360});
const service=data+'.'+createHmac('sha256','isolated-ci-jwt-secret-never-used-in-production-20261016').update(data).digest('base64url');
const db='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
const env={APP_ORIGIN:'https://qa.pages.dev',SUPABASE_URL:db,SUPABASE_SERVICE_ROLE_KEY:service,NELA_GUEST:'approved',NELA_USAGE:'approved',GUEST_SCOPE_KEY:'x'.repeat(48)};

const ops='https://ops-qa.unit.workers.dev',api=ops+'/api/guest';
Object.assign(env,{OPS_ORIGIN:ops,URL:ops,SITE_ID:ops,NELA_SITE_ID:ops,NELA_ENV:'production',NELA_EDGE:'approved'});
const local=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
 const name=url.split('/').pop();
 assert.ok(/^[a-z0-9_]+$/.test(name)&&url===db+'/rest/v1/rpc/'+name);
 if(outage)throw Error('controlled outage');
 const r=await local('http://127.0.0.1:13001/rpc/'+name,{...options,redirect:'error'});

 return r;
};
function invoke(fn,params,ip='192.0.2.114'){
 const req=new Request(api,{method:'POST',headers:{origin:env.APP_ORIGIN,'cf-connecting-ip':ip,'content-type':'application/json'},body:JSON.stringify({fn,params})});
 req.cf={};
 return edge.fetch(req,env);
}

let ip=0;
function send(name,args){
 ip++;
 return invoke(name,args,'10.20.'+Math.floor(ip/250)+'.'+(ip%250+1));
}
function args(n,i){
 const date=new Date(Date.now()+(3+i%4)*86400000);
 if(date.getUTCDay()===0)date.setUTCDate(date.getUTCDate()+1);
 return {p_business_slug:'qa-fleet-'+n,p_staff_slug:'qa-staff-'+(1+i%3),p_service_slug:'qa-service-'+(1+i%2),p_date:date.toISOString().slice(0,10)};
}
async function race(n){
 const input={...args(n,0),p_time:'10:00:00',p_display_name:'QA fleet '+n,p_email:'test'+n+'@example.invalid'};
 const book=()=>send('create_public_booking_local_v2',input);
 const pair=await Promise.all([book(),book()]);
 assert.deepEqual(pair.map(r=>r.status).sort(),[200,503]);
 // Discard the first success body. After lost acknowledgement, retry the same slot.
 assert.equal((await book()).status,503);
}
const start=performance.now(),latencies=[];
let rows=0,bytes=0;
for(let wave=0;wave<120;wave++){
 const tasks=Array.from({length:10},async(_,i)=>{
  const t=performance.now();
  const r=await send('calendar_window',{...args(1+(wave*10+i)%60,Math.floor(wave/6)+i),p_local:false});
  assert.equal(r.status,200);
  const payload=await r.text();
  latencies.push(performance.now()-t);
  const slots=JSON.parse(payload);
  assert.ok(slots.length>0);
  rows+=slots.length;bytes+=Buffer.byteLength(payload);
 });
 if(wave%2===0)tasks.push(race(wave/2+1));
 await Promise.all(tasks);
 if(wave===59){
  outage=true;
  const fail=await Promise.all(Array.from({length:10},()=>send('calendar_window',{...args(1,0),p_local:false})));
  assert.ok(fail.every(r=>r.status===503));outage=false;
 }
 await delay(Math.max(0,start+1000*(wave+1)-performance.now()));
}
latencies.sort((a,b)=>a-b);
console.log('PASS fleet 60 salons 180 staff 1200 windows 60 same-slot races and lost acknowledgements 10 controlled denials',JSON.stringify({
 rows,bytes,elapsedMs:Math.round(performance.now()-start),p95:Math.round(latencies[1139]),p99:Math.round(latencies[1187])}));
