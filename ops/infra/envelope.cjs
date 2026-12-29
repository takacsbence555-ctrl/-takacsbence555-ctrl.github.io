'use strict';
// Offline sensitivity ranges. Never import credentials or trigger plan changes.
const {estimate}=require('../../audit/salon-costs.cjs');
const {inputs}=require('./economics.cjs');
const assert=require('node:assert/strict');
const tiers=[[300,0],[1000,9],[3000,20],[5000,33],[10000,63],[15000,95],[20000,126]];
function envelope(n,compute,{traffic=.15,seconds=.2,mail=270,reserve=.25,fx=1,requests=1200}={}){
 if(![traffic,seconds,mail,reserve,fx,requests].every(v=>Number.isFinite(v)&&v>=0)||!fx||!Number.isSafeInteger(requests))throw Error('invalid assumptions');
 const base=estimate(n,compute,{traffic:0,mail});
 const credits=98+20*n*traffic+2*Math.ceil((24480+n*(10800+requests))/10000)+n*requests*seconds*10/3600;
 const tier=tiers.find(([limit])=>credits<=limit);
 const total=tier?(base.total-base.hosting+tier[1])*fx*(1+reserve):null;
 if(!Number.isFinite(credits)||total!==null&&!Number.isFinite(total))throw Error('overflow');
 const unit=total===null?null:total/n;
 return {n,credits,cap:tier?.[0]??null,total,unit,decision:unit===null?'quote':unit>=2?'over':unit>=1?'review':'under-one'};
}
module.exports={envelope};
if(require.main===module){
 assert.equal(envelope(10,10).decision,'over');
 assert.equal(envelope(100,15).decision,'under-one');
 assert.equal(envelope(5000,410).decision,'quote');
 assert.throws(()=>envelope(1,1,{fx:0}));
 for(const [n,c] of inputs){
  const normal=envelope(n,c),peak=envelope(n,c,{seconds:1,requests:2400,traffic:1,mail:540});
  assert.ok(peak.credits>normal.credits);
  assert.ok(peak.unit===null||peak.unit>=normal.unit);
  console.log(JSON.stringify({normal,peak}));
 }
}
