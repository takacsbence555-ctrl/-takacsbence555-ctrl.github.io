'use strict';
const {advise,billingEvent}=require('./pilot-adapters.cjs');
const {processNotifications}=require('./notifications.cjs');
const crypto=require('node:crypto');

// One instance per tenant. No model URL, system prompt or tool supplied by the browser.
function operator({enabled=false,generate,limit=20,now=Date.now}={}){
 let busy=false,day=-1,used=0,failures=0,cooldown=0;
 if(!Number.isSafeInteger(limit)||limit<0||limit>1000)throw Error('invalid budget');
 return async snapshot=>{
  const time=now(),today=Math.floor(time/86400000);
  if(today>day){day=today;used=0;}
  if(!enabled||!generate||busy||time<cooldown||used>=limit)return advise(snapshot);
  busy=true;used++;
  try{
   const result=await advise(snapshot,{enabled:true,provider:{generate}});
   if(result.source==='model')failures=0;
   else if(++failures>=3){cooldown=time+60000;failures=0;}
   return result;
  }finally{busy=false;}
 };
}
function localModel(request=fetch){
 return async({facts,choices,signal})=>{
  const response=await request('http://127.0.0.1:11434/api/generate',{
   method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json'},
   body:JSON.stringify({model:'qwen2.5:1.5b',stream:false,format:'json',options:{temperature:0,num_predict:48},
    prompt:'Choose one priority. Return JSON with only priority. '+JSON.stringify({facts,choices})})
  });
  if(!response.ok)throw Error('offline');
  const body=await response.json();
  if(body.done!==true||typeof body.response!=='string'||body.response.length>128)throw Error('invalid model answer');
  return JSON.parse(body.response);
 };
}

// Disposable local settlement ledger. Nothing in this module can move funds.
const sandboxWriters=new WeakMap();
function sandbox({business,customer,priceCents,database}){
 if(!business||!customer||!Number.isSafeInteger(priceCents)||priceCents<=0)throw Error('invalid subscription');
 const key=crypto.randomBytes(32);
 const sign=s=>crypto.createHmac('sha256',key).update(s).digest('hex');
 const db=database;
 db.exec("CREATE TABLE IF NOT EXISTS simulated_invoices(business TEXT,customer TEXT,id TEXT,revision INTEGER,status TEXT,amount INTEGER,PRIMARY KEY(business,id),UNIQUE(business,customer,revision))");
 const history=()=>db.prepare('SELECT id,revision,status,amount FROM simulated_invoices WHERE business=? AND customer=? ORDER BY revision').all(business,customer);
 const adapter={mode:'sandbox',verify(raw,sig){
  if(typeof raw!=='string'||raw.length>2048||typeof sig!=='string'||!/^[a-f0-9]{64}$/.test(sig)||!crypto.timingSafeEqual(Buffer.from(sign(raw)),Buffer.from(sig)))throw Error('signature');
  const x=JSON.parse(raw);
  if(x.amountCents!==(['paid','refunded'].includes(x.kind)?priceCents:0))throw Error('unexpected amount');
  return x;
 }};
 db.exec("CREATE INDEX IF NOT EXISTS simulated_charge_lookup ON simulated_invoices(business,customer,status,revision DESC)");
 const byId=db.prepare('SELECT customer,revision,status,amount FROM simulated_invoices WHERE business=? AND id=?');
 const latest=db.prepare('SELECT revision,status FROM simulated_invoices WHERE business=? AND customer=? ORDER BY revision DESC LIMIT 1');
 const paid=db.prepare("SELECT amount FROM simulated_invoices WHERE business=? AND customer=? AND status='active' ORDER BY revision DESC LIMIT 1");
 const insert=db.prepare('INSERT INTO simulated_invoices VALUES(?,?,?,?,?,?)');
 const store={mode:'sandbox',transaction(_,fn){
  const job=(sandboxWriters.get(db)||Promise.resolve()).then(async()=>{
   db.exec('BEGIN IMMEDIATE');
   try{
    const result=await fn({
      seen:(id,expected)=>{
       const previous=byId.get(business,id);
       if(!previous)return false;
       if(previous.customer!==customer||previous.revision!==expected.revision||
          previous.status!==expected.status||previous.amount!==expected.amountCents)throw Error('event conflict');
       return true;
      },current:()=>latest.get(business,customer),
      record:r=>{
       if(r.status==='refunded'){
        const original=paid.get(business,customer);
        if(!original)throw Error('no settled invoice');
        if(original.amount!==r.amountCents)throw Error('refund amount mismatch');
       }
       insert.run(business,customer,r.id,r.revision,r.status,r.amountCents);
      }
    });
    db.exec('COMMIT');return result;
   }catch(e){db.exec('ROLLBACK');throw e;}
  });
  sandboxWriters.set(db,job.catch(()=>{}));return job;
 }};
 const apply=(raw,sig)=>billingEvent(raw,sig,{business,customer,adapter,store});
 return {history,apply,simulate(kind,revision,id){
  const raw=JSON.stringify({id,revision,kind,live:false,customer,business,currency:'EUR',amountCents:['paid','refunded'].includes(kind)?priceCents:0});
  return apply(raw,sign(raw));
 }};
}

// Scheduler is opt-in. The existing worker enforces the approved recipient list.
function deliveryLoop(options={},clock=Date.now){
 let pending,next=0,failures=0;
 return function tick(){
  if(!options.enabled||!options.providerVerified)return Promise.resolve({disabled:true});
  if(pending)return pending;
  if(clock()<next)return Promise.resolve({deferred:true});
  pending=processNotifications(options).then(result=>{
   failures=result.failed||result.unacknowledged?failures+1:0;
   return result;
  }).catch(()=>{failures++;return {unavailable:true};}).finally(()=>{
   next=clock()+Math.min(900000,15000*2**Math.min(6,failures));pending=null;
  });
  return pending;
 };
}
function startDelivery(options,onHealth){
 if(options?.enabled!==true||options.providerVerified!==true||typeof onHealth!=='function')throw Error('disabled');
 const tick=deliveryLoop(options);
 let stopped=false,timer;
 async function run(){
  const result=await tick();
  if(stopped)return;
  try{if(!result.deferred)onHealth(result);}finally{if(!stopped)timer=setTimeout(run,15000);}
 }
 timer=setTimeout(run,0);
 return ()=>{stopped=true;clearTimeout(timer);};
}
module.exports={startDelivery,operator,localModel,sandbox,deliveryLoop};
