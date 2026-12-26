'use strict';
// A local evidence checklist only. No credentials, writes, or implicit approvals.
const stages={
 backup:['founderRecovery'],
 migrations:['backup','backupRecovery','isolatedMigrations'],
 auth:['migrations','workspace','invitations'],
 notifications:['backup','migrations','sender','consent','outboxReview'],
 validation:['auth','restrictedSignup','externalLogin','tenantChecks'],
 deployment:['validation','hosting','candidateCI','rollbackReady'],
 iphone:['deployment'],
 pilot:['iphone','deployment','validation','candidateCI','hosting','privacy','support','restrictedSignup','backupRecovery','monitoring','externalLogin','salonAcceptance'],
 rollback:[]
};
function evaluate(state={}){
 const {verified={},approved={}}=state;
 return Object.entries(stages).map(([action,deps])=>{
  const missing=deps.filter(k=>verified[k]!==true).map(k=>'verified:'+k);
  if(approved[action]!==true)missing.unshift('approval:'+action);
  return {action,allowed:missing.length===0,missing};
 });
}
module.exports={evaluate};
if(require.main===module){
 const input=process.argv[2]?JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')):{};
 console.log(JSON.stringify(evaluate(input),null,2));
}
