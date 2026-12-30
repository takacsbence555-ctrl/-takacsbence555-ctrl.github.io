'use strict';
const {reconcile,metrics}=require('./attribute.cjs');
const a=require('node:assert/strict'),test=require('node:test');
const day='2026-12-30';
const fill=n=>Object.fromEntries(metrics.map(k=>[k,n]));
const roster=Array.from({length:5000},(_,i)=>'12345678-1000-4000-8000-'+String(i).padStart(12,'0'));
const make=(business,n)=>({business,day,measures:fill(n),documents:{}});
const invoice=(n,fee=17)=>({day,fixedMicro:13,cost:fill(fee),usage:fill(n)});
test('5000 salons reconcile all units and every micro including shared residuals',()=>{
 const records=roster.map((id,i)=>make(id,i%7));
 const sum=records.reduce((n,r)=>n+r.measures.edge_cpu_ms,0);
 const bill=invoice(sum,1357911);
 const result=reconcile(day,roster,records,bill);
 a.ok(result.complete);a.equal(result.totalMicro,13+1357911*7);
 a.deepEqual(reconcile(day,[...roster].reverse(),records.reverse(),bill),result);
});
test('partial days preserve unassigned costs and alert, no silently imputed data',()=>{
 const x=make(roster[0],2);delete x.measures.ai_neurons;
 x.measures.email_attempts=3;
 const r=reconcile(day,roster.slice(0,2),[x],invoice(4,100));
 a.equal(r.unassignedMicro,400);a.equal(r.complete,false);
 a.equal(r.rows[1].missing.length,7);a.deepEqual(r.rows[0].signals,['check-delivery']);
 a.equal(reconcile(day,[roster[0]],[make(roster[0],0)],invoice(0)).unassignedMicro,119);
});
test('reject duplicated, inconsistent, misdated or untrusted readings',()=>{
 const one=make(roster[0],1);
 for(const rows of [[one,one],[make(roster[1],1)],[make(roster[0],-1)],[make(roster[0],3)],[{...one,day:'2020-01-01'}],[{...one,email:'invalid'}]]){
  a.throws(()=>reconcile(day,[roster[0]],rows,invoice(2)));
 }
 a.throws(()=>reconcile(day,[roster[0],roster[0]],[one],invoice(1)));
});
