const {test,expect}=require('@playwright/test');
// All writes stay in disposable PostgREST. The published backend hostname is intercepted.
const {isolate,anon}=require('./isolated-backend.cjs');
const headers={Authorization:'Bearer '+anon};
async function rpc(request,fn,data){return request.post('http://127.0.0.1:3000/rpc/'+fn,{headers,data});}
test.beforeEach(async({page})=>{await isolate(page);});
async function press(locator,info){if(info.project.name==='mobile')await locator.tap();else await locator.click();}
async function booking(page,slug='demo-beauty'){await page.goto('/?view=booking&salon='+slug);await expect(page.locator('#bookingBackendStatus')).toHaveCount(0);await expect(page.locator('.service-list button').first()).toBeEnabled();await expect.poll(()=>page.locator('.service-list button').first().getAttribute('data-service')).not.toBe('Classic Cut');}
async function choose(page,info){await press(page.locator('.service-list button').first(),info);await press(page.getByRole('button',{name:'First available Any available professional',exact:true}),info);const dates=page.locator('.date-strip button');for(let i=1;i<5;i++){await press(dates.nth(i),info);await expect(page.locator('#booking .slot-grid')).not.toContainText('Loading available times');if(await page.locator('#booking .slot-grid button[data-time]').count()){const slot=page.locator('#booking .slot-grid button[data-time]').first(),time=await slot.getAttribute('data-time');await press(slot,info);await expect(page.locator('#sumTime')).toContainText(time);return;}}throw new Error('No future demo availability');}
test('five industry catalogs use correct services and fit viewport',async({page},info)=>{for(const [slug,title] of [['demo-studio','Look sharp. Book your cut.'],['demo-beauty','Your beauty appointment starts here.'],['demo-nails','Fresh nails. Easy booking.'],['demo-wellness','Make time for yourself.'],['demo-other','Book your next appointment.']]){await page.goto('/?view=booking&salon='+slug);await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();await expect(page.locator('.service-list button').first()).toBeEnabled();await expect(page.locator('#bookNext')).toBeDisabled();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();}});
test('refresh, history, validation and private guest data',async({page},info)=>{let submissions=0;page.on('request',r=>{if(r.url().endsWith('/create_public_booking_local_v2'))submissions++;});await booking(page);await choose(page,info);await page.goBack();await expect(page.getByRole('heading',{name:'Choose time',exact:true})).toBeVisible();await page.goForward();await expect(page.getByRole('heading',{name:'Almost done',exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'Almost done',exact:true})).toBeVisible();await page.getByRole('textbox',{name:'Name',exact:true}).fill('X');await page.getByRole('textbox',{name:'Email',exact:true}).fill('invalid');await page.getByRole('checkbox',{name:'Accept the booking policy'}).check();await press(page.locator('#bookNext'),info);await expect(page.locator('#bookingSuccess')).toBeHidden();expect(submissions).toBe(0);expect(await page.evaluate(()=>Object.values(localStorage).join(' ').includes('invalid'))).toBeFalsy();});
test('persisted booking, duplicate suppression, refresh, reschedule and cancel',async({page,request},info)=>{let token;let submissions=0;page.on('request',r=>{if(r.url().endsWith('/create_public_booking_local_v2'))submissions++;});try{await booking(page,info.project.name==='mobile'?'demo-nails':'demo-beauty');await choose(page,info);await page.getByRole('textbox',{name:'Name',exact:true}).fill('QA Browser '+info.project.name);await page.getByRole('textbox',{name:'Phone',exact:true}).fill('+43000'+Date.now().toString().slice(-9));await page.getByRole('checkbox',{name:'Accept the booking policy'}).check();const response=page.waitForResponse(r=>r.url().endsWith('/create_public_booking_local_v2'));await press(page.locator('#bookNext'),info);const saved=await(await response).json();expect(saved.booking_id).toBeTruthy();token=saved.manage_token;expect(token).toMatch(/^[0-9a-f-]{36}$/);console.log('Persisted synthetic booking id: '+saved.booking_id);await expect(page.getByRole('heading',{name:'Booking confirmed.',exact:true})).toBeVisible();expect(submissions).toBe(1);const persisted=await(await rpc(request,'get_public_booking_manage',{p_token:token})).json();expect(persisted.status).toBe('confirmed');
const privateUrl=new URL(await page.locator('#saveGuestLink').getAttribute('href'));
expect(privateUrl.search).not.toContain(token);
expect(privateUrl.hash).toBe('#manage='+token);
const other=await page.context().newPage();
try{
 await isolate(other);
 await other.goto(privateUrl.href);
 await expect(other.locator('#guestManageDate')).toBeVisible();
 expect(other.url()).not.toContain(token);
}finally{await other.close();}
await page.reload();await expect(page.getByRole('heading',{name:'Booking confirmed.',exact:true})).toBeVisible();await press(page.getByRole('button',{name:'Manage booking',exact:true}).first(),info);await expect(page.locator('#guestManageDate')).toBeVisible();const originalDate=await page.locator('#guestManageDate').inputValue();const later=new Date(originalDate+'T12:00:00Z');later.setUTCDate(later.getUTCDate()+2);if(later.getUTCDay()===0)later.setUTCDate(later.getUTCDate()+1);await page.locator('#guestManageDate').fill(later.toISOString().slice(0,10));await press(page.getByRole('button',{name:'Find times',exact:true}),info);await expect(page.locator('#guestManageSlots button').first()).toBeVisible();const reschedule=page.waitForResponse(r=>r.url().endsWith('/reschedule_public_booking_local'));await press(page.locator('#guestManageSlots button').first(),info);expect((await reschedule).status()).toBe(200);await expect(page.getByRole('dialog')).toBeHidden();const moved=await(await rpc(request,'get_public_booking_manage',{p_token:token})).json();expect(moved.starts_at).not.toBe(persisted.starts_at);await press(page.getByRole('button',{name:'Manage booking',exact:true}).first(),info);await expect(page.getByRole('button',{name:'Cancel booking',exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await press(page.getByRole('button',{name:'Cancel booking',exact:true}),info);await expect(page.getByRole('heading',{name:'Booking cancelled.',exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'Booking cancelled.',exact:true})).toBeVisible();expect((await(await rpc(request,'get_public_booking_manage',{p_token:token})).json()).status).toBe('cancelled');}finally{if(token)await rpc(request,'cancel_public_booking',{p_token:token});}});
test('waitlist saves and private withdrawal removes permission',async({page,request},info)=>{let token;try{await booking(page);await press(page.locator('.service-list button').first(),info);await press(page.getByRole('button',{name:'First available Any available professional',exact:true}),info);await press(page.locator('[data-action="waitlist"]'),info);const dialog=page.getByRole('dialog');await dialog.getByRole('textbox',{name:'Name',exact:true}).fill('QA Browser Waitlist');await dialog.getByRole('textbox',{name:'Phone',exact:true}).fill('+43000'+Date.now().toString().slice(-9));await dialog.getByRole('checkbox').check();const response=page.waitForResponse(r=>r.url().endsWith('/join_public_waitlist'));await press(dialog.getByRole('button',{name:'Save request',exact:true}),info);const saved=await(await response).json();token=saved.manage_token;expect(saved.id).toBeTruthy();await expect(dialog.getByRole('link',{name:'Withdraw this request',exact:true})).toBeVisible();await press(dialog.getByRole('link',{name:'Withdraw this request',exact:true}),info);await press(page.getByRole('button',{name:'Withdraw request',exact:true}),info);await expect(page.locator('#withdrawResult')).toContainText('Request withdrawn');expect(page.url()).not.toContain(token);expect(await(await rpc(request,'withdraw_public_waitlist',{p_token:token})).json()).toBe(false);}finally{if(token)await rpc(request,'withdraw_public_waitlist',{p_token:token});}});
test('backend network failure never permits fake confirmation',async({page})=>{await page.route('**/rest/v1/rpc/get_public_booking_catalog',r=>r.abort('failed'));await page.goto('/?view=booking&salon=demo-beauty');await expect(page.locator('#bookingBackendStatus')).toContainText('temporarily unavailable');await expect(page.locator('#bookNext')).toBeDisabled();await expect(page.locator('#bookingSuccess')).toBeHidden();});
test('owner gate denies invalid login and demo navigation stays labelled',async({page},info)=>{let auth=0;page.on('request',r=>{if(r.url().includes('/auth/v1/otp'))auth++;});await page.goto('/?view=hq');await expect(page.locator('#ownerLoginBtn')).toBeVisible();await page.locator('#ownerEmail').fill('invalid');await press(page.locator('#ownerLoginBtn'),info);expect(auth).toBe(0);await expect(page.locator('#ownerAppShell')).toBeHidden();await press(page.locator('#ownerDemoBtn'),info);await expect(page.locator('.live-pill')).toContainText('Demo');for(const module of ["home","live","calendar","customers","staff","goals","autopilot","memory","simulator","core","money","grow","inventory","locations","impact","decisions","settings","operator"]){await press(page.locator('#sideNav [data-module="'+module+'"]'),info);await expect(page.locator('#moduleContent')).not.toBeEmpty();}console.log('Mobile width diagnostics: '+JSON.stringify(await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('#moduleContent *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,12).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,parent:e.parentElement.className,parentStyle:getComputedStyle(e.parentElement).cssText,wrap:getComputedStyle(e.parentElement).flexWrap,parentWidth:e.parentElement.getBoundingClientRect().width}))}))));expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();});
test('invalid references and anonymous owner access are denied',async({request})=>{const bad=await rpc(request,'get_public_booking_manage',{p_token:'invalid'});expect(bad.status()).toBe(400);const none=await rpc(request,'get_public_booking_manage',{p_token:'11111111-1111-4111-8111-111111111111'});expect(await none.json()).toBeNull();const denied=await rpc(request,'owner_dashboard',{});expect([401,403]).toContain(denied.status());});

test('booking accessibility WCAG 2.1 AA',async({page},info)=>{await booking(page);const {default:AxeBuilder}=require('@axe-core/playwright');const result=await new AxeBuilder({page}).include('#booking').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();const findings=result.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}));console.log('Accessibility findings: '+JSON.stringify(findings));expect(findings).toEqual([]);await page.screenshot({path:info.outputPath('verified-booking-'+info.project.name+'.png')});});
test('simultaneous attempts persist one booking and reject overlap',async({request},info)=>{let tokens=[];try{const slug='demo-other';const catalog=await(await rpc(request,'get_public_booking_catalog',{p_business_slug:slug})).json();const staff=catalog.staff[0].public_slug,service=catalog.services[0].public_slug;const date=new Date();date.setUTCDate(date.getUTCDate()+2);if(date.getUTCDay()===0)date.setUTCDate(date.getUTCDate()+1);const day=date.toISOString().slice(0,10);const times=await(await rpc(request,'get_public_availability',{p_business_slug:slug,p_staff_slug:staff,p_service_slug:service,p_date:day})).json();expect(times.length).toBeGreaterThan(0);const responses=await Promise.all([0,1].map(i=>rpc(request,'create_public_booking_local_v2',{p_business_slug:slug,p_staff_slug:staff,p_service_slug:service,p_date:day,p_time:times[0]+':00',p_display_name:'QA Concurrent '+info.project.name+' '+i,p_email:null,p_phone:'+4300'+Date.now().toString().slice(-9)+i})));for(const r of responses){if(r.status()===200){const b=await r.json();tokens.push(b.manage_token);console.log('Concurrent winner id: '+b.booking_id);}}expect(responses.map(r=>r.status()).sort()).toEqual([200,400]);expect(tokens).toHaveLength(1);}finally{for(const token of tokens)await rpc(request,'cancel_public_booking',{p_token:token});}});

test('expired magic-link callback clears sensitive URL and requires a new login',async({page})=>{await page.goto('/?view=hq#error=access_denied&error_code=otp_expired&error_description=Expired');await expect(page.locator('#ownerAuthStatus')).toContainText('invalid or expired');await expect(page.locator('#ownerAppShell')).toBeHidden();expect(new URL(page.url()).hash).toBe('');expect(await page.evaluate(()=>sessionStorage.getItem('kavelyq-owner-token'))).toBeNull();});
test('logout remains final when an old session refresh finishes afterwards',async({page},info)=>{let release;const requested=new Promise(resolve=>{release=resolve});let finish;const held=new Promise(resolve=>{finish=resolve});await page.addInitScript(()=>{sessionStorage.setItem('kavelyq-owner-token','qa-expired-access');sessionStorage.setItem('kavelyq-owner-refresh','qa-old-refresh')});await page.route('**/auth/v1/user',route=>route.fulfill({status:401,contentType:'application/json',body:'{"message":"JWT expired"}'}));await page.route('**/rest/v1/rpc/owner_*',route=>route.fulfill({status:401,contentType:'application/json',body:'{"message":"JWT expired"}'}));await page.route('**/auth/v1/logout',route=>route.fulfill({status:204,body:''}));await page.route('**/auth/v1/token?grant_type=refresh_token',async route=>{release();await held;await route.fulfill({status:200,contentType:'application/json',body:'{"access_token":"qa-late-access","refresh_token":"qa-late-refresh"}'})});await page.goto('/?view=hq');await requested;await press(page.getByRole('button',{name:'Sign out',exact:true}),info);await expect(page.locator('#ownerAppShell')).toBeHidden();const refreshed=page.waitForResponse(r=>r.url().includes('/auth/v1/token'));finish();await refreshed;await expect.poll(()=>page.evaluate(()=>({access:sessionStorage.getItem('kavelyq-owner-token'),refresh:sessionStorage.getItem('kavelyq-owner-refresh')}))).toEqual({access:null,refresh:null});await expect(page.locator('#ownerAuthStatus')).toContainText('Signed out on this device');await expect(page.locator('#moduleContent')).toBeEmpty();});

test('invalid booking contact is rejected by the isolated backend',async({request})=>{const slug='demo-other',catalog=await(await rpc(request,'get_public_booking_catalog',{p_business_slug:slug})).json(),staff=catalog.staff[0].public_slug,service=catalog.services[0].public_slug,date=new Date();date.setUTCDate(date.getUTCDate()+3);if(date.getUTCDay()===0)date.setUTCDate(date.getUTCDate()+1);const day=date.toISOString().slice(0,10),selection={p_business_slug:slug,p_staff_slug:staff,p_service_slug:service,p_date:day},slots=await(await rpc(request,'get_public_availability',selection)).json();expect(slots.length).toBeGreaterThan(0);for(const [changes,error] of [[{p_display_name:''},'INVALID_CONTACT'],[{p_email:null},'CONTACT_REQUIRED'],[{p_email:'bad-email'},'INVALID_EMAIL'],[{p_email:null,p_phone:'letters'},'INVALID_PHONE']]){const response=await rpc(request,'create_public_booking_local_v2',{...selection,p_time:slots[0]+':00',p_display_name:'Audit invalid',p_email:'qa-invalid@example.invalid',p_phone:null,...changes});expect(response.status()).toBe(400);expect((await response.json()).message).toBe(error);}expect(await(await rpc(request,'get_public_availability',selection)).json()).toEqual(slots);});

test('configured HTTPS policies are reachable from booking review without executing unsafe links',async({page,request},info)=>{const catalog=await(await rpc(request,'get_public_booking_catalog',{p_business_slug:'demo-beauty'})).json();catalog.business.privacy_url='https://example.invalid/privacy';catalog.business.terms_url='javascript:alert(1)';await page.route('**/rest/v1/rpc/get_public_booking_catalog',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(catalog)}));await booking(page);await choose(page,info);const nav=page.getByRole('navigation',{name:'Business policies'});await expect(nav).toBeVisible();await expect(nav.getByRole('link',{name:'Privacy policy'})).toHaveAttribute('href','https://example.invalid/privacy');await expect(nav.getByRole('link',{name:'Terms and conditions'})).toHaveCount(0);await expect(nav.getByRole('link')).toHaveAttribute('rel','noopener noreferrer');const {default:AxeBuilder}=require('@axe-core/playwright');const scan=await new AxeBuilder({page}).include('#bookStep4').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(scan.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))).toEqual([]);});

test('landing actions work without inline scripts',async({page},info)=>{
 await page.goto('/');
 await expect(page.locator('[onclick], script:not([src])')).toHaveCount(0);
 await press(page.locator('[data-preview-guest]'),info);
 await expect(page.locator('#booking')).toBeVisible();
 await page.goto('/');
 await press(page.locator('[data-preview-plan]:visible').first(),info);
 await expect(page.locator('.live-pill')).toContainText('Demo');
 await expect(page.locator('#sideNav [data-module="operator"]')).toHaveClass(/active/);
});

test('standalone distribution enforces invitation UI, headers and private file boundary',async({page,request},info)=>{
 const base='http://127.0.0.1:4174';
 await page.goto(base+'/');
 await expect(page.locator('#salesEntry .pilot-notices a')).toHaveCount(4);
 await page.locator('#salesEntry .pilot-notices a').first().click({trial:true});
 const res=await page.goto(base+'/?view=hq');
 expect(res.headers()['x-robots-tag']).toContain('noindex');
 await expect(page.locator('#ownerAuthGate .pilot-notices a')).toHaveCount(4);
 await page.locator('#ownerAuthGate .pilot-notices a').nth(1).click({trial:true});
 await page.evaluate(()=>saveDemoState());
 expect(await page.evaluate(()=>localStorage.getItem('operator-demo-state-v2'))).toBeNull();
 expect(res.headers()['cache-control']).toBe('no-store');
 expect(res.headers()['content-security-policy']).toContain("script-src 'self'");
 await expect(page.locator('#ownerTrialBtn')).toHaveCount(0);
 await expect(page.locator('#ownerLoginBtn')).toBeVisible();
 for(const path of ['/audit/isolated/schema.sql','/server/notifications.cjs','/.env'])expect((await request.get(base+path)).status()).toBe(404);
 await page.goto(base+'/?view=booking&salon=demo-beauty');
 await expect(page.locator('.service-list button').first()).toBeEnabled();
 await choose(page,info);await expect(page.locator('#bookStep4')).toBeVisible();
});

test('demo control inventory and activation across all owner pages',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
 await page.goto('/?view=hq');await press(page.locator('#ownerDemoBtn'),info);
 const stats=await page.evaluate(()=>{
  const rows=[];
  const controls=()=>Array.from(document.querySelectorAll('#moduleContent button:not(:disabled)')).filter(b=>b.getClientRects().length);
  for(const tab of document.querySelectorAll('#sideNav [data-module]')){
   const id=tab.dataset.module;setView('hq');showOwnerApp(true);window.renderModule(id);
   const count=controls().length;
   for(let i=0;i<count;i++){
    setView('hq');showOwnerApp(true);window.renderModule(id);
    const b=controls()[i];
    if(!b)continue;
    const label=b.getAttribute('aria-label')||b.innerText.trim()||b.title;
    rows.push({id,label:label.slice(0,40),wired:!!(b.onclick||b.matches('[data-action],[data-go],[data-module],[data-core-tab],[data-sim],[data-tip]'))});
    b.click();window.closeDrawer();
   }
  }
  return rows;
 });
 console.log('Demo enabled controls exercised',stats.length,'by module',JSON.stringify(Object.fromEntries([...new Set(stats.map(r=>r.id))].map(id=>[id,stats.filter(r=>r.id===id).length]))));
 expect(stats.length).toBeGreaterThan(18);expect(stats.filter(r=>!r.wired)).toEqual([]);expect(errors).toEqual([]);
});

test('directory radius keeps coordinates local, recovers from failure and orders across pages',async({page},info)=>{
 const calls=[];
 let fail=true;
 await page.route('**/rpc/find_salons',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST'}});
  const p=route.request().postDataJSON().p;calls.push(p);
  const headers={'access-control-allow-origin':'*'};
  if(fail){fail=false;return route.fulfill({status:503,headers,json:{}});}
  const row=i=>({name:'Salon '+i,public_slug:'s'+i,latitude:48,longitude:16+(11-i)/1000,reviews:[],city:'Test'});
  await route.fulfill({headers,json:p.page?[row(10),{...row(11),latitude:null}]:Array.from({length:11},(_,i)=>row(i))});
 });
 await page.goto('/');
 await press(page.locator('.directory-link'),info);
 await expect(page.locator('#salesEntry')).toBeHidden();
 const search=page.locator('#salonSearch'),out=page.locator('#results');
 await press(search.locator('summary'),info);
 await search.locator('[name=lat]').fill('48');
 await press(search.locator('button'),info);
 await expect(out).toContainText('both coordinates');expect(calls).toHaveLength(0);
 await search.locator('[name=lon]').fill('16');
 await search.locator('[name=km]').fill('2');
 await press(search.locator('button'),info);await expect(out).toContainText('Search unavailable');
 await press(search.locator('button'),info);
 await expect(out.locator('h3').first()).toHaveText('Salon 10');
 await expect(out.locator('article')).toHaveCount(10);
 await press(out.locator('.pinMap summary'),info);
 await expect(out.locator('svg[role=img]')).toBeVisible();
 await expect(out.locator('svg g[transform]')).toHaveCount(10);
 await press(out.locator('.pinMap summary'),info);
 await expect(out.locator('a').first()).toHaveAttribute('rel','noopener noreferrer');
 await press(out.locator('[data-page="1"]'),info);
 await expect(out.locator('h3')).toHaveText('Salon 0');
 await press(out.locator('[data-page="-1"]'),info);
 await expect(out.locator('h3').first()).toHaveText('Salon 10');
 expect(calls.map(x=>x.page)).toEqual([0,0,1]);
 for(const x of calls)expect(Object.keys(x).sort()).toEqual(['city','page','stars','term']);
 await press(page.locator('.drawer-close'),info);await expect(page.locator('#salesEntry')).toBeVisible();
});
test('private wallet with no visits, sign-out and network failure',async({page},info)=>{
 await booking(page);
 let fail=false;
 const calls=[];
 await page.route('**/rest/v1/rpc/customer_access',async route=>{
  const {p}=route.request().postDataJSON();calls.push(p.op);
  if(fail&&p.op==='history')return route.abort();
  return route.fulfill({json:p.op==='history'?{rows:[],credits:[{kind:'gift',balance:1234,expires:'2037-01-02'}]}:true});
 });
 await page.evaluate(()=>window.customerHistory('fixture'));
 const box=page.locator('#historyRows');
 await expect(box.getByRole('heading',{name:'Active benefits'})).toBeVisible();
 await expect(box).toContainText('2037-01-02');
 await expect(page.locator('#endHistory')).toBeFocused();
 await press(page.locator('#endHistory'),info);
 await expect(box).toBeEmpty();
 await expect.poll(()=>calls.slice()).toEqual(['history','logout']);
 fail=true;
 await page.evaluate(()=>window.customerHistory('fixture2'));
 await expect(page.locator('#historyState')).toContainText('History unavailable');
 await expect(box).toBeEmpty();
 await press(page.locator('#endHistory'),info);
});
test('German account sign-in, session revoke and sign-out without a booking token',async({page},info)=>{
 const calls=[];
 await page.route('**/rest/v1/rpc/customer_access',async route=>{
  const {p}=route.request().postDataJSON();calls.push(p.op);
  if(p.op==='login'){
   expect(p.salon).toBe('demo-beauty');
   expect(p.token).toBeUndefined();
   return route.fulfill({json:'mock-session-marker'});
  }
  if(p.op==='history')return route.fulfill({json:{rows:[],credits:[{kind:'points',balance:42,expires:'2037-01-01'}]}});
  if(p.op==='devices')return route.fulfill({json:[
   {id:'here',current:true,created:'2037-01-02T00:00Z'},
   ...(calls.includes('revoke_device')?[]:[{id:'away',current:false,created:'2037-01-01T10:00Z'}])
  ]});
  return route.fulfill({json:true});
 });
 await page.goto('/?view=booking&salon=demo-beauty&account=1&lang=de');
 await expect(page.locator('#customerAccount')).toHaveText('Kundenkonto');
 await press(page.locator('#customerAccount'),info);
 const code='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
 await page.locator('#accountLogin input').fill(code);
 await press(page.locator('#accountLogin [value=login]'),info);
 await expect(page.locator('#historyRows')).toContainText('Punkte · 42');
 await press(page.locator('[data-list]'),info);
 await press(page.locator('#accountDevices section button'),info);
 await expect(page.locator('#accountDevices section p')).toHaveCount(1);
 expect(await page.locator('#drawer').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 page.once('dialog',d=>d.accept());
 await press(page.locator('[data-end]'),info);
 await expect(page.locator('#drawer')).toBeHidden();
 expect(calls).toContain('logout_all');
 const exposed=await page.evaluate(()=>JSON.stringify([location.href,localStorage,sessionStorage,document.querySelector('#drawer').innerHTML]));
 expect(exposed).not.toContain(code);expect(exposed).not.toContain('mock-session-marker');
});

test('German private booking uses salon DST and ignores a late cancellation after switching drawers',async({page})=>{
 const token='11111111-1111-4111-8111-111111111111';
 let writes=0,release;
 const wait=new Promise(resolve=>release=resolve);
 await page.route('**/rpc/get_public_booking_manage',route=>route.fulfill({json:{
  booking_id:'qa',service_name:'Cut',staff_name:'QA',business_name:'Example',
  starts_at:'2030-03-31T01:30:00Z',timezone:'Europe/Vienna',status:'confirmed',can_cancel:true,cancellation_window_hours:24
 }}));
 for(const fn of ['booking_rights','manage_visit'])await page.route('**/rpc/'+fn,route=>route.fulfill({json:{}}));
 await page.route('**/rpc/cancel_public_booking',async route=>{
  writes++;await wait;await route.fulfill({json:{within_policy:true}});
 });
 await page.goto('/?view=booking&salon=demo-beauty&lang=de#manage='+token);
 const cancel=page.getByRole('button',{name:'Buchung stornieren',exact:true});
 await expect(cancel).toBeVisible();
 await expect(page.locator('#drawerContent')).toContainText('03:30');
 expect(page.url()).not.toContain(token);
 page.on('dialog',d=>d.accept());
 await page.evaluate(()=>{window.finishedChanges=Promise.all([cancelGuestBooking(),cancelGuestBooking()]);});
 await expect.poll(()=>writes).toBe(1);
 await expect(cancel).toBeDisabled();
 await page.evaluate(()=>openDrawer('<h2>Other</h2>'));
 release();await page.evaluate(()=>window.finishedChanges);
 await expect(page.getByRole('heading',{name:'Other',exact:true})).toBeVisible();
 expect(writes).toBe(1);
});
