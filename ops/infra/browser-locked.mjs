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
function invoke(fn,params){
 const req=new Request(api,{method:'POST',headers:{origin:env.APP_ORIGIN,'cf-connecting-ip':'192.0.2.114','content-type':'application/json'},body:JSON.stringify({fn,params})});
 req.cf={};
 return edge.fetch(req,env);
}
const state=async token=>{
 const r=await invoke('get_public_booking_manage',{p_token:token});
 assert.equal(r.status,200);
 return r.json();
};
async function press(locator,info){if(info.project.name==='mobile')await locator.tap();else await locator.click();}
async function booking(page,slug='demo-beauty'){await page.goto('/?view=booking&salon='+slug);
 await expect(page.locator('#bookingBackendStatus')).toHaveCount(0);
 await expect(page.locator('.service-list button').first()).toBeEnabled();
 await expect.poll(()=>page.locator('.service-list button').first().getAttribute('data-service')).not.toBe('Classic Cut');}
async function choose(page,info){await press(page.locator('.service-list button').first(),info);
 await press(page.getByRole('button',{name:'First available Any available professional',exact:true}),info);
 const dates=page.locator('.date-strip button');for(let i=1;i<5;i++){await press(dates.nth(i),info);
 await expect(page.locator('#booking .slot-grid')).not.toContainText('Loading available times');if(await page.locator('#booking .slot-grid button[data-time]').count()){const slot=page.locator('#booking .slot-grid button[data-time]').first(),time=await slot.getAttribute('data-time');
 await press(slot,info);
 await expect(page.locator('#sumTime')).toContainText(time);return;}}throw new Error('No future demo availability');}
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
 let token;
 await booking(page,info.project.name==='mobile'?'demo-nails':'demo-beauty');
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
}finally{await browser.close()}
