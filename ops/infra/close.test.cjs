const a=require('node:assert/strict'),test=require('node:test');
const {close}=require('./close.cjs'),{metrics}=require('./attribute.cjs');
const key='11111111-2222-4333-8444-555555555555';
const fill=n=>Object.fromEntries(metrics.map(m=>[m,n]));
function fixture(){
 const month='2028-02',budgets=new Map([[key,250]]);
 const days=Array.from({length:29},(_,i)=>{
  const day=month+'-'+String(i+1).padStart(2,'0');
  return {roster:[key],statement:{day,cost:fill(1),usage:fill(1),fixedMicro:1},
   records:[{day,business:key,measures:fill(1),documents:{}}]};
 });
 return {month,budgets,days};
}
test('leap month, immutable pin, correction delta, tamper, stale or unchanged correction',()=>{
 const f=fixture(),previous=close(f);
 a.equal(previous.status,'closed');a.equal(previous.total,232);a.equal(previous.rows[0].alert,'warn');
 const correction={...f,previous,expected:previous.hash,reason:'late-reading'};
 a.throws(()=>close(correction));
 f.days[0].statement.fixedMicro+=20;
 const next=close(correction);
 a.equal(next.rows[0].delta,20);a.equal(next.rows[0].alert,'exceeded');a.equal(next.revision,2);
 a.throws(()=>close({...correction,expected:next.hash}));
 previous.total++;a.throws(()=>close(correction));
});
test('missing, duplicate, incomplete, unallocated and missing budget',()=>{
 let f=fixture();f.days.pop();a.throws(()=>close(f));
 f=fixture();f.days[2]=f.days[1];a.throws(()=>close(f));
 f=fixture();f.budgets.clear();a.throws(()=>close(f));
 f=fixture();f.days[0].records=[];
 const r=close(f);a.equal(r.status,'blocked');a.equal(r.unallocated,7);
 a.deepEqual(r.issues,['usage-gap','unallocated-cost']);
});
test('private append, stale writer refusal and corrupted ancestor',()=>{
 const fs=require('node:fs'),{append}=require('./close-store.cjs');
 const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'qa-cost-'));
 try{
  const f=fixture(),first=append(dir,f);
  a.throws(()=>append(dir,f));
  f.expected=first.hash;f.reason='provider-credit';f.days[7].statement.fixedMicro=0;
  const next=append(dir,f);
  a.equal(next.rows[0].delta,-1);
  a.throws(()=>append(dir,f));
  f.expected=next.hash;f.days[6].statement.fixedMicro=0;
  fs.writeFileSync(dir+'/2028-02-1.json',JSON.stringify({...first,total:9}));
  a.throws(()=>append(dir,f),/broken chain/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('zero-cost mapping changes are still recorded',()=>{
 const f=fixture(),d=f.days[0],other='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
 f.budgets.set(other,100);
 d.roster.push(other);
 d.records.push({day:d.statement.day,business:other,measures:fill(0),documents:{}});
 d.statement.cost=fill(0);
 const previous=close(f);
 d.records[0].measures=fill(0);
 d.records[1].measures=fill(1);
 const result=close({...f,reason:'mapping-fix',previous,expected:previous.hash});
 a.equal(result.total,previous.total);a.notEqual(result.evidence[0],previous.evidence[0]);
});
