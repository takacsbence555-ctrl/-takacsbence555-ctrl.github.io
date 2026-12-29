'use strict';
// Planning assumptions only. Never used for authorization, invoicing or checkout.
const {estimate}=require('../../audit/salon-costs.cjs');
const inputs=[[10,10],[50,15],[100,15],[500,60],[1000,110],[5000,410]];
const prices=[9,12,15,19,25,29];
function model(n,compute,p,{eurPerUsd=.95,minutes=6,labour=25,fixed=200}={}){
 const x=estimate(n,compute);
 if(![n,compute,p,eurPerUsd,minutes,labour,fixed].every(z=>Number.isFinite(z)&&z>=0)||!Number.isInteger(n)||!n||x.hosting===null)throw Error('quote required');
 // Every guest transaction now makes two DB calls: admission + application.
 // Reserve two GB-seconds per 10 guest RPCs plus 10,800 requests per salon for static and operator traffic.
 const calls=n*120*10;
 const credits=x.credits+calls*.2/3600*10+2*Math.ceil(10800*n/10000);
 const netlify=[[300,0],[1000,9],[3000,20],[5000,33],[10000,63],[15000,95],[20000,126]].find(([c])=>credits<=c)?.[1]??null;
 const worker=5+Math.max(0,calls-10000000)*.3/1e6+Math.max(0,calls*5-30000000)*.02/1e6;
 // Shared paid Workers minimum already included in the product AI scenario at higher volumes.
 const variable=x.total-x.hosting-(x.ai?5:0);
 const edge=(variable+worker)*eurPerUsd;
 const primary=netlify===null?null:(x.total-x.hosting+netlify)*eurPerUsd;
 const infra=primary??edge;
 const revenue=n*p,fees=n*(p*.015+.25),support=n*minutes/60*labour;
 return {n,p,revenue,credits,netlify,primary,edge,infra,unit:infra/n,fees,support,fixed,result:revenue-infra-fees-support-fixed};
}
const rows=inputs.flatMap(([n,c])=>prices.map(p=>model(n,c,p)));
module.exports={model,rows,inputs,prices};
if(require.main===module){
 const assert=require('node:assert/strict');
 assert.equal(rows.length,36);
 for(const x of rows)assert.ok(Math.abs(x.revenue-x.result-x.infra-x.fees-x.support-x.fixed)<1e-7);
 assert.throws(()=>model(0,0,9));
 console.log(JSON.stringify(rows));
}
