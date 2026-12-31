'use strict';
// Offline manual feed. No contact details or appointment payloads accepted.
const {triage}=require('../server/pilot-adapters.cjs');
function check(input,now=Date.now()){
 const keys=['uptimeOK','tenantAlert','bookingErrors','restoreVerified','oldestPendingMinutes','sampleTime'];
 if(!input||Object.keys(input).some(k=>!keys.includes(k)))throw Error('Use aggregate fields only');
 if(input.tenantAlert===true)return {severity:'P0',issues:['verify-isolation']};
 if(!Number.isFinite(input.sampleTime)||input.sampleTime>now||now-input.sampleTime>900000)return {severity:'P1',issues:['refresh-monitor-data']};
 return triage(input);
}
module.exports={check};
if(require.main===module){
 try{
  const result=check(JSON.parse(require('node:fs').readFileSync(0,'utf8')));
  console.log(JSON.stringify(result));
  process.exitCode={OK:0,P1:1,P0:2}[result.severity];
 }catch{console.error('Invalid aggregate sample');process.exitCode=3;}
}
