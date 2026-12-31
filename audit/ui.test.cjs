const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace(/<script src=[\s\S]*?<\/script>/g,'');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name)}
function setup(url='https://kavelyq.test/?view=booking',sites=false,zone='Europe/Vienna'){
 const errors=[],requests=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
 const dom=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window;
 w.scrollTo=()=>{};w.confirm=()=>true;w.fetch=async(url,opts)=>{const body=opts?.body?JSON.parse(opts.body):{},fn=url.split('/').pop();requests.push({fn,body});let result=null;
 if(url.endsWith("/auth/v1/user"))result={id:"11111111-1111-4111-8111-111111111111"};
 if(url.includes("/rest/v1/business_members?"))result=[];
 if(fn==='get_public_booking_catalog')result={business:{name:'Demo',site_booking:!!sites,calendar_window:sites==="window",timezone:zone},services:[{name:'Classic Cut',public_slug:'classic-cut',price_cents:3600},{name:'Skin Fade',public_slug:'skin-fade',price_cents:4200},{name:'Cut + Beard',public_slug:'cut-beard',price_cents:5200},{name:'Beard Ritual',public_slug:'beard-ritual',price_cents:2800}],staff:[{display_name:'Demo Barber A',public_slug:'demo-barber-a'}]};
 if(fn==='site_availability')result=[{time:'10:00',site:'a',label:'North'},{time:'10:00',site:'b',siteLocal:'2030-01-15 04:00',siteZone:'America/New_York',label:'South <b>One</b>'}];
 if(fn==='booking_rights'&&sites)result={strict:true,withdrawal:true,received:body.p_confirm?'2026-12-26T09:30:00Z':null};
 if(fn==='get_public_availability')result=body.p_date.endsWith('04')?[]:['10:00','15:30','19:00'];
 if(fn==='book_at_site'||fn==='create_public_booking_local_v2')result={booking_id:'test',manage_token:'11111111-1111-4111-8111-111111111111'};
 if(fn==='get_public_booking_manage')result={booking_id:'contract',service_name:'Classic Cut',staff_name:'A',business_name:'Test',starts_at:'2026-10-02T08:00:00Z',timezone:'Europe/Vienna',status:'confirmed',can_cancel:true,cancellation_window_hours:24};
 if(fn==='get_public_manage_availability')result=['10:00','15:30'];
 return {ok:true,status:200,text:async()=>JSON.stringify(result)};};
 w.eval(fs.readFileSync(__dirname+'/../product-core.js','utf8'));w.eval(app+';window.__auditSetupData=(data)=>{ownerSetup=data};window.__auditGuest=()=>state.guestBooking;window.__auditDemo=()=>{ownerDemoMode=true};window.__auditOwner=()=>{ownerDemoMode=false;ownerAccessToken="audit-only";ownerDashboardData={business:{id:"audit",timezone:"Europe/Vienna"},staff:[{id:"s",display_name:"Staff"}],services:[{id:"v",name:"Cut",price_cents:1999}]}}');return {w,dom,errors,requests,q:s=>w.document.querySelector(s),qa:s=>[...w.document.querySelectorAll(s)]};
}
const settle=()=>new Promise(r=>setTimeout(r,30));
(async()=>{
 const t=setup();await settle();assert.equal(t.errors.length,0,t.errors.map(e=>e.message).join('\n'));
 await test('startup and every Owner module renders',async()=>{for(const b of t.qa('[data-module]')){t.w.renderModule(b.dataset.module);assert(t.q('#moduleContent').textContent.length>0)}assert.equal(t.errors.length,0)});
 await test('drawer opens, delegated controls and overlay close',async()=>{t.w.openDrawer('<button data-action="close-drawer">Close</button>');t.q('[data-action="close-drawer"]','#drawer')?.click();assert.equal(t.errors.length,0)});
 await test('service → professional → all available times',async()=>{t.q('[data-service]').click();t.q('[data-barber]').click();await settle();assert.equal(t.qa('.slot-grid [data-time]').length,3);assert(t.qa('.slot-grid [data-time]').some(b=>b.textContent==='19:00'))});
 await test('date selection is honored, empty day does not jump',async()=>{const b=t.qa('.date-strip button')[2];b.click();await settle();t.q('[data-time="15:30"]').click();assert(t.q('#sumTime').textContent.startsWith(b.dataset.date));});
 await test('valid email reaches booking API and duplicate submit is suppressed',async()=>{t.q('#guestName').value='Audit Guest';t.q('#guestEmail').value='audit@example.invalid';t.q('#bookingPolicyConsent').checked=true;t.w.eval('confirmLiveBooking();confirmLiveBooking();');await settle();assert.equal(t.requests.filter(r=>r.fn==='create_public_booking_local_v2').length,1);assert(!t.q('#bookingSuccess').classList.contains('hidden'))});
 await test('a late availability response cannot replace a newer date or trigger a stale move',async()=>{
  await t.w.openGuestBookingManager();await settle();
  const field=t.q('#guestManageDate'),original=t.w.fetch,pending=[];
  t.w.fetch=()=>new Promise(resolve=>pending.push(rows=>resolve({ok:true,text:async()=>JSON.stringify(rows)})));
  try{
   field.value='2037-01-05';const first=t.w.loadGuestManageSlots();
   field.value='2037-01-06';field.dispatchEvent(new t.w.Event('input'));
   const next=t.w.loadGuestManageSlots();
   pending[1](['12:30','25:00','<b>Bad</b>']);await next;
   pending[0](['10:00']);await first;
   const stale=t.q('[data-manage-time]');
   assert.equal(t.qa('[data-manage-time]').length,1);assert.equal(stale.textContent,'12:30');
   field.value='2037-01-07';field.dispatchEvent(new t.w.Event('input'));
   stale.click();assert.equal(t.qa('[data-manage-time]').length,0);assert.equal(pending.length,2);
  }finally{t.w.fetch=original;t.w.closeDrawer();}
 });
 async function waitForManager(x){
  for(let i=0;i<60&&!x.q('#guestManageDate');i++)await settle();
  assert(x.q('#guestManageDate'),'manager did not open');
 }
 await test('German management keeps language in private links',async()=>{
  const x=setup('https://kavelyq.test/?view=booking&lang=de#manage=11111111-1111-4111-8111-111111111111');
  await waitForManager(x);
  assert.equal(x.q('[data-action="guest-self-cancel"]').textContent,'Buchung stornieren');
  assert.match(x.w.guestManageUrl('example'),/lang=de#manage=example/);
  assert.equal(x.w.location.hash,'');
  x.w.close();
 });
 await test('late management reads cannot overwrite another drawer',async()=>{
  const x=setup('https://kavelyq.test/?view=booking#manage=11111111-1111-4111-8111-111111111111');
  await waitForManager(x);let release;
  const original=x.w.fetch;
  x.w.fetch=(...args)=>new Promise(resolve=>release=()=>resolve(original(...args)));
  const late=x.w.openGuestBookingManager();
  x.w.openDrawer('<h2>Other</h2>');release();await late;
  assert.equal(x.q('#drawerContent h2').textContent,'Other');x.w.close();
 });
 await test('cancellation serializes writes and never closes a replacement drawer',async()=>{
  const x=setup('https://kavelyq.test/?view=booking#manage=11111111-1111-4111-8111-111111111111');
  await waitForManager(x);let release,writes=0;
  x.w.fetch=()=>new Promise(resolve=>{writes++;release=()=>resolve({ok:true,text:async()=>'{"within_policy":true}'})});
  const first=x.w.cancelGuestBooking();await x.w.cancelGuestBooking();
  assert.equal(writes,1);assert(x.q('#guestManageDate').disabled);
  x.w.openDrawer('<h2>Other</h2>');release();await first;
  assert.equal(x.q('#drawerContent h2').textContent,'Other');x.w.close();
 });
 await test('strict policy arriving during a failed reschedule stays locked',async()=>{
  const x=setup('https://kavelyq.test/?view=booking#manage=11111111-1111-4111-8111-111111111111');
  await waitForManager(x);await x.w.loadGuestManageSlots();
  let fail;
  x.w.fetch=u=>u.endsWith('/booking_rights')?Promise.resolve({ok:true,text:async()=>'{"strict":true}'}):new Promise((_,reject)=>fail=reject);
  const move=x.q('[data-manage-time]').onclick();
  await x.w.guestRights('11111111-1111-4111-8111-111111111111',{within_policy:false});
  fail(Error('offline'));await move;
  assert(x.q('[data-action="guest-self-cancel"]').disabled);x.w.close();
 });
 await test('manage booking → availability → reschedule',async()=>{t.q('[data-action="manage-guest-booking"]').click();await settle();assert(t.q('#guestManageDate'));t.q('#guestManageDate').value='2026-10-03';await t.w.eval('loadGuestManageSlots()');assert.equal(t.qa('[data-manage-time]').length,2);t.q('[data-manage-time]').click();await settle();assert(t.requests.some(r=>r.fn==='reschedule_public_booking_local'));assert(t.q('#sumTime').textContent.includes('2026-10-03'))});
 await test('manage booking → cancellation',async()=>{await t.w.eval('cancelGuestBooking()');assert(t.requests.some(r=>r.fn==='cancel_public_booking'));assert.equal(t.q('#bookingSuccess h2').textContent,'Booking cancelled.');t.w.applyGuestLanguage();assert.equal(t.q('#bookingSuccess h2').textContent,'Booking cancelled.')});
 await test('invalid inputs never submit',async()=>{const x=setup();await settle();x.q("[data-service]").click();x.q("[data-barber]").click();await settle();x.q("[data-time]").click();x.q('#guestName').value='X';x.q('#guestEmail').value='bad';await x.w.eval('confirmLiveBooking()');assert.equal(x.requests.filter(r=>r.fn.startsWith('create_')).length,0);x.dom.window.close()});
 await test('exact euro cents, invalid and extreme prices, timezone DST',async()=>{assert.equal(t.w.eval('eurosToCents("19.99")'),1999);assert.equal(t.w.eval('eurosToCents("1,10")'),110);for(const v of ['-1','NaN','1.999','Infinity','999999999999999999'])assert.equal(t.w.eval(`eurosToCents(${JSON.stringify(v)})`),null);assert.equal(t.w.eval('formatDateTimeLocalInZone("2026-10-25T01:30:00Z","Europe/Vienna")'),'2026-10-25T02:30')});
 await test('runtime errors absent after workflows',async()=>assert.equal(t.errors.length,0,t.errors.map(e=>e.message).join('\n')));
 await test('Owner failed save keeps modal open and shows error',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.fetch=async()=>({ok:false,status:400,text:async()=> 'SLOT_ALREADY_BOOKED'});x.w.ownerBookingModal('create');x.q('#liveCustomer').value='QA Guest';x.q('#liveStart').value='2026-10-02T10:00';x.q('#liveSave').click();await settle();assert(x.q('.live-booking-modal'));assert(x.q('#liveBookingStatus').textContent.includes('already booked'));x.dom.window.close()});
 await test('search, CRM filter, calendar week and all enabled controls have handlers',async()=>{for(const b of t.qa('[data-module]')){t.w.renderModule(b.dataset.module);for(const button of t.qa('#moduleContent button')){assert(button.disabled||button.onclick||Object.keys(button.dataset).some(k=>['action','go','module','coreTab','sim','tip'].includes(k)),button.textContent+' has no handler')}}t.w.renderModule('customers');t.q('.list-search input').value='Customer B';t.q('.list-search input').dispatchEvent(new t.w.Event('input'));assert.equal(t.qa('.client-row:not(.hidden)').length,1);t.w.renderModule('calendar');t.qa('.filters button').find(b=>b.textContent==='Week').click();assert(t.q('#drawerContent').textContent.includes('Week overview'));t.q('.head-actions .search').click();assert(t.q('#workspaceSearch'));assert.equal(t.errors.length,0)});
 await test('Settings switches toggle, persist and expose keyboard semantics',async()=>{t.w.__auditDemo();t.w.renderModule('settings');const b=t.q('.setting-card button.toggle');assert.equal(b.getAttribute('role'),'switch');assert.equal(b.getAttribute('aria-checked'),'true');b.click();assert.equal(b.getAttribute('aria-checked'),'false');t.w.renderModule('home');t.w.renderModule('settings');assert.equal(t.q('.setting-card button.toggle').getAttribute('aria-checked'),'false');assert.equal(Object.keys(t.w.localStorage).map(k=>{try{return JSON.parse(t.w.localStorage.getItem(k))}catch{return null}}).find(v=>v?.demoSettings).demoSettings[0],false)});
 await test('new business onboarding selects industry and updates examples',async()=>{
  const x=setup();await settle();x.w.openBusinessSetup();
  const kind=x.q('#setupIndustry');assert(kind);
  assert.equal(kind.options.length,5);
  kind.value='beauty';kind.dispatchEvent(new x.w.Event('change'));
  assert.equal(x.q('#setupService').placeholder,'Makeup session');
  assert.equal(x.q('#setupStaff').placeholder,'Artist name');
  assert.equal(x.q('#setupIndustry').value,'beauty');
  x.dom.window.close();
 });
 await test('Apple and Google controls explain unavailable sign-in without sending requests',async()=>{const before=t.requests.length;const b=t.q('[data-action="guest-auth-info"]');assert(!b.disabled);b.click();assert(t.q('#drawerContent').textContent.includes('not connected yet'));assert.equal(t.requests.length,before)});
 await test('malformed booking response never shows confirmation',async()=>{const x=setup();await settle();x.q('[data-service]').click();x.q('[data-barber]').click();await settle();x.q('[data-time]').click();x.q('#guestName').value='Test Guest';x.q('#guestEmail').value='test@example.invalid';x.q('#bookingPolicyConsent').checked=true;const old=x.w.fetch;x.w.fetch=async(u,o)=>u.endsWith('/create_public_booking_local_v2')?{ok:true,status:200,text:async()=> '{}'}:old(u,o);await x.w.confirmLiveBooking();assert(x.q('#bookingSuccess').classList.contains('hidden'));assert(!x.w.__auditGuest());x.dom.window.close()});
 await test('missing backend catalog fails closed',async()=>{const x=setup();await settle();x.w.fetch=async()=>({ok:true,status:200,text:async()=> 'null'});await x.w.loadBookingCatalog();assert(x.q('[data-service]').disabled);assert(x.q('#bookNext').disabled);assert(x.q('#bookingBackendStatus').textContent.includes('temporarily unavailable'));x.dom.window.close()});
 await test('guest personal data stays out of persistent local storage',async()=>{t.w.eval('saveDemoState()');const data=Object.values(t.w.localStorage).join(' ');assert(!data.includes('audit@example.invalid'));assert(!data.includes('manageToken'));assert(!data.includes('Audit Guest'));assert(Object.keys(t.w.sessionStorage).some(k=>k.startsWith('kavelyq-guest:')))});
 await test('live owner views contain real records without demo revenue',async()=>{const x=setup();await settle();x.w.__auditOwner();for(const id of ['home','calendar','customers','staff','settings','operator','money','impact']){x.w.renderModule(id);assert(!x.q('#moduleContent').textContent.includes('€25,000'));assert(x.q('#moduleContent').textContent.includes('LIVE WORKSPACE'));}x.w.renderModule('calendar');x.q('[data-calendar-view="month"]').click();assert.equal(x.q('[data-calendar-view="month"]').getAttribute('aria-pressed'),'true');x.w.renderModule('settings');x.q('#migrationPreview').click();assert(x.q('#migrationFile'));assert.equal(x.errors.length,0);x.dom.window.close()});
 await test('drawer focus returns and keyboard Tab stays inside dialog',async()=>{const source=t.q('.head-actions .search');source.focus();source.click();const buttons=t.qa('#drawer button');const first=buttons[0],last=buttons[buttons.length-1];last.focus();last.dispatchEvent(new t.w.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert.equal(t.w.document.activeElement,first);t.w.closeDrawer();assert.equal(t.w.document.activeElement,source)});
 await test('expired access token refreshes once and retries protected RPC',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.sessionStorage.setItem('kavelyq-owner-refresh','refresh-test');let calls=0,refreshes=0;x.w.fetch=async(u)=>{if(u.includes('grant_type=refresh_token')){refreshes++;return {ok:true,status:200,text:async()=>JSON.stringify({access_token:'rotated-access',refresh_token:'rotated-refresh'})}}calls++;return calls===1?{ok:false,status:401,text:async()=> '{}'}:{ok:true,status:200,text:async()=> JSON.stringify({ok:true})}};const r=await x.w.ownerRpc('test_protected',{});assert(r.ok);assert.equal(refreshes,1);assert.equal(calls,2);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-refresh'),'rotated-refresh');x.dom.window.close()});
 await test('branding editor saves validated business configuration',async()=>{const x=setup();await settle();x.w.__auditOwner();let saved=null;x.w.fetch=async(u,o)=>{const body=JSON.parse(o.body);if(u.endsWith('/owner_save_branding'))saved=body.p_config;return {ok:true,status:200,text:async()=>JSON.stringify(u.endsWith('/owner_save_branding')?body.p_config:{})}};await x.w.openBrandingEditor();x.q('#brandAccent').value='#000000';x.q('#brandDescription').value='QA Studio';x.q('#brandSave').click();await settle();assert.equal(saved.description,'QA Studio');assert(x.q('#brandStatus').textContent.includes('saved'));x.dom.window.close()});
 await test('authorised CSV requires database preview before import commit',async()=>{const x=setup();await settle();x.w.__auditOwner();const calls=[];x.w.refreshOwnerLive=async()=>{};x.w.fetch=async(u,o)=>{const b=JSON.parse(o.body);calls.push(b);return {ok:true,status:200,text:async()=>JSON.stringify({preview:b.p_preview,rows:1,errors:[],inserted:b.p_preview?0:1})}};x.w.openMigrationPreview();const input=x.q('#migrationFile');Object.defineProperty(input,'files',{value:[{size:60,text:async()=> 'name,email\nQA Import,qa@example.invalid'}]});await input.onchange({target:input});assert(!x.q('#migrationValidate').disabled);assert(x.q('#migrationCommit').disabled);await x.q('#migrationValidate').onclick();assert(!x.q('#migrationCommit').disabled);await x.q('#migrationCommit').onclick();assert.deepEqual(calls.map(b=>b.p_preview),[true,false]);assert(x.q('#migrationResults').textContent.includes('1 records imported'));x.dom.window.close()});
 await test('waitlist saves through API and displays private withdrawal link',async()=>{const x=setup();await settle();x.q('[data-service]').click();const old=x.w.fetch;x.w.fetch=async(u,o)=>u.endsWith('/join_public_waitlist')?{ok:true,status:200,text:async()=>JSON.stringify({id:'qa',manage_token:'11111111-1111-4111-8111-111111111111'})}:old(u,o);x.w.openPublicWaitlist();x.q('#waitName').value='QA Waitlist';x.q('#waitPhone').value='+430000000909';x.q('#waitConsent').checked=true;await x.q('#waitSubmit').onclick();assert(x.q('#waitResult a').href.includes('withdraw_waitlist='));assert(x.q('#waitResult').textContent.includes('No message has been sent'));x.dom.window.close()});
 await test('operator review shows recorded forecast and requires separate approval',async()=>{const x=setup();await settle();x.w.__auditOwner();const calls=[];x.w.fetch=async(u,o)=>{calls.push(u.split('/').pop());return {ok:true,status:200,text:async()=>JSON.stringify({forecast:{method:'Recorded service pace',estimate_cents:25000,confidence:'Low',completed_samples:2},overdue_customers:[{id:'qa',name:'QA',consent:false}],waitlist:[],drafts:[{id:'draft',kind:'rebooking',status:'prepared'}]})}};await x.w.openIntelligenceReview();assert(x.q('#drawerContent').textContent.includes('Marketing permission absent'));assert(x.q('[data-approve-draft]'));assert.deepEqual(calls,['owner_intelligence_snapshot']);x.dom.window.close()});
 await test('magic-link requests carry correct callback query and preserve onboarding intent',async()=>{const x=setup('https://kavelyq.test/?view=hq');await settle();const calls=[];x.q('#ownerEmail').value='qa@example.invalid';x.w.fetch=async(u,o)=>{calls.push({url:u,body:JSON.parse(o.body)});return {ok:true,status:200,text:async()=> '{}'}};await x.w.startOwnerTrial();await x.w.sendOwnerMagicLink();assert.equal(new URL(calls[0].url).searchParams.get('redirect_to'),'https://kavelyq.test/?new_business=1');assert.equal(new URL(calls[1].url).searchParams.get('redirect_to'),'https://kavelyq.test/?view=hq');assert.equal(calls[0].body.create_user,true);assert.equal(calls[1].body.create_user,false);assert(!('email_redirect_to' in calls[0].body));x.dom.window.close()});
 await test('business setup supports cancellation and rejects invalid fields before network',async()=>{const x=setup();await settle();x.w.openBusinessSetup();const before=x.requests.length;await x.q('#setupCreate').onclick();assert.equal(x.requests.length,before);assert(x.q('#setupStatus').textContent.includes('Check names'));x.q('[aria-label="Close business setup"]').click();assert(!x.q('#setupCreate'));x.dom.window.close()});
 await test('notification status uses backend counters and never claims delivery',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.fetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify({delivery_enabled:false,pending:2,failed:1,processing:0,monitoring_note:'Provider verification required.'})});x.w.renderModule('settings');await x.q('#deliveryStatus').onclick();assert(x.q('#deliveryStatusResult').textContent.includes('Delivery disabled'));assert(x.q('#deliveryStatusResult').textContent.includes('Failed: 1'));x.dom.window.close()});
 await test('staff time off submits local timestamps and explains booking conflicts',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.__auditSetupData({staff:[{id:"s",name:"QA Professional",active:true}],services:[],staff_services:[],working_hours:[],time_off:[]});const calls=[];x.w.fetch=async(u,o)=>{calls.push({url:u,body:JSON.parse(o.body)});return {ok:false,status:400,text:async()=> 'TIME_OFF_CONFLICTS_WITH_BOOKING'}};x.w.openLiveSetup();x.q('[data-off-start]').value='2026-10-24T10:00';x.q('[data-off-end]').value='2026-10-24T11:00';x.q('[data-action="add-live-timeoff"]').click();await settle();assert(calls[0].url.endsWith('/owner_add_time_off_local'));assert.equal(calls[0].body.p_starts_local,'2026-10-24T10:00');assert(x.q('#toastText').textContent.includes('appointment already'));assert(x.q('[aria-label="Time off starts in business timezone"]'));x.dom.window.close()});
 await test('valid onboarding accepts the persisted business_id contract and suppresses duplicate submits',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.showOwnerApp=async()=>{};const calls=[];x.w.fetch=async(u,o)=>{calls.push(JSON.parse(o.body));await new Promise(r=>setTimeout(r,15));return {ok:true,status:200,text:async()=>JSON.stringify({business_id:'11111111-1111-4111-8111-111111111111',public_slug:'qa-studio'})}};x.w.openBusinessSetup();x.q('#setupBusiness').value='QA Studio';x.q('#setupSlug').value='qa-studio';x.q('#setupStaff').value='QA Professional';x.q('#setupService').value='QA Service';const save=x.q('#setupCreate');save.click();save.click();await settle();assert.equal(calls.length,1);assert(!x.q('#setupCreate'));assert(x.q('#toastTitle').textContent.includes('workspace created'));x.dom.window.close()});

 await test('logout cannot be undone by an in-flight refresh response',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.sessionStorage.setItem('kavelyq-owner-refresh','old-refresh');let respond;x.w.fetch=async(u)=>{if(u.includes('/auth/v1/token'))return new Promise(r=>respond=r);return {ok:true,status:204,text:async()=>''}};const pending=x.w.refreshOwnerSession();x.w.ownerSignOut();respond({ok:true,status:200,text:async()=>JSON.stringify({access_token:'late-access',refresh_token:'late-refresh'})});assert.equal(await pending,false);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),null);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-refresh'),null);assert(x.q('#ownerAppShell').classList.contains('hidden'));x.dom.window.close()});

 await test('operator treats decisions as text and sign-out discards wallet downloads and snapshots',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  const marker='<img src=x>';
  x.w.fetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify({signals:{customers:marker},decisions:[{kind:marker,reason:marker,status:marker}]})});
  assert(await x.w.loadLiveOperator());
  x.w.openDrawer(x.w.liveOperatorBanner()+'<a download="test.csv">Private report</a>');
  assert(!x.q('#drawerContent img'));assert(x.q('#drawerContent').textContent.includes(marker));
  x.w.ownerSignOut();await settle();
  assert.equal(x.q('#drawerContent').textContent,'');assert.equal(x.w.liveOperatorBanner(),'');
  x.w.close();
 });
 await test('logout rejects stale owner RPC responses and clears rendered customer data',async()=>{const x=setup();await settle();x.w.__auditOwner();x.q('#moduleContent').textContent='Private QA customer';let respond;x.w.fetch=async(u)=>u.includes('/rest/')?new Promise(r=>respond=r):{ok:true,status:204};const pending=x.w.ownerRpc('owner_dashboard');x.w.ownerSignOut();respond({ok:true,status:200,text:async()=>JSON.stringify({business:{name:'Late tenant'}})});await assert.rejects(pending,/SESSION_CHANGED/);assert.equal(x.q('#moduleContent').textContent,'');assert(x.q('#ownerAppShell').classList.contains('hidden'));x.dom.window.close()});
 await test('failed refresh removes tokens and closes owner forms',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.sessionStorage.setItem('kavelyq-owner-refresh','expired-refresh');x.w.sessionStorage.setItem('kavelyq-owner-token','expired-access');x.w.openBusinessSetup();x.w.fetch=async()=>({ok:false,status:400,text:async()=>'{"error":"invalid_grant"}'});assert.equal(await x.w.refreshOwnerSession(),false);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-refresh'),null);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),null);assert(!x.q('#setupCreate'));assert(x.q('#ownerAuthStatus').textContent.includes('Session expired'));x.dom.window.close()});
 await test('concurrent expired requests share one token refresh',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.sessionStorage.setItem('kavelyq-owner-refresh','refresh');let count=0;x.w.fetch=async()=>{count++;await settle();return {ok:true,status:200,text:async()=>'{"access_token":"renewed","refresh_token":"rotated"}'}};assert.deepEqual(await Promise.all([x.w.refreshOwnerSession(),x.w.refreshOwnerSession(),x.w.refreshOwnerSession()]),[true,true,true]);assert.equal(count,1);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-refresh'),'rotated');x.dom.window.close()});
 await test('incomplete authentication callback cannot reuse an older refresh token',async()=>{const x=setup();await settle();x.w.sessionStorage.setItem('kavelyq-owner-refresh','other-account');x.w.history.replaceState(null,'','/?view=hq#access_token=incomplete');assert.equal(x.w.parseAuthHash(),false);assert.equal(x.w.location.hash,'');assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-refresh'),null);assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),null);x.dom.window.close()});
 await test('expired magic-link callback is scrubbed and fails closed',async()=>{const x=setup('https://kavelyq.test/?view=hq#error=access_denied&error_code=otp_expired&error_description=Sensitive');await settle();assert.equal(x.w.location.hash,'');assert(x.q('#ownerAuthStatus').textContent.includes('invalid or expired'));assert(x.q('#ownerAppShell').classList.contains('hidden'));x.dom.window.close()});
 await test('failed server logout is distinguished from local sign-out',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.fetch=async()=>({ok:false,status:503});x.w.ownerSignOut();await settle();assert(x.q('#ownerAuthStatus').textContent.includes('Server sign-out could not be confirmed'));assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),null);x.dom.window.close()});

 await test('onboarding callback opens above the sales entry and preserves its intent',async()=>{const x=setup('https://kavelyq.test/?new_business=1#access_token=synthetic&refresh_token=synthetic-refresh');await settle();assert(x.q('#salesEntry').classList.contains('hidden'));assert(!x.q('#hq').classList.contains('hidden'));assert(x.q('#setupCreate'));assert.equal(new URL(x.w.location.href).searchParams.get('new_business'),'1');x.dom.window.close()});

 await test('setup changes immediately refresh appointment staff and service options',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.renderModule('settings');x.w.fetch=async(u)=>({ok:true,status:200,text:async()=>JSON.stringify(u.endsWith('/owner_setup_snapshot')?{staff:[{id:'s',name:'Existing',active:true},{id:'s2',name:'New',active:true}],services:[],staff_services:[],working_hours:[],time_off:[]}:{business:{id:'audit',timezone:'Europe/London'},staff:[{id:'s',display_name:'Existing'},{id:'s2',display_name:'New'}],services:[{id:'v',name:'Old',price_cents:1000},{id:'v2',name:'New service',price_cents:2000}],bookings:[]})});await x.w.reloadLiveSetup();x.w.ownerBookingModal('create');assert.equal(x.q('#liveStaff').options.length,2);assert.equal(x.q('#liveService').options.length,2);x.dom.window.close()});

 await test('Owner appointment editor traps focus and closes with Escape',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.ownerBookingModal('create');assert(x.q('[role=dialog][aria-label="Appointment editor"]'));const last=x.q('#liveSave');last.focus();last.dispatchEvent(new x.w.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert.equal(x.w.document.activeElement,x.q('[aria-label="Close appointment editor"]'));x.w.document.activeElement.dispatchEvent(new x.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(!x.q('.live-booking-modal'));x.dom.window.close()});
 await test('blank live appointment cannot create a prefilled demo customer',async()=>{const x=setup();await settle();x.w.__auditOwner();let calls=0;x.w.fetch=async()=>{calls++;throw Error('Unexpected save')};x.w.ownerBookingModal('create');assert.equal(x.q('#liveCustomer').value,'');x.q('#liveSave').click();await settle();assert.equal(calls,0);assert(x.q('#liveBookingStatus').textContent.includes('customer name'));x.dom.window.close()});

 await test('live calendar appointment controls stay enabled after generic bindings',async()=>{const x=setup();await settle();x.w.__auditOwner();const booking={id:'qa-booking',starts_at:new Date().toISOString(),customer:'QA Guest',service:'Cut',staff:'Staff',status:'confirmed'};x.w.fetch=async(u)=>({ok:true,status:200,text:async()=>JSON.stringify(u.endsWith('/owner_calendar_range')?[booking]:{business:{id:'audit',timezone:'Europe/Vienna'},staff:[{id:'s',display_name:'Staff'}],services:[{id:'v',name:'Cut',price_cents:1000}],bookings:[booking]})});await x.w.loadOwnerDashboard();x.w.renderModule('calendar');await settle();const button=x.q('[data-live-booking-id="qa-booking"]');assert(button);assert.equal(button.disabled,false);button.click();assert(x.q('#liveMove'));x.dom.window.close()});
 await test('setup save locks edits until the refreshed snapshot is rendered',async()=>{const x=setup();await settle();x.w.__auditOwner();const snapshot={staff:[{id:'s',name:'Staff',active:true}],services:[],staff_services:[],working_hours:[{staff_id:'s',weekday:1,start_time:'09:00:00',end_time:'18:00:00'}],time_off:[]};x.w.__auditSetupData(snapshot);x.w.openLiveSetup();let release;const pending=new Promise(r=>release=r);const calls=[];x.w.fetch=async(u,o)=>{const body=JSON.parse(o.body);calls.push({u,body});if(u.endsWith('/owner_update_staff'))await pending;if(u.endsWith('/owner_set_staff_week_hours'))snapshot.working_hours[0].start_time=body.p_days.find(d=>d.weekday===1).start+':00';return {ok:true,status:200,text:async()=>JSON.stringify(u.endsWith('/owner_setup_snapshot')?snapshot:u.endsWith('/owner_dashboard')?{business:{id:'audit',timezone:'Europe/London'},staff:[],services:[],bookings:[]}:true)}};x.q('[data-action="save-live-staff"]').click();assert(x.q('[data-live-start]').disabled);assert(x.q('[data-action="save-live-hours"]').disabled);release();await settle();assert(!x.q('[data-live-start]').disabled);x.q('[data-live-start="s|1"]').value='10:00';x.q('[data-action="save-live-hours"]').click();await settle();const request=calls.find(c=>c.u.endsWith('/owner_set_staff_week_hours'));assert.equal(request.body.p_days.find(d=>d.weekday===1).start,'10:00');assert.equal(x.q('[data-live-start="s|1"]').value,'10:00');x.dom.window.close()});
 await test('scrollable performance report is keyboard focusable and labelled',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.fetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify({staff:[{name:'QA Staff',total:1,completed:1,completed_value_cents:1000,cancelled:0,no_shows:0}],services:[],repeat_customers:0,visiting_customers:1})});x.w.renderModule('home');await settle();const region=x.q('[role="region"][aria-label="Performance report"]');assert(region);assert.equal(region.tabIndex,0);region.focus();assert.equal(x.w.document.activeElement,region);x.dom.window.close()});
 await test('root callback enters verified onboarding without a query or prior browser storage',async()=>{const x=setup('https://kavelyq.test/#access_token=fixture&refresh_token=fixture');await settle();assert(x.q('#salesEntry').classList.contains('hidden'));assert(x.q('#ownerAuthStatus').textContent.includes('Sign-in verified'));assert(x.q('#setupCreate'));assert(x.q('#ownerAppShell').classList.contains('hidden'));assert.equal(x.w.location.hash,'');x.dom.window.close()});
 await test('PKCE code without a verifier fails closed and removes callback secrets',async()=>{const x=setup('https://kavelyq.test/?code=synthetic&next=https://example.invalid');await settle();assert(x.q('#salesEntry').classList.contains('hidden'));assert(x.q('#ownerAuthStatus').textContent.includes('fresh secure link'));assert(!x.q('#setupCreate'));assert.equal(new URL(x.w.location.href).searchParams.has('code'),false);assert.equal(new URL(x.w.location.href).searchParams.has('next'),false);x.dom.window.close()});
 await test('unverified token cannot open onboarding even with new_business intent',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.fetch=async()=>({ok:false,status:401,text:async()=>'{"error":"invalid token"}'});await x.w.resumeOwnerSignIn();assert(!x.q('#setupCreate'));assert(x.q('#ownerAppShell').classList.contains('hidden'));assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),null);x.dom.window.close()});
 await test('identity verification refreshes a 403 invalid JWT before membership lookup',async()=>{const x=setup();await settle();x.w.__auditOwner();x.w.sessionStorage.setItem('kavelyq-owner-refresh','synthetic-refresh');let userCalls=0,refreshCalls=0;x.w.fetch=async(u)=>{if(u.endsWith('/user'))return ++userCalls===1?{ok:false,status:403,text:async()=>'{}'}:{ok:true,status:200,text:async()=>'{"id":"11111111-1111-4111-8111-111111111111"}'};if(u.includes('grant_type=refresh_token')){refreshCalls++;return {ok:true,status:200,text:async()=>'{"access_token":"new-synthetic","refresh_token":"rotated-synthetic"}'}}return {ok:true,status:200,text:async()=>'[]'}};await x.w.resumeOwnerSignIn();assert.equal(refreshCalls,1);assert.equal(userCalls,2);assert(x.q('#setupCreate'));assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),'new-synthetic');x.dom.window.close()});
 await test('sign out during held identity verification cannot restore onboarding or tokens',async()=>{const x=setup();await settle();x.w.__auditOwner();let release;x.w.fetch=async(u)=>u.endsWith('/user')?new Promise(r=>release=()=>r({ok:true,status:200,text:async()=>'{"id":"11111111-1111-4111-8111-111111111111"}'})):{ok:true,status:204,text:async()=>''};const pending=x.w.resumeOwnerSignIn();assert(!x.q('#ownerAuthCancel').classList.contains('hidden'));x.q('#ownerAuthCancel').click();release();await pending;assert(!x.q('#setupCreate'));assert(x.q('#ownerAuthCancel').classList.contains('hidden'));assert.equal(x.w.sessionStorage.getItem('kavelyq-owner-token'),null);x.dom.window.close()});
 await test('Owner callbacks discard guest-management and navigation query parameters',async()=>{const x=setup('https://kavelyq.test/?view=booking&manage=11111111-1111-4111-8111-111111111111&next=https://example.invalid#access_token=fixture&refresh_token=fixture');await settle();assert.equal(new URL(x.w.location.href).searchParams.has('manage'),false);assert.equal(new URL(x.w.location.href).searchParams.has('next'),false);assert(!x.q('#hq').classList.contains('hidden'));assert(x.q('#setupCreate'));x.dom.window.close()});
 await test('configured business legal links are visible without activating drafts or unsafe URL schemes',async()=>{const x=setup();await settle();assert(x.q('#bookingLegalLinks').hidden);x.w.renderBookingLegalLinks({privacy_url:'https://example.invalid/privacy',terms_url:'https://example.invalid/terms'});const links=x.qa('#bookingLegalLinks a');assert.equal(links.length,2);assert.equal(links[0].textContent,'Privacy policy');assert.equal(links[0].rel,'noopener noreferrer');assert.equal(links[0].target,'_blank');for(const value of ['javascript:alert(1)','data:text/html,test','http://example.invalid','https://user:password@example.invalid','/docs/launch/LEGAL_DRAFTS.md']){x.w.renderBookingLegalLinks({privacy_url:value});assert.equal(x.qa('#bookingLegalLinks a').length,0);assert(x.q('#bookingLegalLinks').hidden);}x.dom.window.close();});
 await test('supplier projections use exact line cents, include open-order warnings and fail closed',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  const a={id:'a',supplier:'<img>',days:3,order:'one',cost:199,value:1200,suggested:1.5};
  const b={...a,id:'b',days:4,order:null,cost:10,suggested:0.05};
  const html=x.w.purchaseReview([a,b]);
  assert.match(html,/€3\.00/);assert.match(html,/&lt;img&gt;.*2 items.*4 days.*1 with an open order/);
  assert(!html.includes('<img>'));
  for(const rows of [[a,a],[{...a,value:1e17}],[{...a,suggested:0.0001}],[{...b,cost:-1}]]){
   assert.match(x.w.purchaseReview(rows),/Check stock/);
  }
  assert.match(x.w.purchaseReview([{...b,cost:0}]),/Zero-cost lines to check 1/);
  const rows=Array.from({length:5000},(_,i)=>({...a,id:String(i),supplier:'supplier '+i%50}));
  assert.match(x.w.purchaseReview(rows),/14,950\.00/);
  x.w.close();
 });
 await test('owner calculator retains exact cents above the safe integer range and switches to German',async()=>{
  const x=setup();await settle();x.w.__auditOwner();x.w.renderModule('simulator');
  const [a,b]=x.qa('.pilot-tool input');
  a.value=9999999;b.value=9999999.99;b.dispatchEvent(new x.w.Event('input',{bubbles:true}));
  assert(x.q('.pilot-tool output').textContent.includes('99,999,989,900,000.01'),x.q('.pilot-tool output').textContent);
  x.w.history.replaceState(null,'','/?lang=de');
  x.w.renderModule('inventory');const inputs=x.qa('.pilot-tool input');
  inputs[0].value=0.1;inputs[1].value=0.111;inputs[1].dispatchEvent(new x.w.Event('input',{bubbles:true}));
  assert.match(x.q('.pilot-tool output').textContent,/Nachzubestellende Menge · 0,011/);
  x.w.close();
 });
 await test('all live pages have active navigation and recorded or local tools',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  const tabs=x.qa('#sideNav [data-module]');assert.equal(tabs.length,18);
  for(const tab of tabs){
   x.w.renderModule(tab.dataset.module);
   assert(tab.classList.contains('active'),tab.dataset.module);
   const body=x.q('#moduleContent').textContent;
   assert(body.includes('LIVE WORKSPACE')&&!body.includes('not connected to live data'),tab.dataset.module);
  }
  for(const [id,a,b,expected] of [['inventory',3,10,'replenish: 7'],['goals',100,30,'needed: 4'],['simulator',3,30,'90']]){
   x.w.renderModule(id);const inputs=x.qa('.pilot-tool input');
   inputs[0].value=a;inputs[1].value=b;inputs[1].dispatchEvent(new x.w.Event('input',{bubbles:true}));
   assert(x.q('.pilot-tool output').textContent.includes(expected));
  }
  x.dom.window.close();
 });
 await test('UTC+14 calendar keeps local weekday and number on one date',async()=>{
  const x=setup(undefined,true,'Pacific/Kiritimati');await settle();
  const buttons=x.qa('.date-strip button');assert(buttons.length);
  for(const button of buttons){
   const date=button.dataset.date;
   assert.equal(button.querySelector('b').textContent,date.slice(-2));
   const days=['en-GB','de-AT'].map(locale=>new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(date+'T00:00Z')).toUpperCase());
   assert(days.includes(button.querySelector('small').textContent));
  }
  x.w.close();
 });
 await test('availability bounds fanout and discards detached slot clicks',async()=>{
  const x=setup(undefined,true);await settle();
  const original=x.w.fetch;
  let active=0,peak=0;
  x.w.fetch=async(u,o)=>{
   if(!u.endsWith('/site_availability'))return original(u,o);
   peak=Math.max(peak,++active);
   await Promise.resolve();active--;return original(u,o);
  };
  x.q('[data-service]').click();x.q('[data-barber]').click();await settle();
  assert(peak>0&&peak<=4);
  const old=x.q('.slot-grid [data-time]');
  x.qa('.date-strip button')[1].click();old.click();await settle();
  assert.equal(x.q('#sumTime').textContent,'—');
  assert(!old.isConnected);x.w.close();
 });
 await test('owner allocation pages reject duplicates, tenant changes, unsafe CSV and stale sessions',async()=>{
  const x=setup();await settle();
  const data=Array.from({length:401},(_,i)=>({id:String(i),created:'2037-01-01T10:00:00Z',kind:'balance',cents:100,tax_cents:17,tax_bps:2000,document:{number:'TEST-'+i,allocation:{staff:'s',primaryCents:9,assistantCents:3,rateBps:1200,shareBps:2500}}}));
  const page=async p=>{
   const offset=p.p_last===null?0:Number(p.p_last)+1;
   return {business:'a',rows:data.slice(offset,offset+201)};
  };
  const rows=await x.w.sandboxBook(page,()=>true,'a');
  assert.equal(rows.length,401);
  assert.equal(x.w.allocationCsv(rows).split('\r\n').length,402);
  assert.equal(x.w.compareTestStatement(rows,rows.map(r=>r.document.number+';100').join('\n'),10000).missing.length,0);
  await assert.rejects(x.w.sandboxBook(page,()=>true,'b'),/scope/);
  await assert.rejects(x.w.sandboxBook(page,()=>false,'a'),/expired/);
  await assert.rejects(x.w.sandboxBook(()=>page({p_last:null}),()=>true,'a'),/invalid/);
  rows[0].document.number='=unsafe';assert.throws(()=>x.w.allocationCsv(rows),/cell/);x.w.close();
 });
 await test('batch shares the five-day strip and local midnight submits the matching business day',async()=>{
  const x=setup(undefined,'window');await settle();
  const prior=x.w.fetch,queries=[];
  x.w.fetch=async(u,o)=>{
   if(!u.endsWith('/calendar_window'))return prior(u,o);
   const p=JSON.parse(o.body);queries.push(p);
   return {ok:true,text:async()=>JSON.stringify([{businessDay:p.p_local?'2037-01-05':p.p_date,time:'23:30',siteLocal:'2037-01-06 07:30',siteZone:'Asia/Tokyo',site:'east',label:'East',cents:4400}])};
  };
  x.q('[data-service]').click();x.q('[data-barber]').click();await settle();
  const count=queries.length;assert(count>0&&count<=4);
  x.qa('.date-strip button')[1].click();await settle();assert.equal(queries.length,count);
  const day=x.q('#siteDate');day.value='2037-01-06';day.dispatchEvent(new x.w.Event('change'));await settle();
  assert.equal(queries.length,2*count);
  const slot=x.q('.slot-grid [data-time]');assert.match(slot.textContent,/07:30 Asia/);slot.click();
  assert.match(x.q('#sumTime').textContent,/2037-01-05.*23:30.*2037-01-06/);
  x.q('#guestName').value='Audit Guest';x.q('#guestEmail').value='audit@example.invalid';x.q('#bookingPolicyConsent').checked=true;
  await x.w.confirmLiveBooking();const body=x.requests.find(r=>r.fn==='book_quoted').body;
  assert.equal(body.p_date,'2037-01-05');assert.equal(body.p_time,'23:30:00');assert.equal(body.p_site,'east');x.w.close();
 });
 await test('two sites retain distinct capacity at the same time and submit the selected site',async()=>{
  const x=setup(undefined,true);await settle();
  x.q('[data-service]').click();x.q('[data-barber]').click();await settle();
  const options=x.qa('.slot-grid [data-time="10:00"]');assert.equal(options.length,2);
  assert(!options[1].querySelector('b'));options[1].click();assert.match(x.q('#sumTime').textContent,/South/);
  assert(x.q('#sumTime').textContent.includes('Europe/Vienna · 2030-01-15 04:00 America/New_York'));
  assert(!x.q('#sumTime b'));
  x.q('#guestName').value='Audit Guest';x.q('#guestEmail').value='audit@example.invalid';x.q('#bookingPolicyConsent').checked=true;
  await x.w.confirmLiveBooking();await settle();
  assert.equal(x.requests.find(r=>r.fn==='book_at_site').body.p_site,'b');
  x.q('[data-action="manage-guest-booking"]').click();await settle();
  const withdraw=x.qa('button').find(b=>b.textContent.includes('Vertrag widerrufen'));assert(withdraw);withdraw.click();
  const form=x.q('input[name="email"]').form;
  form.elements.namedItem('name').value='Test guest';form.elements.namedItem('email').value='test@example.invalid';
  form.requestSubmit();await settle();
  const receipt=decodeURIComponent(x.q('a[download="withdrawal.txt"]').href);
  for(const field of ['Test guest','contract','09:30:00Z','test@example.invalid'])assert(receipt.includes(field));
  assert(!x.requests.some(r=>r.fn==='cancel_public_booking'));x.dom.window.close();
 });
 await test('delayed intelligence cannot overwrite another drawer',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  let resolve;const held=new Promise(r=>resolve=r);x.w.fetch=()=>held;
  const pending=x.w.openIntelligenceReview();x.w.closeDrawer();x.w.openDrawer('<h2>Other</h2>');
  resolve({ok:true,status:200,text:async()=>JSON.stringify({forecast:{},overdue_customers:[]})});
  await pending;assert.equal(x.q('#drawerContent').textContent,'Other');x.dom.window.close();
 });
 await test('invite-only trial fallback never requests account creation',async()=>{
  const x=setup('https://kavelyq.test/?view=hq');await settle();
  x.w.document.documentElement.setAttribute('data-invite-only','');
  x.q('#ownerEmail').value='example@example.invalid';
  let body;x.w.fetch=async(u,o)=>{body=JSON.parse(o.body);return {ok:true}};
  await x.w.startOwnerTrial();assert.equal(body.create_user,false);x.dom.window.close();
 });
 await test('late customer history cannot replace a newly selected customer',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  let resolve;const held=new Promise(r=>resolve=r);x.w.fetch=()=>held;
  x.w.openDrawer('<section id="customerHistory">First</section>');
  const pending=x.w.loadCustomerHistory('first');
  x.w.openDrawer('<section id="customerHistory">Second</section>');
  resolve({ok:true,status:200,text:async()=>JSON.stringify({bookings:[]})});
  await pending;assert.equal(x.q('#customerHistory').textContent,'Second');x.dom.window.close();
 });
 await test('quoted public booking passes integer location cents, staff and site together',async()=>{
  const x=setup(undefined,true);await settle();const prior=x.w.fetch;
  x.w.fetch=async(u,o)=>{
   if(u.endsWith('/site_availability'))return {ok:true,status:200,text:async()=>'[{"time":"10:00","site":"north","label":"North","cents":4525}]'};
   return prior(u,o);
  };
  x.q('[data-service]').click();x.q('[data-barber]').click();await settle();
  x.q('.slot-grid [data-time]').click();assert.match(x.q('#sumPrice').textContent,/45[,.]25/);
  x.q('#guestName').value='Audit Guest';x.q('#guestEmail').value='audit@example.invalid';x.q('#bookingPolicyConsent').checked=true;
  await x.w.confirmLiveBooking();const p=x.requests.find(r=>r.fn==='book_quoted').body;
  assert.equal(p.p_site,'north');assert.equal(p.p_cents,4525);assert(p.p_staff_slug);x.w.close();
 });
 await test('radius crosses the date line, excludes distant and unpinned salons and keeps the centre local',async()=>{
  const x=setup('https://kavelyq.test/?view=directory');await settle();
  const data=[];
  x.w.fetch=async(u,o)=>{
   data.push(JSON.parse(o.body).p);
   const rows=[-179.99,170,null,179.99].map((longitude,i)=>({name:'Shop '+i,public_slug:'shop'+i,latitude:0,longitude,reviews:[]}));
   return {ok:true,status:200,text:async()=>JSON.stringify(rows)};
  };
  const f=x.q('#salonSearch');
  f.elements.lat.value='0';f.elements.lon.value='179.99';f.elements.km.value='3';
  f.requestSubmit();await settle();
  assert.deepEqual(Object.keys(data[0]).sort(),['city','page','stars','term']);
  assert.match(x.q('#results').textContent,/Shop 3.*0.0 km.*Shop 0.*2.2 km/);
  assert.doesNotMatch(x.q('#results').textContent,/Shop [12]/);
  x.w.fetch=async(u,o)=>{
   data.push([String(u).split('/').pop(),JSON.parse(o.body).p]);
   return {ok:true,status:200,text:async()=>'[]'};
  };
  f.elements.sharePin.checked=true;f.requestSubmit();await settle();
  assert.deepEqual(data[1],['find_nearby',{city:'',term:'',stars:'0',page:0,lat:0,lon:179.99,km:3}]);
  f.elements.sharePin.checked=false;f.requestSubmit();await settle();
  assert.equal(data[2][0],'find_salons');assert(!('lat' in data[2][1]));
  assert(x.q('#salesEntry').classList.contains('hidden'));
  x.w.closeDrawer();assert(!x.q('#salesEntry').classList.contains('hidden'));
  x.w.close();
 });
 await test('comparison limits parallelism, keeps failures separate and discards stale days',async()=>{
  const x=setup('https://kavelyq.test/?view=directory');await settle();
  const shops=Array.from({length:5},(_,i)=>({name:'Salon '+i,public_slug:'s'+i,timezone:'Europe/Vienna',currency:'EUR',reviews:[],services:[{name:'Cut',minutes:30,cents:1000,slug:'cut'}]}));
  let active=0,peak=0,total=0;
  x.w.fetch=async(u,o)=>{
   if(u.endsWith('/find_salons'))return {ok:true,text:async()=>JSON.stringify(shops)};
   const p=JSON.parse(o.body);total++;peak=Math.max(peak,++active);
   await new Promise(r=>setTimeout(r,2));active--;
   return {ok:p.p_slug!=='s1',text:async()=>JSON.stringify(p.p_slug==='s2'?[]:[{slot:'11:00',professional:'<img>'}])};
  };
  x.q('#salonSearch').requestSubmit();await settle();
  const f=x.q('#compareTimes'),out=f.querySelector('output');
  f.elements.day.value='2030-01-02';f.requestSubmit();await settle();await settle();
  assert.equal(peak,2);assert.equal(total,5);assert(!out.querySelector('img'));
  assert.match(out.textContent,/11:00 · <img>[\s\S]*Unavailable[\s\S]*No openings/);
  f.elements.only.click();assert.match(out.textContent,/3 of 5.*1 unavailable/);
  assert.equal(x.qa('form[data-profile]').filter(v=>v.closest('article').hidden).length,2);
  assert.equal(total,5);
  f.requestSubmit();f.elements.day.value='2030-01-03';f.elements.day.dispatchEvent(new x.w.Event('input',{bubbles:true}));await settle();
  assert(x.qa('form[data-profile]').every(v=>!v.closest('article').hidden));
  assert.equal(out.textContent,'');assert.equal(total,7);x.w.close();
 });
 await test('directory search escapes salon and review fields, keeps the slug in one parameter',async()=>{
  const x=setup('https://kavelyq.test/?view=directory');await settle();
  x.w.fetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify([{name:'<b>QA</b>',city:'City',public_slug:'qa&admin=true',reviews:[{stars:5,note:'<img src=x>'}]}])});
  x.q('#salonSearch').requestSubmit();await settle();
  assert(!x.q('#results img,#results b'));assert.match(x.q('#results').textContent,/<img/);
  assert.equal(new URL(x.q('#results a').href).searchParams.get('salon'),'qa&admin=true');
  x.w.close();
 });
 await test('private waitlist link requires confirmation and only submits the server offer',async()=>{
  const x=setup('https://kavelyq.test/?salon=qa#withdraw_waitlist=private');await settle();
  assert(!x.w.location.href.includes('private'));
  const calls=[];
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body);calls.push(p);
   return {ok:true,status:200,text:async()=>JSON.stringify(p.p_accept?{manage_token:'issued'}:{offer:'slot',starts:'2037-01-05T10:00Z',expires:'2037-01-01T10:00Z'})};
  };
  await x.w.showWaitOffer('private');
  const accept=x.q('#withdrawResult button');assert(accept.disabled);
  x.q('#withdrawResult input').click();accept.click();await settle();
  assert.equal(calls[1].p_accept,'slot');assert.match(x.q('#withdrawResult a').href,/#manage=issued/);
  x.w.close();
 });
 await test('synthetic owner populates all dynamic commercial forms and sends only bounded operations',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  const item={id:'a',name:'<b>One</b>',label:'QA',version:1,remaining:2,kind:'room'};
  const a={business:'audit',sites:[item],staff:[item],clients:[item],services:[item],resources:[item],catalog:[],visits:[],zone:'Europe/Vienna',day:'2037-01-05',stock:[{...item,name:'Material · TEST',lots:[item],order:{id:'b',units:3},balance:2,fifo:100,average:100}]};
  const d={business:'audit',benefits:[{...item,kind:'points',customer:'a',balance:4,expires:'2037-01-05'}],performance:[],campaigns:[{...item,status:'draft',title:'QA'}],listing:null,ratings:[{...item,stars:3,text:'<img src=x>',state:'pending'}],memory:[],ledger:[{...item,cents:150,tax_cents:25,tax_bps:2000,revision:1,booking:'b',kind:'balance',document:{number:'TEST-1',net:125}},{id:'r',reference:'a',cents:-60,tax_cents:-10,tax_bps:2000,revision:2,booking:'b',kind:'refund',document:{number:'TEST-2',originalNumber:'TEST-1',net:-50}}]};
  const writes=[];
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o?.body||'{}').p;
   if(p?.op&&p.op!=='read')writes.push(p);
   return {ok:true,status:200,text:async()=>JSON.stringify(u.endsWith('/salon_desk')?a:d)};
  };
  for(const id of ['locations','calendar','staff','customers','settings','money','inventory','operator','grow','impact']){
   x.w.renderModule(id);await x.w.openDesk();assert(!x.q('#salonDesk b img,#salonDesk img'));
   if(id==='money'){
    const field=x.q('#testStatement'),check=x.q('#compareTest'),out=x.q('#comparison'),prior=writes.length;
    assert.equal(x.q('#salonDesk input[name=id][value=a]').form.elements.units.max,'90');
    field.value='TEST-1;150\nTEST-2;-60';check.click();assert.match(out.textContent,/entries match/);assert.equal(field.value,'');
    field.value='TEST-1;151\nTEST-3;10';check.click();assert.match(out.textContent,/missing.*TEST-2.*different.*TEST-1.*unknown.*TEST-3/);
    field.value='TEST-1;150\nTEST-1;150';check.click();assert.match(out.textContent,/unique/);
    assert.equal(writes.length,prior);
   }
   const forms=x.qa('#salonDesk form');
   assert(forms.length,id);
   for(let j=0;j<forms.length;j++){
    const f=x.qa('#salonDesk form')[j];
    for(const input of f.querySelectorAll('input:not([type=hidden])')){
     input.value=({date:'2037-01-05','datetime-local':'2037-01-05T10:00',number:'1'})[input.type]||(input.name==='question'?'Revenue for private client':'test');
    }
    const before=writes.length;
    f.requestSubmit();await settle();
    if(f.dataset.op==='scan'){
     assert.equal(writes.length,before);
     assert.equal(x.q('[data-op=count] [name=units]'),x.w.document.activeElement);
    }else if(f.dataset.op!=='filter')assert.equal(writes.length,before+1,id+' '+f.dataset.op);
   }
   x.w.closeDrawer();
  }
  assert.equal(writes.filter(p=>p.op==='sale').length,2);
  assert.equal(new Set(writes.filter(p=>p.op==='sale').map(p=>p.requestKey)).size,2);
  assert(!JSON.stringify(writes).includes('private client'));
  assert.equal(writes.find(p=>p.op==='analyse').topic,'revenue');
  x.w.close();
 });
 await test('subscription test panel opens, ignores late response after closing and can reopen',async()=>{
  const x=setup();await settle();x.w.__auditOwner();
  let resolve;
  const response={ok:true,status:200,text:async()=>JSON.stringify({business:'audit',sandbox:true,documents:[],plans:[],state:'none'})};
  x.w.fetch=async()=>new Promise(r=>resolve=r);
  const pending=x.w.inspectSandbox();await settle();x.w.closeDrawer();
  resolve(response);await pending;await settle();assert(!x.q('#testLedger [data-sim=start]'));
  x.w.fetch=async()=>response;
  await x.w.inspectSandbox();await settle();assert(x.q('#testLedger [data-sim=start]'));x.w.close();
 });
 await test('opt-out hides the fragment and waits for explicit action, history ends on close',async()=>{
  const x=setup('https://kavelyq.test/#stop_marketing=synthetic');await settle();
  assert(!x.w.location.href.includes('synthetic'));assert(x.q('#salesEntry').classList.contains('hidden'));
  const calls=[];
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body).p;calls.push(p.op);
   return {ok:true,text:async()=>JSON.stringify(p.op==='history'?{rows:[{id:'one',status:'completed',name:'<img src=x>',starts_at:'2037-01-05T10:00Z',zone:'Europe/Vienna'}],credits:[{id:'a',kind:'points',version:1,balance:5,expires:'2037-03-01'}]}:true)};
  };
  x.q('#stopMarketing').click();await settle();assert.deepEqual(calls,['stop']);
  await x.w.customerHistory('session');assert(!x.q('#historyRows img'));
  x.q('#historyRows form').requestSubmit();await settle();
  assert.match(x.q('#historyRows output').textContent,/Awaiting/);
  x.w.closeDrawer();assert.deepEqual(calls,['stop','history','request','logout']);
  assert(!x.q('#historyRows').textContent);
  await x.w.customerHistory('session2');
  x.w.dispatchEvent(new x.w.Event('pagehide'));
  assert(!x.q('#historyRows').textContent);
  assert.deepEqual(calls.slice(-2),['history','logout']);x.w.close();
 });
 await test('private wallet works without visits and closes on hide, delayed open or stale reply',async()=>{
  const x=setup();await settle();
  const calls=[],credits=[{kind:'gift',balance:1234,expires:'2037-01-02'},{kind:'<img>',balance:2,expires:'2038-01-02'}];
  let release;
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body).p;calls.push(p.op);
   if(p.key==='delay'&&p.op==='history')await new Promise(r=>{release=r;});
   return {ok:true,text:async()=>JSON.stringify(p.op==='history'?{rows:[],credits}:true)};
  };
  await x.w.customerHistory('a');
  const box=x.q('#historyRows');
  assert.match(box.textContent,/gift/);assert.match(box.textContent,/2037-01-02/);assert(!box.querySelector('img'));
  Object.defineProperty(x.w.document,'hidden',{value:true,configurable:true});
  x.w.document.dispatchEvent(new x.w.Event('visibilitychange'));
  assert.equal(box.textContent,'');assert.deepEqual(calls,['history','logout']);
  Object.defineProperty(x.w.document,'hidden',{value:false,configurable:true});
  await x.w.customerHistory('b',Date.now()-601000);
  assert.deepEqual(calls,['history','logout','logout']);
  const waiting=x.w.customerHistory('delay');await settle();x.w.closeDrawer();release();await waiting;
  assert.equal(x.q('#historyRows').textContent,'');assert.deepEqual(calls.slice(-2),['history','logout']);x.w.close();
 });
 await test('guest balance pass is cleared, failure permits retry, appeals never submit a pass',async()=>{
  const x=setup(undefined,true);await settle();
  const panel=x.w.document.createElement('section');x.w.document.body.append(panel);
  const calls=[];
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body).p;calls.push(p);
   if(calls.length===1)throw Error('offline');
   return {ok:true,text:async()=>JSON.stringify(p.op==='appeal'?true:[{kind:'points',balance:45,expires:'2037-01-05'}])};
  };
  x.w.benefitPortal(panel,'example',true);
  const f=panel.querySelector('form'),code=f.elements.code;
  for(const name of ['balances','unsubscribe','appeal']){
   code.value='a'.repeat(36);f.requestSubmit(f.querySelector('[value='+name+']'));await settle();
   assert.equal(code.value,'');
   assert.match(panel.querySelector('p').textContent,({balances:/Not confirmed/,unsubscribe:/Marketing stopped.*45/,appeal:/Appeal submitted/})[name]);
  }
  assert.deepEqual(calls[2],{op:'appeal'});x.w.close();
 });
 await test('backgrounding clears a private code, rejects a late balance and revokes late history access',async()=>{
  const x=setup();await settle();
  x.w.openDrawer('<section id="privateFixture"></section>');
  const panel=x.q('#privateFixture'),calls=[];
  x.w.benefitPortal(panel,'example',false);
  let reply;
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body).p;calls.push(p.op);
   if(p.op!=='logout')await new Promise(r=>{reply=r;});
   return {ok:true,text:async()=>JSON.stringify(p.op==='open'?'late':[{kind:'points',balance:54}])};
  };
  const form=panel.querySelector('form');
  for(const name of ['balances','open']){
   form.elements.code.value='a'.repeat(36);
   form.requestSubmit(form.querySelector('[value='+name+']'));
   form.elements.code.value='b'.repeat(36);
   x.w.dispatchEvent(new x.w.Event('pagehide'));
   assert.equal(form.elements.code.value,'');reply();await settle();
   assert.equal(panel.querySelector('p').textContent,'');
  }
  assert.deepEqual(calls,['balances','open','logout']);
  form.elements.code.value='c'.repeat(36);x.w.closeDrawer();
  assert.equal(form.elements.code.value,'');x.w.close();
 });
 await test('salon login without a booking, neutral denial, device revoke and global sign-out in German',async()=>{
  const x=setup('https://kavelyq.test/?view=booking&salon=demo-beauty&account=1&lang=de',true);await settle();
  const entry=x.q('#customerAccount');assert.equal(entry.textContent,'Kundenkonto');
  x.q('[data-lang=EN]').click();assert.equal(entry.textContent,'Customer account');
  x.q('[data-lang=DE]').click();assert.equal(x.q('#bookNext').textContent,'Weiter');
  entry.click();
  const calls=[],form=x.q('#accountLogin'),code='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body).p;calls.push(p);
   if(calls.length===1)return {ok:false,text:async()=>'internal reason'};
   const result=p.op==='recover'?'private-session-marker':p.op==='history'?{rows:[],credits:[{kind:'points',balance:54,expires:'2037-01-03'}]}:p.op==='devices'?
   [{id:'here',current:true,created:'2037-01-01'},...calls.some(q=>q.op==='revoke_device')?[]:[{id:'away',current:false,created:'2037-01-02'}]]:true;
   return {ok:true,text:async()=>JSON.stringify(result)};
  };
  const submit=async op=>{form.elements.code.value=code;form.requestSubmit(form.querySelector('[value='+op+']'));await settle();};
  await submit('login');assert.equal(form.elements.code.value,'');assert.match(form.textContent,/Zugang nicht bestätigt/);
  assert(!form.textContent.includes('internal reason'));
  x.w.confirm=()=>false;await submit('recover');assert.equal(calls.length,1);
  x.w.confirm=()=>true;await submit('recover');
  assert.deepEqual(calls[1],{op:'recover',code,salon:'demo-beauty'});
  assert.match(x.q('#historyRows').textContent,/Punkte · 54/);
  x.q('[data-list]').click();await settle();x.q('#accountDevices section button').click();await settle();
  assert.equal(calls.find(p=>p.op==='revoke_device').id,'away');
  assert(!x.q('#accountDevices section button'));
  for(const s of [x.w.location.href,JSON.stringify(x.w.sessionStorage),JSON.stringify(x.w.localStorage),x.q('#drawer').innerHTML]){
   assert(!s.includes('private-session-marker'));assert(!s.includes(code));
  }
  x.q('[data-end]').click();await settle();
  assert(calls.some(p=>p.op==='logout_all'));assert.equal(x.q('#historyRows').textContent,'');
  assert.equal(x.q('#accountDevices').textContent,'');x.w.close();
 });
 await test('guest visit builder retains ordered service and employee choices and quoted prices',async()=>{
  const x=setup(undefined,true);await settle();
  const calls=[];
  x.w.fetch=async(u,o)=>{
   const p=JSON.parse(o.body).p;calls.push(p);
   return {ok:true,status:200,text:async()=>JSON.stringify(u.endsWith('/visit_options')?[{time:'10:00',site:'qa',prices:[1200,3000],total:4200}]:{manage_token:'issued'})};
  };
  x.w.buildVisit({business:{name:'Salon'},services:[{name:'One',public_slug:'a'},{name:'Two',public_slug:'b'}],staff:[{display_name:'First',public_slug:'s1'},{display_name:'Second',public_slug:'s2'}]});
  x.q('#moreParts').click();x.q('#visitParts button').click();
  x.qa('#visitParts select[name=staff]')[1].value='s2';x.qa('#visitParts select[name=service]')[1].value='b';
  x.q('#visitSearch input').value='2030-10-10';x.q('#visitSearch').requestSubmit();await settle();
  const f=x.q('#visitChoices form');
  f.elements.guest.value='Sample';f.elements.email.value='visit@example.invalid';f.querySelector('[type=checkbox]').checked=true;
  f.requestSubmit();await settle();assert.equal(calls[1].parts[1].staff,'s2');assert.deepEqual(calls[1].prices,[1200,3000]);
  assert.match(x.q('#visitChoices a').href,/#manage=issued/);x.w.close();
 });
 t.dom.window.close();console.log(`${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1)});
