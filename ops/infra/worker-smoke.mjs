import edge from './edge-runtime.mjs';
import {guest} from './gateway.mjs';
const origin='https://qa.pages.dev',ops='https://ops-qa.unit.workers.dev';
const env={NELA_ENV:'production',NELA_EDGE:'approved',NELA_GUEST:'approved',URL:ops,OPS_ORIGIN:ops,
 APP_ORIGIN:origin,NELA_SITE_ID:ops,SITE_ID:ops,GUEST_SCOPE_KEY:'x'.repeat(48),
 SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'y'.repeat(48)};
function check(condition){if(!condition)throw Error('isolate boundary')}
export default {async test(){
 const make=(fn,extra={})=>new Request(ops+'/api/guest',{method:'POST',
  headers:{origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.1',...extra},body:JSON.stringify({fn,params:{}})});
 check((await edge.fetch(make('calendar_window'),{})).status===503);
 check((await edge.fetch(make('calendar_window',{'cf-worker':'untrusted'}),env)).status===503);
 const calls=[];
 const net=async(url,options)=>{
  calls.push(url.split('/').pop());
  check(options.redirect==='error');
  return Response.json(calls.length===1?true:[]);
 };
 check((await guest(make('issue_customer_challenge'),env,'192.0.2.1',net)).status===400);
 check((await guest(make('calendar_window',{origin:ops}),env,'192.0.2.1',net)).status===403);
 const r=await guest(make('calendar_window'),env,'2001:db8::1',net);
 check(r.status===200&&calls.join('/')==='nela_admit/calendar_window'&&await r.text()==='[]');
 console.log('PASS isolated Worker bundle, closed preview, denied issuer, origin and synthetic quota');
}};
