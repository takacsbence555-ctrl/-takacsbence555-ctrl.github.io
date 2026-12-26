'use strict';
// Local watchdog. Reads non-personal aggregates only. Alert output goes to the supervisor.
const {check}=require('./pilot-monitor.cjs');
const {publicURL}=require('./netlify-stage.cjs');
async function watch(origin,sample,request,now=Date.now()){
 if(sample?.tenantAlert===true)return {severity:'P0',issues:['verify-isolation']};
 if(!sample||Object.hasOwn(sample,'uptimeOK')||typeof sample.tenantAlert!=='boolean'||typeof sample.restoreVerified!=='boolean'||
 ![sample.bookingErrors,sample.oldestPendingMinutes].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Missing metrics');
 const url=publicURL(origin);
 if(new URL(url).pathname!=='/'||!new URL(url).hostname.endsWith('.netlify.app'))throw Error('Invalid origin');
 let uptimeOK=false;
 try{
  const res=await request(url,{signal:AbortSignal.timeout(8000),redirect:'error',credentials:'omit',cache:'no-store'});
  const header=k=>res.headers.get(k)||'';
  uptimeOK=res.status===200&&header('cache-control').includes('no-store')&&header('referrer-policy')==='no-referrer'&&
   header('content-security-policy').includes("frame-ancestors 'none'")&&header('x-robots-tag').includes('noindex')&&
   (await res.text()).includes('data-invite-only');
 }catch{}
 return check({...sample,uptimeOK},now);
}
module.exports={watch};
if(require.main===module)(async()=>{
 try{
  const result=await watch(process.env.PILOT_ORIGIN,JSON.parse(require('node:fs').readFileSync(0,'utf8')),fetch);
  console.log(JSON.stringify(result));
  process.exitCode={OK:0,P1:1,P0:2}[result.severity];
 }catch{console.error('P1 invalid monitor input or configuration');process.exitCode=3;}
})();
