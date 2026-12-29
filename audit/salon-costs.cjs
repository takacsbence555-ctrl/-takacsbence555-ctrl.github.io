'use strict';
// Planning assumptions only. Never contacts providers, changes plans or loads secrets.
const tiers=[[300,0],[1000,9],[3000,20],[5000,33],[10000,63],[15000,95],[20000,126]];
const scenarios=[[10,10],[100,15],[500,60],[1000,110],[5000,410]];
function estimate(n,compute,{traffic=.15,mail=270,neurons=1500}={}){
 if(![n,compute,traffic,mail,neurons].every(x=>Number.isFinite(x)&&x>=0)||!Number.isSafeInteger(n)||!n)throw Error('invalid scenario');
 const excess=(x,limit)=>Math.max(0,x-limit);
 const credits=98+20*n*traffic+2*Math.ceil((24480+1200*n)/10000);
 const hosting=tiers.find(([cap])=>credits<=cap)?.[1]??null;
 const disk=2+.05*n;
 const costs={
  database:25+excess(compute,10)+.125*excess(disk,8)+.09*excess(.1*n,250),
  hosting,files:.0213*excess(.1*n,100),
  email:mail*n*.0001,ai:n*neurons>300000?5+.011*excess(n*neurons/30,10000)*30/1000:0,
  monitoring:20,backup:.0185*excess(Math.ceil(disk*7),10)
 };
 const total=hosting===null?null:Object.values(costs).reduce((a,b)=>a+b,0);
 return {salons:n,credits,...costs,total,perSalon:total===null?null:total/n};
}
module.exports={estimate,scenarios};
if(require.main===module){
 for(const [n,c] of scenarios)console.log(Object.values(estimate(n,c)).map(x=>x===null?'quote':x.toFixed(2)).join(' '));
}

// An offline sensitivity analysis. EUR factor and contingency are explicit caller inputs.
function portfolio(n,compute,{eurPerUsd,reserve,staff=4,views=120,hitRate=0,...usage}){
 if(!Number.isFinite(eurPerUsd)||eurPerUsd<=0||!Number.isFinite(reserve)||reserve<0||
 !Number.isSafeInteger(staff)||staff<1||!Number.isSafeInteger(views)||views<0||
 !Number.isFinite(hitRate)||hitRate<0||hitRate>1)throw Error('invalid assumptions');
 const model=estimate(n,compute,usage);
 const windows=n*staff*views,requests=Math.ceil(windows*(1-hitRate)),unbatched=windows*5;
 const euro=model.total===null?null:model.total*eurPerUsd*(1+reserve);
 if(!Number.isSafeInteger(unbatched)||!Number.isSafeInteger(requests)||euro!==null&&!Number.isFinite(euro))throw Error('overflow');
 return {unbatched,requests,availabilityUnits:requests*5,euro,average:euro===null?null:euro/n};
}
module.exports.portfolio=portfolio;
