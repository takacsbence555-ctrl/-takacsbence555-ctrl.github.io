'use strict';
// Forward planning only. Paid rates are hypothetical. Nothing here provisions services.
const {estimate}=require('../../audit/salon-costs.cjs');
const {inputs}=require('./economics.cjs');
const {envelope}=require('./envelope.cjs');
const assert=require('node:assert/strict');
const prices=[9,12,15,19,25,29];
const excess=(v,m)=>Math.max(0,v-m);
function plan(n,p,stress=false,{target=5000,fx=1,reserve=.25}={}){
 const compute=inputs.find(([size])=>size===n)?.[1];
 if(!compute||typeof stress!=='boolean'||![p,target,fx,reserve].every(x=>Number.isFinite(x)&&x>=0)||!fx||!p)throw Error('invalid scenario');
 const mail=stress?540:270, rate=stress?0.001:.0005;
 const mau=stress?150:75, neurons=stress?3000:1500;
 // 96 producer ticks per day, 10 attempts per timestamp hint, 30 days.
 const perDay=(stress?16:8)*n;
 const hintsPerTick=Math.ceil(perDay/96/10);
 const hints=96*30*hintsPerTick;
 const queue=excess(hints*3,1e6)*.40/1e6;
 const dynamic=24480+hints+n*((stress?2400:1200)+(stress?600:300)+mail);
 const ms=(dynamic-hints)*(stress?15:5)+hints*(stress?150:50);
 const worker=5+excess(dynamic,1e7)*.30/1e6+excess(ms,3e7)*.02/1e6;
 // One paid Workers minimum, uniform daily AI use. Avoid double charging AI base.
 const ai=excess(neurons*n/30,10000)*30*.011/1000;
 const base=estimate(n,compute,{traffic:0,neurons:0,mail:0});
 const db=base.database+excess(mau*n,100000)*.00325;
 const components={db,files:base.files,backup:base.backup,monitor:base.monitoring,mail:n*mail*rate,worker,queue,ai};
 const infra=Object.values(components).reduce((a,b)=>a+b,0)*fx*(1+reserve);
 const host=envelope(n,compute,{requests:stress?2400:1200,seconds:stress?1:.2,traffic:stress?1:.15,mail,fx,reserve});
 const minutes=stress?12:6,labour=25,churn=stress?0.05:.03,cac=stress?40:20;
 const supportHours=n*minutes/60,support=supportHours*labour,replacement=n*churn*cac;
 const revenue=p*n,fees=n*(p*.015+.25),loss=revenue*(stress?0.04:.02),fixed=200;
 const operating=revenue-fees-loss-support-replacement-infra-fixed;
 const minPrice=Math.ceil((target+infra+fixed+support+replacement+.25*n)*100/(n*(1-.015-(stress?0.04:.02))))/100;
 if(![minPrice,infra,operating].every(Number.isFinite))throw Error('overflow');
 return {n,p,stress,components,dynamic,ms,hints,hintsPerTick,withinHintLimit:hintsPerTick<=100,infra,unit:infra/n,netlifyCredits:host.credits,netlifyTier:host.cap,
  revenue,fees,loss,supportHours,support,replacement,fixed,operating,minPrice,targetReached:operating>=target};
}
module.exports={plan,prices};
if(require.main===module){
 const rows=inputs.flatMap(([n])=>prices.flatMap(p=>[plan(n,p),plan(n,p,true)]));
 assert.equal(rows.length,72);
 for(const x of rows){
  assert.ok(Math.abs(x.revenue-x.fees-x.loss-x.support-x.replacement-x.infra-x.fixed-x.operating)<1e-6);
  assert.ok(plan(x.n,x.minPrice,x.stress).targetReached);
  assert.ok(!plan(x.n,x.minPrice-.01,x.stress).targetReached);
  assert.ok(plan(x.n,x.p,true).infra>=plan(x.n,x.p).infra);
 }
 assert.throws(()=>plan(0,10));assert.throws(()=>plan(10,Infinity));
 assert.throws(()=>plan(100,9,false,{fx:0}));
 console.log(JSON.stringify(rows));
}
