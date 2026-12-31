// Chromium and PostgREST are real. Intercept the two virtual origins, with synthetic edge metadata.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createRequire} from 'node:module';
import edge from './edge-runtime.mjs';
const {chromium,expect}=createRequire(import.meta.url)('../../audit/browser/node_modules/@playwright/test');
const part=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const data=part({alg:'HS256',typ:'JWT'})+'.'+part({role:'service_role',exp:Math.floor(Date.now()/1000)+180});
const service=data+'.'+createHmac('sha256','isolated-ci-jwt-secret-never-used-in-production-20261016').update(data).digest('base64url');
const db='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
const env={APP_ORIGIN:'https://qa.pages.dev',SUPABASE_URL:db,SUPABASE_SERVICE_ROLE_KEY:service,NELA_GUEST:'approved',NELA_USAGE:'approved',GUEST_SCOPE_KEY:'x'.repeat(48)};

const ops='https://ops-qa.unit.workers.dev',api=ops+'/api/guest';
Object.assign(env,{OPS_ORIGIN:ops,URL:ops,SITE_ID:ops,NELA_SITE_ID:ops,NELA_ENV:'production',NELA_EDGE:'approved'});
const local=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
 const name=url.split('/').pop();
 assert.ok(/^[a-z0-9_]+$/.test(name)&&url===db+'/rest/v1/rpc/'+name);
 const r=await local('http://127.0.0.1:13001/rpc/'+name,{...options,redirect:'error'});
 if(!r.ok)console.error('DB refused',name,r.status);
 return r;
};
function invoke(fn,params,ip='192.0.2.114'){
 const req=new Request(api,{method:'POST',headers:{origin:env.APP_ORIGIN,'cf-connecting-ip':ip,'content-type':'application/json'},body:JSON.stringify({fn,params})});
 req.cf={};
 return edge.fetch(req,env);
}
const state=async token=>{
 const r=await invoke('get_public_booking_manage',{p_token:token});
 assert.equal(r.status,200);
 return r.json();
};
async function press(locator,info){if(info.project.name==='mobile')await locator.tap();else await locator.click();}
async function booking(page,slug='qa-locked-beauty'){await page.goto('/?view=booking&lang=en&salon='+slug);
 await expect(page.locator('#bookingBackendStatus')).toHaveCount(0);
 await expect(page.locator('.service-list button').first()).toBeEnabled();
 await expect.poll(()=>page.locator('.service-list button').first().getAttribute('data-service')).not.toBe('Classic Cut');}
async function choose(page,info){await press(page.locator('.service-list button').first(),info);
 await press(page.locator('.barber-grid [data-barber="QA Professional"]'),info);
 const dates=page.locator('.date-strip button');for(let i=2;i<5;i++){await press(dates.nth(i),info);
 await expect(page.locator('#booking .slot-grid')).not.toContainText('Loading available times');if(await page.locator('#booking .slot-grid button[data-time]').count()){const slot=page.locator('#booking .slot-grid button[data-time]').first(),time=await slot.getAttribute('data-time');
 await press(slot,info);
 await expect(page.locator('#sumTime')).toContainText(time);return;}}throw new Error('No future demo availability');}
async function sustained(){
 const calendars=[];
 for(const slug of ['qa-locked-beauty','qa-locked-nails']){
  const c=await (await invoke('get_public_booking_catalog',{p_business_slug:slug})).json();
  assert.ok(c.business.calendar_window);
  calendars.push({p_business_slug:slug,p_service_slug:c.services[0].public_slug,p_staff_slug:c.staff[0].public_slug,
    p_date:new Date(Date.now()+2*86400000).toISOString().slice(0,10),p_local:false});
 }
 const start=performance.now(),latency=[];
 let rows=0,bytes=0;
 for(let wave=0;wave<30;wave++){
  await Promise.all(Array.from({length:8},async(_,i)=>{
   const t=performance.now();
   const res=await invoke('calendar_window',calendars[i%2],'198.51.100.'+(1+wave*8+i));
   assert.equal(res.status,200);
   const payload=await res.text();
   latency.push(performance.now()-t);
   const slots=JSON.parse(payload);
   assert.ok(Array.isArray(slots));
   rows+=slots.length;bytes+=Buffer.byteLength(payload);
  }));
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,start+(wave+1)*1000-performance.now())));
 }
 assert.ok(rows>0);
 latency.sort((a,b)=>a-b);
 console.log('PASS 240 real locked calendar queries, 2 salons, 8 clients per wave',JSON.stringify({
  rows,bytes,elapsedMs:Math.round(performance.now()-start),p95:Math.round(latency[227]),p99:Math.round(latency[237])}));
}
// Server fixture only. Never make the issuer available on the guest endpoint.
async function accountJourney(page){
 const [p_business,p_customer]=(await import('node:fs')).readFileSync(0,'utf8').trim().split('|');
 const issue=async p_purpose=>{
  const r=await globalThis.fetch(db+'/rest/v1/rpc/issue_customer_challenge',{method:'POST',
   headers:{authorization:'Bearer '+service,'content-type':'application/json'},
   body:JSON.stringify({p_business,p_customer,p_verified_email:'qa-device@example.invalid',p_purpose})});
  assert.equal(r.status,200);return r.json();
 };
 const salon='qa-locked-beauty';
 const op=p=>invoke('customer_access',{p});
 assert.equal((await invoke('issue_customer_challenge',{})).status,400);
 const first=await op({op:'login',salon,code:await issue('login')});
 assert.equal(first.status,200);
 const previous=await first.json();
 await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()});
 async function enter(action){
  await page.goto('/?view=booking&salon=qa-locked-beauty&account=1&lang=de');
  await expect(page.locator('#customerAccount')).toHaveText('Kundenkonto');
  await page.locator('#customerAccount').click();
  const code=await issue(action);
  await page.locator('#accountLogin input').fill(code);
  const pending=page.waitForResponse(r=>r.url()===api&&r.request().method()==='POST'&&r.request().postDataJSON().params?.p?.op===action);
  if(action==='recover')page.once('dialog',async dialog=>{
   if(dialog.type()==='confirm'&&dialog.message()==='Alle anderen Kontositzungen beenden?')await dialog.accept();
   else await dialog.dismiss();
  });
  await page.locator('#accountLogin [value='+action+']').click();
  const response=await pending;assert.equal(response.status(),200);
  const key=await response.json();
  await expect(page.locator('[data-list]')).toBeVisible();
  assert.ok((await op({op:action,salon,code})).status!==200);
  const saved=await page.evaluate(()=>JSON.stringify([location.href,localStorage,sessionStorage]));
  assert.ok(!saved.includes(code)&&!saved.includes(key));
  return key;
 }
 const current=await enter('login');
 await page.locator('[data-list]').click();
 await page.locator('#accountDevices section button').click();
 await expect(page.locator('#accountDevices section p')).toHaveCount(1);
 assert.ok(!(await op({op:'history',key:previous})).ok);
 const recovered=await enter('recover');
 assert.ok(!(await op({op:'history',key:current})).ok);
 assert.ok((await op({op:'history',key:recovered})).ok);
 page.once('dialog',d=>d.accept());
 await page.locator('[data-end]').click();
 await expect(page.locator('#drawer')).toBeHidden();
 assert.ok(!(await op({op:'history',key:recovered})).ok);
 console.log('PASS German account UI, synthetic verified-contact assumption, device revoke, recovery, global logout');
}
const browser=await chromium.launch();
try{
 const info={project:{name:'desktop'}};
 const page=await browser.newPage({baseURL:env.APP_ORIGIN,serviceWorkers:'block'});
 page.setDefaultTimeout(12000);
 let submissions=0;
 const rpcIs=(r,...names)=>r.url()===api&&r.request().method()==='POST'&&names.includes(r.request().postDataJSON().fn);
 const reserve=r=>rpcIs(r,'create_public_booking_local_v2','book_quoted','book_at_site');
 page.on('response',r=>{if(reserve(r))submissions++});
 await page.route('**/*',async route=>{
  const q=route.request(),u=new URL(q.url());
  if(u.origin===env.APP_ORIGIN&&/^\/(?:[a-z0-9_-]+\.(?:html|css|js))?$/i.test(u.pathname))
   return route.fulfill({path:'/site'+(u.pathname==='/'?'/index.html':u.pathname)});
  if(q.url()!==api)return route.abort();
  const req=new Request(api,{method:q.method(),headers:{...await q.allHeaders(),'cf-connecting-ip':'192.0.2.113'},body:q.postData()??undefined});
  req.cf={};
  const r=await edge.fetch(req,env);
  if(!r.ok)console.error('Gateway refused',q.postDataJSON()?.fn,r.status);
  return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
 });
 const failures=[];
 try{
 let token;
 await booking(page,info.project.name==='mobile'?'qa-locked-nails':'qa-locked-beauty');
 await choose(page,info);
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('QA Browser '+info.project.name);
 await page.getByRole('textbox',{name:'Phone',exact:true}).fill('+43000'+Date.now().toString().slice(-9));
 await page.getByRole('checkbox',{name:'Accept the booking policy'}).check();
 const response=page.waitForResponse(reserve);
 await press(page.locator('#bookNext'),info);
 const saved=await(await response).json();expect(saved.booking_id).toBeTruthy();token=saved.manage_token;expect(token).toMatch(/^[0-9a-f-]{36}$/);
 await expect(page.getByRole('heading',{name:'Booking confirmed.',exact:true})).toBeVisible();expect(submissions).toBe(1);
 const persisted=await state(token);expect(persisted.status).toBe('confirmed');
 await page.reload();
 await expect(page.getByRole('heading',{name:'Booking confirmed.',exact:true})).toBeVisible();
 await press(page.getByRole('button',{name:'Manage booking',exact:true}).first(),info);
 await expect(page.locator('#guestManageDate')).toBeVisible();
 const originalDate=await page.locator('#guestManageDate').inputValue();
 const later=new Date(originalDate+'T12:00:00Z');later.setUTCDate(later.getUTCDate()+2);if(later.getUTCDay()===0)later.setUTCDate(later.getUTCDate()+1);
 await page.locator('#guestManageDate').fill(later.toISOString().slice(0,10));
 await press(page.getByRole('button',{name:'Find times',exact:true}),info);
 await expect(page.locator('#guestManageSlots button').first()).toBeVisible();
 const reschedule=page.waitForResponse(r=>rpcIs(r,'reschedule_public_booking_local'));
 await press(page.locator('#guestManageSlots button').first(),info);expect((await reschedule).status()).toBe(200);
 await expect(page.getByRole('dialog')).toBeHidden();
 const moved=await state(token);expect(moved.starts_at).not.toBe(persisted.starts_at);
 await press(page.getByRole('button',{name:'Manage booking',exact:true}).first(),info);
 await expect(page.getByRole('button',{name:'Cancel booking',exact:true})).toBeVisible();page.once('dialog',d=>d.accept());
 await press(page.getByRole('button',{name:'Cancel booking',exact:true}),info);
 await expect(page.getByRole('heading',{name:'Booking cancelled.',exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('heading',{name:'Booking cancelled.',exact:true})).toBeVisible();expect((await state(token)).status).toBe('cancelled');
 console.log('PASS Chromium -> edge handler -> locked PostgREST booking, refresh, reschedule and cancellation');
 }catch(err){console.error('Booking journey failed',err.name,err.stack.split('\n').filter(l=>l.includes('browser-locked.mjs')).slice(-2));failures.push('booking')}
 try{await accountJourney(page)}catch(err){console.error('Account journey failed',err.name,err.stack.split('\n').filter(l=>l.includes('browser-locked.mjs')).slice(-2));failures.push('account')}
 try{await sustained()}catch(err){console.error('Load failed',err.name,err.stack.split('\n').filter(l=>l.includes('browser-locked.mjs')).slice(-2));failures.push('load')}
 assert.deepEqual(failures,[]);
}finally{await browser.close()}
