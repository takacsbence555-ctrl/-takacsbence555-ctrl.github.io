'use strict';
// Internal cost close only. Inputs come from trusted, separately verified daily statements.
const {reconcile}=require('./attribute.cjs');
const {createHash}=require('node:crypto');
function check(x){if(!x)throw Error('close refused')}
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?
 Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
function close({month,days,budgets,previous=null,expected=null,reason='initial'}){
 check(/^20\d\d-(0[1-9]|1[012])$/.test(month));
 const count=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
 check(Array.isArray(days)&&days.length===count);
 if(previous===null)check(expected===null&&reason==='initial');
 else{
  const {hash,...body}=previous;
  check(expected===hash&&digest(body)===hash&&body.month===month&&body.status==='closed');
  check(['late-reading','provider-credit','mapping-fix'].includes(reason));
 }
 const totals=new Map(),evidence=[],issues=new Set();
 let total=0,unallocated=0;
 for(const [i,d] of days.entries()){
  const day=month+'-'+String(i+1).padStart(2,'0');
  const r=reconcile(day,d.roster,d.records,d.statement);
  if(!r.complete)issues.add('usage-gap');
  if(r.unassignedMicro)issues.add('unallocated-cost');
  total+=r.totalMicro;unallocated+=r.unassignedMicro;
  check(Number.isSafeInteger(total));
  // Even zero-fee reattribution must change the daily evidence.
  const inputs=d.records.map(({business,measures})=>[business,measures]).sort(([a],[b])=>a<b?-1:a>b?1:0);
  evidence.push(digest([d.statement,r,inputs]));
  for(const row of r.rows)totals.set(row.business,(totals.get(row.business)||0)+row.costMicro);
 }
 const past=new Map((previous?.rows||[]).map(r=>[r.business,r.cost]));
 const rows=[...new Set([...totals.keys(),...past.keys()])].sort().map(business=>{
  const cost=totals.get(business)||0,cap=budgets.get(business);
  check(Number.isSafeInteger(cap)&&cap>=0);
  const alert=cost>cap?'exceeded':cost===cap?'limit':BigInt(cost)*5n>=BigInt(cap)*4n?'warn':'ok';
  return {business,cap,cost,delta:cost-(past.get(business)||0),alert};
 });
 check(rows.reduce((n,r)=>n+r.cost,unallocated)===total);
 const body={month,revision:(previous?.revision||0)+1,parent:expected,reason,total,unallocated,
  status:issues.size?'blocked':'closed',issues:[...issues],rows,evidence};
 if(previous)check(digest(previous.evidence)!==digest(evidence));
 return {...body,hash:digest(body)};
}
function intact({hash,...body}){return digest(body)===hash}
module.exports={close,intact};
