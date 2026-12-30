'use strict';
// Scenario only. Full year sole proprietor, no other income, 2026 Austria.
// BMF Steuertarif, WKO Gewerbliche Sozialversicherungsbeiträge, USP Gewinnfreibetrag.
const {plan,prices}=require('./founder.cjs');
const assert=require('node:assert/strict');
const bands=[[13539,0],[21992,.20],[36458,.30],[70365,.40],[104859,.48],[1e6,.50],[Infinity,.55]];
function tax(income){
 let low=0,total=0;
 for(const [top,rate] of bands){
  total+=Math.max(0,Math.min(top,income)-low)*rate;
  low=top;
 }
 return total;
}
function personal(operating){
 if(!Number.isFinite(operating))throw Error('invalid monthly result');
 const annual=operating*12;
 // Simplified stable contribution base, not an actual SVS assessment or cash-flow schedule.
 const basis=Math.min(97020,Math.max(6613.20,annual));
 const insurance=basis*(.185+.068+.0153)+12*12.95;
 const profit=annual-insurance;
 const allowance=Math.max(0,Math.min(33000,profit))*.15;
 const incomeTax=tax(profit-allowance);
 return {insurance,incomeTax,allowance,net:(profit-incomeTax)/12};
}
function threshold(){
 let lo=0,hi=2000000;
 while(lo+1<hi){
  const mid=Math.floor((lo+hi)/2);
  if(personal(mid/100).net>=5000)hi=mid;else lo=mid;
 }
 return hi/100;
}
const target=threshold();
const scenarios=[10,50,100,500,1000,5000].flatMap(n=>[false,true].flatMap(stress=>prices.map(p=>{
 const x=plan(n,p,stress,{target});
 return {...x,...personal(x.operating)};
})));
if(require.main===module){
 assert.equal(tax(13539),0);
 assert.equal(tax(21992),8453*.2);
 assert.ok(Math.abs(tax(1100000)-tax(1000000)-55000)<1e-6);
 assert.ok(personal(target).net>=5000&&personal(target-.01).net<5000);
 assert.equal(scenarios.length,72);
 for(const x of scenarios){
  assert.equal(x.net>=5000,x.targetReached);
  assert.ok(personal(plan(x.n,x.minPrice,x.stress).operating).net>=5000);
  assert.ok(personal(plan(x.n,x.minPrice-.01,x.stress).operating).net<5000);
 }
 console.log(JSON.stringify({target,atTarget:personal(target),scenarios}));
}
module.exports={personal,tax,target,scenarios};
