const {test,expect}=require('@playwright/test');
const crypto=require('node:crypto');
const secret='isolated-ci-jwt-secret-never-used-in-production-20261016';
function jwt(role){const a=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),b=Buffer.from(JSON.stringify({role,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');return a+'.'+b+'.'+crypto.createHmac('sha256',secret).update(a+'.'+b).digest('base64url');}
const anon=jwt('anon'),lastMail=new Map();
async function isolate(page){await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='lpnewhfsbpwyjgdpoxqj.supabase.co'){const headers={...route.request().headers()};delete headers.host;if(headers.authorization?.includes('sb_publishable_'))headers.authorization='Bearer '+anon;const auth=u.pathname.startsWith('/auth/v1/');const url='http://127.0.0.1:'+(auth?'9999':'3000')+u.pathname.replace(auth?'/auth/v1':'/rest/v1','')+u.search;try{const response=await fetch(url,{method:route.request().method(),headers,body:['GET','HEAD'].includes(route.request().method())?undefined:route.request().postDataBuffer()});const body=Buffer.from(await response.arrayBuffer());await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body});}catch(e){if(!page.isClosed())throw e;}return;}if(u.hostname==='127.0.0.1'||u.hostname==='localhost')return route.continue();return route.abort('blockedbyclient');});}
async function press(page,selector,info){const locator=typeof selector==='string'?page.locator(selector):selector;if(info.project.name==='mobile')await locator.tap();else await locator.click();}
async function token(page){return page.evaluate(()=>sessionStorage.getItem('kavelyq-owner-token'));}
async function rpc(page,fn,data={}){const r=await page.request.post('http://127.0.0.1:3000/rpc/'+fn,{headers:{Authorization:'Bearer '+await token(page)},data});expect(r.status(),fn+' must succeed').toBe(200);return r.json();}
async function mailLink(page,email){let message;await expect.poll(async()=>{const list=await(await page.request.get('http://127.0.0.1:8025/api/v1/messages')).json();message=(list.messages||[]).find(m=>m.ID!==lastMail.get(email)&&(m.To||[]).some(t=>t.Address===email));return Boolean(message)}).toBeTruthy();const mail=await(await page.request.get('http://127.0.0.1:8025/api/v1/message/'+message.ID)).json();const body=mail.HTML||mail.Text;const link=body.match(/https?:\/\/127\.0\.0\.1:9999\/verify[^\s"<>]+/);expect(link,'SMTP message must contain actual one-time verification link').toBeTruthy();lastMail.set(email,message.ID);return link[0].replaceAll('&amp;','&');}
async function onboard(page,info,kind='barber',suffix=''){await isolate(page);const slug='qa-'+kind+'-'+info.project.name+'-'+Date.now()+suffix,email=slug+'@example.invalid';await page.goto('/?view=hq');await page.locator('#ownerEmail').fill(email);await press(page,'#ownerTrialBtn',info);await expect(page.locator('#ownerAuthStatus')).toContainText('Trial link sent');const link=await mailLink(page,email);await page.goto(link);await expect(page.locator('#setupCreate')).toBeVisible();await page.locator('#setupIndustry').selectOption(kind);await page.locator('#setupBusiness').fill('QA '+kind);await page.locator('#setupSlug').fill(slug);await page.locator('#setupStaff').fill('QA Professional');await page.locator('#setupService').fill('QA Service');await press(page,'#setupCreate',info);await expect(page.locator('#setupCreate')).toHaveCount(0);await expect(page.locator('#ownerAppShell')).toBeVisible();await expect(page.locator('.live-pill')).toContainText('Live owner');const d=await rpc(page,'owner_dashboard');expect(d.business.id).toBeTruthy();await page.waitForLoadState('networkidle');return {slug,email,link,d};}
function future(days=2){const d=new Date();d.setUTCDate(d.getUTCDate()+days);while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
async function module(page,id,info){await press(page,'#sideNav [data-module="'+id+'"]',info);await expect(page.locator('#moduleContent')).not.toBeEmpty();}
async function close(page){if(await page.locator('#drawer').isVisible())await page.locator('#drawer .drawer-close').click();}
for(const kind of ['barber','beauty','nails','wellness','other'])test('real SMTP magic-link onboarding and persisted '+kind,async({page},info)=>{const f=await onboard(page,info,kind);const p=await rpc(page,'owner_industry_profile');expect(p.business_type).toBe(kind);await page.reload();await expect(page.locator('#ownerAppShell')).toBeVisible();expect((await rpc(page,'owner_dashboard')).business.id).toBe(f.d.business.id);await page.evaluate(()=>sessionStorage.setItem('kavelyq-owner-token','expired-fixture'));await page.reload();await expect.poll(()=>token(page)).toMatch(/^eyJ[^.]+[.][^.]+[.][^.]+$/);await expect(page.locator('#ownerAppShell')).toBeVisible();await page.waitForLoadState('networkidle');expect((await rpc(page,'owner_dashboard')).business.id).toBe(f.d.business.id);const oldRefresh=await page.evaluate(()=>sessionStorage.getItem('kavelyq-owner-refresh'));const signedOut=page.waitForResponse(r=>r.url().endsWith('/auth/v1/logout'));await press(page,page.getByRole('button',{name:'Sign out',exact:true}),info);expect([200,204]).toContain((await signedOut).status());await expect(page.locator('#ownerAuthGate')).toBeVisible();const replay=await page.request.post('http://127.0.0.1:9999/token?grant_type=refresh_token',{data:{refresh_token:oldRefresh}});expect(replay.status()).toBe(400);await page.locator('#ownerEmail').fill(f.email);await press(page,'#ownerLoginBtn',info);await expect(page.locator('#ownerAuthStatus')).toContainText('Secure sign-in link sent');const link=await mailLink(page,f.email);await page.goto(link);await expect(page.locator('#ownerAppShell')).toBeVisible();expect(new URL(page.url()).hash).toBe('');expect((await rpc(page,'owner_dashboard')).business.id).toBe(f.d.business.id);await page.waitForLoadState('networkidle');});
test('authenticated Owner appointment, CRM, settings, staff, branding, migration and intelligence lifecycle',async({page},info)=>{
const f=await onboard(page,info);const day=future();
await module(page,'calendar',info);for(const v of ['day','week','month']){await press(page,'[data-calendar-view="'+v+'"]',info);await expect(page.locator('[data-calendar-view="'+v+'"]')).toHaveAttribute('aria-pressed','true');}await page.locator('#liveCalendarDate').fill(day);await page.locator('#liveCalendarStaff').selectOption({label:'QA Professional'});await press(page,page.getByRole('button',{name:'New appointment',exact:true}),info);await page.locator('#liveCustomer').fill('QA Owner Visit');await page.locator('#liveStart').fill(day+'T13:00');await press(page,'#liveSave',info);await expect(page.locator('#liveSave')).toHaveCount(0);let d=await rpc(page,'owner_dashboard'),b=d.bookings.find(x=>x.customer==='QA Owner Visit');expect(b.status).toBe('confirmed');await expect(page.locator('[data-live-booking-id="'+b.id+'"]').first()).toBeVisible();await press(page,'[data-live-booking-id="'+b.id+'"]',info);await page.locator('#liveStart').fill(day+'T14:00');await press(page,'#liveMove',info);await expect(page.locator('#liveMove')).toHaveCount(0);expect((await rpc(page,'owner_dashboard')).bookings.find(x=>x.id===b.id).starts_at).not.toBe(b.starts_at);await press(page,'[data-live-booking-id="'+b.id+'"]',info);await press(page,'#liveComplete',info);await expect(page.locator('#liveComplete')).toHaveCount(0);expect((await rpc(page,'owner_dashboard')).bookings.find(x=>x.id===b.id).status).toBe('completed');
for(const [name,time,button,status] of [['QA Cancel','15:00','#liveCancel','cancelled'],['QA NoShow','16:00','#liveNoShow','no_show']]){await press(page,page.getByRole('button',{name:'New appointment',exact:true}),info);await page.locator('#liveCustomer').fill(name);await page.locator('#liveStart').fill(day+'T'+time);await press(page,'#liveSave',info);await expect(page.locator('#liveSave')).toHaveCount(0);const row=(await rpc(page,'owner_dashboard')).bookings.find(x=>x.customer===name);await press(page,'[data-live-booking-id="'+row.id+'"]',info);await press(page,button,info);await expect(page.locator(button)).toHaveCount(0);expect((await rpc(page,'owner_dashboard')).bookings.find(x=>x.id===row.id).status).toBe(status);}
await module(page,'customers',info);await page.locator('#liveCustomerSearch').fill('QA Owner Visit');await press(page,'[data-crm-customer]',info);await expect(page.locator('#customerHistory')).toContainText('completed');await page.locator('#crmMemory').fill('Synthetic preference');await press(page,'[data-action="crm-save-memory"]',info);await expect(page.locator('#drawer')).toBeHidden();let customers=await rpc(page,'owner_customer_crm'),c=customers.find(x=>x.display_name==='QA Owner Visit');expect(c.visit_count).toBe(1);await press(page,'[data-crm-customer="'+c.id+'"]',info);const download=page.waitForEvent('download');await press(page,'[data-action="crm-export"]',info);expect((await download).suggestedFilename()).toBe('kavelyq-customer-export.json');const exported=await rpc(page,'owner_export_customer',{p_customer_id:c.id});expect(exported.bookings[0].manage_token).toBeUndefined();await page.locator('#crmConsent').check();await press(page,'[data-action="crm-save-consent"]',info);await expect.poll(async()=>(await rpc(page,'owner_customer_crm')).find(x=>x.id===c.id).marketing_consent).toBe(true);await page.locator('#crmConsent').uncheck();await press(page,'[data-action="crm-save-consent"]',info);await expect.poll(async()=>(await rpc(page,'owner_customer_crm')).find(x=>x.id===c.id).marketing_consent).toBe(false);await close(page);
await module(page,'settings',info);await press(page,'[data-action="manage-live-setup"]',info);await page.locator('#newStaffName').fill('QA Second Professional');await press(page,'[data-action="add-live-staff"]',info);await expect(page.locator('[aria-label="Staff name"]')).toHaveCount(2);await page.locator('#newSvcName').fill('QA Added Service');await page.locator('#newSvcPrice').fill('25.50');await press(page,'[data-action="add-live-service"]',info);await expect(page.locator('[aria-label="Service name"]')).toHaveCount(2);await close(page);await module(page,'calendar',info);await expect(page.locator('#liveCalendarStaff option')).toHaveCount(3);await module(page,'settings',info);await press(page,'[data-action="manage-live-setup"]',info);let setup=await rpc(page,'owner_setup_snapshot');const s=setup.staff.find(x=>x.name==='QA Second Professional'),v=setup.services.find(x=>x.name==='QA Added Service');await page.locator('[data-live-staff-service="'+s.id+'|'+v.id+'"]').check();await expect.poll(async()=>(await rpc(page,'owner_setup_snapshot')).staff_services.some(x=>x.staff_id===s.id&&x.service_id===v.id)).toBeTruthy();await page.locator('[data-edit-svc-name="'+v.id+'"]').fill('QA Edited Service');await press(page,'[data-action="save-live-service"][data-service-id="'+v.id+'"]',info);await expect(page.locator('[data-edit-svc-name="'+v.id+'"]').first()).toHaveValue('QA Edited Service');await page.locator('[data-edit-staff-active="'+s.id+'"]').uncheck();await press(page,'[data-action="save-live-staff"][data-staff-id="'+s.id+'"]',info);await expect.poll(async()=>(await rpc(page,'owner_setup_snapshot')).staff.find(x=>x.id===s.id).active).toBe(false);
const first=setup.staff.find(x=>x.id!==s.id);await page.locator('[data-live-start="'+first.id+'|1"]').fill('10:00');const hoursRequest=page.waitForRequest(r=>r.url().endsWith('/rpc/owner_set_staff_week_hours'));await press(page,'[data-action="save-live-hours"][data-staff-id="'+first.id+'"]',info);expect((await hoursRequest).postDataJSON().p_days.find(d=>d.weekday===1).start).toBe('10:00');await expect.poll(async()=>(await rpc(page,'owner_setup_snapshot')).working_hours.find(x=>x.staff_id===first.id&&x.weekday===1).start_time).toBe('10:00:00');await expect(page.locator('[data-live-start="'+first.id+'|1"]')).toHaveValue('10:00');await page.locator('[data-off-start="'+first.id+'"]').fill(future(4)+'T18:00');await page.locator('[data-off-end="'+first.id+'"]').fill(future(4)+'T19:00');await press(page,'[data-action="add-live-timeoff"][data-staff-id="'+first.id+'"]',info);await expect(page.locator('[data-action="remove-live-timeoff"]')).toHaveCount(1);await press(page,'[data-action="remove-live-timeoff"]',info);await expect(page.locator('[data-action="remove-live-timeoff"]')).toHaveCount(0);await close(page);
await press(page,'[data-action="edit-live-settings"]',info);await page.locator('#lsCancel').fill('12');await page.locator('#lsDeposit').fill('0');await page.locator('#lsPolicy').fill('Synthetic test policy');await press(page,'[data-action="save-live-settings"]',info);await expect(page.locator('#drawer')).toBeHidden();expect((await rpc(page,'owner_business_settings')).cancellation_window_hours).toBe(12);
await press(page,'#brandingEditor',info);await page.locator('#brandDescription').fill('Synthetic business description');await page.locator('#brandFont').selectOption('georgia');await page.locator('#brandAccent').fill('#222222');await press(page,'#brandSave',info);await expect(page.locator('#brandStatus')).toContainText('Branding saved');expect((await rpc(page,'owner_branding_snapshot')).description).toBe('Synthetic business description');await close(page);
await press(page,'#migrationPreview',info);await page.locator('#migrationFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('name,email\nQA Imported,import-'+Date.now()+'@example.invalid\n')});await expect(page.locator('#migrationValidate')).toBeEnabled();await press(page,'#migrationValidate',info);await expect(page.locator('#migrationCommit')).toBeEnabled();await press(page,'#migrationCommit',info);await expect(page.locator('#migrationResults')).toContainText('1 records imported');await close(page);
const catalog=await(await page.request.post('http://127.0.0.1:3000/rpc/get_public_booking_catalog',{headers:{Authorization:'Bearer '+anon},data:{p_business_slug:f.slug}})).json();const joined=await page.request.post('http://127.0.0.1:3000/rpc/join_public_waitlist',{headers:{Authorization:'Bearer '+anon},data:{p_business_slug:f.slug,p_service_slug:catalog.services[0].public_slug,p_staff_slug:null,p_name:'QA Waitlist',p_email:'qa-waitlist@example.invalid',p_phone:null,p_date_from:day,p_date_to:future(7),p_contact_permission:true}});expect(joined.status()).toBe(200);const waitlist=await joined.json();expect(waitlist.id).toBeTruthy();const overdue=new Date(Date.now()-40*86400000).toISOString();const preparedCustomer=await page.request.patch('http://127.0.0.1:3000/customers?id=eq.'+c.id,{headers:{Authorization:'Bearer '+jwt('service_role')},data:{next_due_at:overdue,marketing_consent:true}});expect(preparedCustomer.status()).toBe(204);
await press(page,'#deliveryStatus',info);await expect(page.locator('#deliveryStatusResult')).toContainText('Delivery disabled');await close(page);
const tabs=await page.locator('#sideNav [data-module]').evaluateAll(nodes=>nodes.map(n=>n.dataset.module));
expect(tabs).toHaveLength(18);
const controlCounts={};
for(const id of tabs){
 await module(page,id,info);
 await expect(page.locator('#sideNav .active[data-module]')).toHaveAttribute('data-module',id);
 await expect(page.locator('#moduleContent')).toContainText('LIVE WORKSPACE');
 await expect(page.locator('#moduleContent')).not.toContainText('not connected to live data');
 await expect(page.locator('#moduleContent [aria-busy=true]')).toHaveCount(0);
 const controls=await page.locator('#moduleContent button:visible:enabled').evaluateAll(nodes=>nodes.map(b=>({
  label:(b.getAttribute('aria-label')||b.innerText||b.title).trim(),
  wired:!!((b.type==='submit'&&b.form&&b.closest('.site-operations')?.onsubmit)||b.onclick||b.matches('[data-action],[data-go]')||(b.matches('[data-record]')&&b.closest('.saved-body')?.onclick))
 })));
 controlCounts[id]=controls.length;
 expect(controls.filter(c=>!c.wired||!c.label),id).toEqual([]);
}
console.log('Live control inventory',JSON.stringify(controlCounts));
await module(page,'operator',info);await expect(page.locator('#moduleContent')).toContainText('rules-based foundation');await press(page,'#intelligenceReview',info);await expect(page.getByRole('heading',{name:'Rules-based business intelligence',exact:true})).toBeVisible();for(const [kind,subject] of [['waitlist',waitlist.id],['rebooking',c.id]]){await press(page,'[data-prepare-kind="'+kind+'"][data-subject="'+subject+'"]',info);await expect(page.locator('[data-approve-draft]')).toHaveCount(1);await press(page,'[data-approve-draft]',info);await expect.poll(async()=>(await rpc(page,'owner_intelligence_snapshot')).drafts.find(x=>x.subject_id===subject&&x.kind===kind)?.status).toBe('approved');}expect((await rpc(page,'owner_intelligence_snapshot')).delivery_enabled).toBe(false);expect((await rpc(page,'owner_communication_status')).delivery_enabled).toBe(false);await close(page);
const workspace=p=>rpc(page,'owner_workspace',{p});
const decision=(await workspace({})).decisions.find(row=>row.kind==='rebooking');
expect(decision.status).toBe('approved');
const bypass=await page.request.patch('http://127.0.0.1:3000/business_action_drafts?id=eq.'+decision.id,{headers:{Authorization:'Bearer '+await token(page)},data:{status:'cancelled'}});
expect([403,405]).toContain(bypass.status());
expect((await workspace({})).decisions.find(row=>row.id===decision.id).status).toBe('approved');
const setConsent=async value=>expect((await page.request.patch('http://127.0.0.1:3000/customers?id=eq.'+c.id,{headers:{Authorization:'Bearer '+jwt('service_role')},data:{marketing_consent:value}})).status()).toBe(204);
await setConsent(false);
const noConsent=await page.request.post('http://127.0.0.1:3000/rpc/owner_workspace',{headers:{Authorization:'Bearer '+await token(page)},data:{p:{op:'execute',id:decision.id}}});
expect(noConsent.status()).toBe(400);
expect((await noConsent.json()).message).toContain('PERMISSION_REQUIRED');
await setConsent(true);
await module(page,'decisions',info);
const actionRow=page.locator('.saved-plans article').filter({hasText:'rebooking'});
await expect(actionRow).toContainText('QA Owner Visit');
page.once('dialog',d=>d.accept());await press(page,actionRow.locator('[data-record=execute]'),info);
await expect(actionRow.locator('[data-record=link]')).toBeVisible();
expect((await workspace({})).decisions.find(row=>row.id===decision.id).executed).toBeTruthy();
const replay=await page.request.post('http://127.0.0.1:3000/rpc/owner_workspace',{headers:{Authorization:'Bearer '+await token(page)},data:{p:{op:'execute',id:decision.id}}});
expect(replay.status()).toBe(400);
const fixture=await page.request.post('http://127.0.0.1:3000/bookings',{headers:{Authorization:'Bearer '+jwt('service_role'),Prefer:'return=representation'},data:{business_id:f.d.business.id,customer_id:c.id,service_id:f.d.services[0].id,staff_id:f.d.staff[0].id,starts_at:future(14)+'T10:00:00Z',ends_at:future(14)+'T10:30:00Z',status:'completed',completed_at:new Date().toISOString(),booked_price_cents:2750}});
expect(fixture.status()).toBe(201);
const savedBooking=(await fixture.json())[0];
expect(savedBooking.booked_price_cents).toBe(f.d.services[0].price_cents);
expect(savedBooking.booked_price_cents).not.toBe(2750);
await actionRow.locator('input').fill(savedBooking.id);
page.once('dialog',d=>d.accept());await press(page,actionRow.locator('[data-record=link]'),info);
await expect(actionRow).toContainText('Outcome recorded');
await module(page,'impact',info);
await expect(page.locator('.saved-plans')).toContainText('1 linked completions');
expect((await workspace({})).decisions.find(row=>row.id===decision.id).value).toBe(savedBooking.booked_price_cents);
const nextDraft=()=>rpc(page,'owner_prepare_business_action',{p_kind:'rebooking',p_subject_id:c.id});
const followup=await nextDraft();
expect(followup.id).not.toBe(decision.id);
expect((await nextDraft()).id).toBe(followup.id);
await workspace({op:'cancel',id:followup.id});
expect((await workspace({})).decisions.find(row=>row.id===followup.id).status).toBe('cancelled');

await page.reload();await expect(page.locator('#ownerAppShell')).toBeVisible();expect((await rpc(page,'owner_dashboard')).business.id).toBe(f.d.business.id);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
const {default:AxeBuilder}=require('@axe-core/playwright');const accessibility=[];for(const id of tabs){await module(page,id,info);await page.waitForLoadState('networkidle');await expect(page.locator('#moduleContent [aria-busy=true]')).toHaveCount(0);const scan=await new AxeBuilder({page}).include('#moduleContent').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();accessibility.push(...scan.violations.map(v=>({module:id,id:v.id,targets:v.nodes.map(n=>n.target)})));}console.log('Scanned Owner modules',tabs.length,'accessibility findings',accessibility.length);expect(accessibility,'all Owner modules accessibility').toEqual([]);
await module(page,'customers',info);await page.locator('#liveCustomerSearch').fill('QA Owner Visit');await press(page,'[data-crm-customer]',info);await press(page,'[data-action="crm-anonymize-confirm"]',info);await page.locator('#anonConfirm').fill('ANONYMIZE');await press(page,'[data-action="crm-anonymize-now"]',info);await expect(page.locator('#drawer')).toBeHidden();expect((await rpc(page,'owner_customer_crm')).some(x=>x.id===c.id)).toBe(false);
});
test('real signed identities cannot read or modify another business',async({page,browser},info)=>{const a=await onboard(page,info,'barber','a');const context=await browser.newContext({...info.project.use});const other=await context.newPage();try{const b=await onboard(other,info,'beauty','b');const site=await rpc(other,'owner_workspace',{p:{op:'save',kind:'locations',label:'Private location',amount:0,target:0}});
expect((await rpc(page,'owner_workspace',{p:{}})).items).toHaveLength(0);
for(const p of [{op:'archive',id:site,version:1},{op:'save',kind:'inventory',label:'Cross tenant',location:site,amount:1,target:1}]){
 const deniedWrite=await page.request.post('http://127.0.0.1:3000/rpc/owner_workspace',{headers:{Authorization:'Bearer '+await token(page)},data:{p}});
 expect(deniedWrite.status()).toBe(400);
}
expect((await rpc(other,'owner_workspace',{p:{}})).items).toHaveLength(1);
const denied=await page.request.post('http://127.0.0.1:3000/rpc/owner_update_staff',{headers:{Authorization:'Bearer '+await token(page)},data:{p_staff_id:b.d.staff[0].id,p_name:'Forbidden',p_active:false}});expect(denied.status()).toBe(200);expect(await denied.json()).toBe(false);expect((await rpc(other,'owner_dashboard')).staff[0].display_name).toBe('QA Professional');const rows=await page.request.get('http://127.0.0.1:3000/staff?business_id=eq.'+b.d.business.id,{headers:{Authorization:'Bearer '+await token(page)}});expect(await rows.json()).toEqual([]);const member=await page.request.patch('http://127.0.0.1:3000/business_members?business_id=eq.'+b.d.business.id,{headers:{Authorization:'Bearer '+await token(page),Prefer:'return=representation'},data:{role:'owner'}});expect([200,403]).toContain(member.status());if(member.status()===200)expect(await member.json()).toEqual([]);expect(a.d.business.id).not.toBe(b.d.business.id);}finally{await context.close();}});

test('signed staff identity cannot elevate its role or use Owner mutations',async({page,browser},info)=>{const owner=await onboard(page,info,'barber','owner');const context=await browser.newContext({...info.project.use}),staff=await context.newPage();try{await isolate(staff);const email='qa-staff-'+info.project.name+'-'+Date.now()+'@example.invalid';await staff.goto('/?view=hq');await staff.locator('#ownerEmail').fill(email);await press(staff,'#ownerTrialBtn',info);await expect(staff.locator('#ownerAuthStatus')).toContainText('Trial link sent');await staff.goto(await mailLink(staff,email));await expect(staff.locator('#setupCreate')).toBeVisible();const access=await token(staff),claims=JSON.parse(Buffer.from(access.split('.')[1],'base64url').toString());const inserted=await staff.request.post('http://127.0.0.1:3000/business_members',{headers:{Authorization:'Bearer '+jwt('service_role')},data:{business_id:owner.d.business.id,user_id:claims.sub,role:'staff'}});expect(inserted.status()).toBe(201);const denied=await staff.request.post('http://127.0.0.1:3000/rpc/owner_update_staff',{headers:{Authorization:'Bearer '+access},data:{p_staff_id:owner.d.staff[0].id,p_name:'Forbidden',p_active:false}});expect(denied.status()).toBe(403);expect((await staff.request.post('http://127.0.0.1:3000/rpc/owner_workspace',{headers:{Authorization:'Bearer '+access},data:{p:{}}})).status()).toBe(403);
const elevate=await staff.request.patch('http://127.0.0.1:3000/business_members?user_id=eq.'+claims.sub,{headers:{Authorization:'Bearer '+access,Prefer:'return=representation'},data:{role:'owner'}});expect([200,403]).toContain(elevate.status());if(elevate.status()===200)expect(await elevate.json()).toEqual([]);await staff.goto('/?view=hq');await expect(staff.locator('#ownerAuthGate')).toBeVisible();await expect(staff.locator('#ownerAppShell')).toBeHidden();expect((await rpc(page,'owner_dashboard')).staff[0].display_name).toBe('QA Professional');await staff.waitForLoadState('networkidle');}finally{await context.close();}});

test('new Owner link opened in a fresh browser reaches verified onboarding when redirect intent is lost',async({page,browser},info)=>{
 await isolate(page);const email='qa-root-'+info.project.name+'-'+Date.now()+'@example.invalid';await page.goto('/?view=hq');await page.locator('#ownerEmail').fill(email);await press(page,'#ownerTrialBtn',info);await expect(page.locator('#ownerAuthStatus')).toContainText('Trial link sent');const link=new URL(await mailLink(page,email));link.searchParams.set('redirect_to','http://127.0.0.1:4173/');
 const context=await browser.newContext({...info.project.use}),target=await context.newPage();try{await isolate(target);await target.goto(link.href);await expect(target.locator('#salesEntry')).toBeHidden();await expect(target.locator('#ownerAuthStatus')).toContainText('Sign-in verified');await expect(target.locator('#setupCreate')).toBeVisible();await expect(target.locator('#ownerAppShell')).toBeHidden();expect(new URL(target.url()).hash).toBe('');await target.reload();await expect(target.locator('#setupCreate')).toBeVisible();await target.locator('#setupBusiness').fill('QA Root Callback');await target.locator('#setupSlug').fill('qa-root-'+info.project.name+'-'+Date.now());await target.locator('#setupStaff').fill('QA Professional');await target.locator('#setupService').fill('QA Service');await press(target,'#setupCreate',info);await expect(target.locator('#ownerAppShell')).toBeVisible();expect((await rpc(target,'owner_dashboard')).business.name).toBe('QA Root Callback');await target.waitForLoadState('networkidle');}finally{await context.close();}
});

test('existing Owner root callback opened in a fresh browser verifies membership and enters dashboard',async({page,browser},info)=>{
 const f=await onboard(page,info);await page.request.post('http://127.0.0.1:9999/otp',{data:{email:f.email,create_user:false}});const link=new URL(await mailLink(page,f.email));link.searchParams.set('redirect_to','http://127.0.0.1:4173/?view=booking&manage=11111111-1111-4111-8111-111111111111&next=https%3A%2F%2Fexample.invalid');const context=await browser.newContext({...info.project.use}),target=await context.newPage();try{await isolate(target);await target.goto(link.href);await expect(target.locator('#salesEntry')).toBeHidden();await expect(target.locator('#ownerAppShell')).toBeVisible();await expect(target.locator('#setupCreate')).toHaveCount(0);expect((await rpc(target,'owner_dashboard')).business.id).toBe(f.d.business.id);expect(new URL(target.url()).origin).toBe('http://127.0.0.1:4173');expect(new URL(target.url()).searchParams.has('next')).toBe(false);expect(new URL(target.url()).searchParams.has('manage')).toBe(false);await expect(target.locator('#guestManageDate')).toHaveCount(0);expect(new URL(target.url()).hash).toBe('');await target.reload();await expect(target.locator('#ownerAppShell')).toBeVisible();expect((await rpc(target,'owner_dashboard')).business.id).toBe(f.d.business.id);await target.waitForLoadState('networkidle');}finally{await context.close();}
});

test('query callback errors and unsupported PKCE codes never count as Owner login',async({page},info)=>{await isolate(page);for(const query of ['error=access_denied&error_code=otp_expired&error_description=redacted','code=unsupported-synthetic-code']){await page.goto('/?'+query);await expect(page.locator('#salesEntry')).toBeHidden();await expect(page.locator('#ownerAuthGate')).toBeVisible();await expect(page.locator('#ownerAppShell')).toBeHidden();await expect(page.locator('#ownerAuthStatus')).toContainText('fresh secure link');expect(new URL(page.url()).searchParams.has('code')).toBe(false);expect(new URL(page.url()).searchParams.has('error_description')).toBe(false);expect(await token(page)).toBeNull();}});

test('a consumed real magic link cannot reopen an authenticated workspace',async({page,browser},info)=>{const f=await onboard(page,info);const context=await browser.newContext({...info.project.use}),target=await context.newPage();try{await isolate(target);await target.goto(f.link);await expect(target.locator('#ownerAuthGate')).toBeVisible();await expect(target.locator('#ownerAppShell')).toBeHidden();await expect(target.locator('#ownerAuthStatus')).toContainText('invalid or expired');expect(await token(target)).toBeNull();expect(new URL(target.url()).hash).toBe('');await target.waitForLoadState('networkidle');}finally{await context.close();}});

test('Owner identity network failure never displays a verified dashboard or onboarding',async({page},info)=>{await onboard(page,info);await page.route('**/auth/v1/user',route=>route.abort('failed'));await page.reload();await expect(page.locator('#ownerAuthGate')).toBeVisible();await expect(page.locator('#ownerAppShell')).toBeHidden();await expect(page.locator('#ownerAuthStatus')).toContainText('could not be verified');await expect(page.locator('#setupCreate')).toHaveCount(0);expect(await token(page)).toBeNull();});

test('workspace load and stale-write isolation',async({page},info)=>{
 await onboard(page,info,'barber','load');
 const post=async(p,access)=>page.request.post('http://127.0.0.1:3000/rpc/owner_workspace',{headers:{Authorization:'Bearer '+access},data:{p}});
 const access=await token(page);
 expect([401,403]).toContain((await post({},anon)).status());
 const row={op:'save',kind:'inventory',label:'Shampoo',amount:4,target:8};
 const id=await rpc(page,'owner_workspace',{p:row});
 const attempts=await Promise.all(Array.from({length:8},(_,i)=>post({...row,id,version:1,amount:i},access)));
 expect(attempts.filter(r=>r.status()===200)).toHaveLength(1);
 expect(attempts.filter(r=>r.status()===400)).toHaveLength(7);
 const times=[];
 for(let n=0;n<4;n++)await Promise.all(Array.from({length:10},async()=>{
  const start=Date.now();const data=await rpc(page,'owner_workspace',{p:{}});
  expect(data.items[0].version).toBe(2);times.push(Date.now()-start);
 }));
 console.log('Isolated 40 reads at concurrency 10, p95 ms',times.sort((a,b)=>a-b)[37]);
});

test('persistent locations stock targets and scenarios survive refresh',async({page},info)=>{
 await onboard(page,info,'barber','plans');
 for(const kind of ['locations','inventory','goals','simulator']){
  await module(page,kind,info);
  await page.locator('#recordName').fill('Sample '+kind);
  if(kind!=='locations'){
   await page.locator('.pilot-tool input').first().fill('3');
   await page.locator('.pilot-tool input').last().fill('8');
   if(kind!=='goals')await page.locator('#recordSite').selectOption({label:'Sample locations'});
  }
  await press(page,'[data-record=save]',info);
  await expect(page.locator('.saved-plans article')).toContainText('Sample '+kind);
 }
 await page.reload();await expect(page.locator('#ownerAppShell')).toBeVisible();
 await module(page,'inventory',info);
 await expect(page.locator('.saved-plans article')).toContainText('order 5');
 await press(page,'[data-record=edit]',info);
 await page.locator('.pilot-tool input').first().fill('7');
 await press(page,'[data-record=save]',info);
 await expect(page.locator('.saved-plans article')).toContainText('order 1');
 page.once('dialog',d=>d.accept());await press(page,'[data-record=archive]',info);
 await expect(page.locator('.saved-plans article')).toHaveCount(0);
});

test('standalone pilot existing account sign-in and tenant match',async({page},info)=>{
 const f=await onboard(page,info,'barber','standalone');
 await page.goto('http://127.0.0.1:4174/?view=hq');
 await expect(page.locator('#ownerTrialBtn')).toHaveCount(0);
 await page.locator('#ownerEmail').fill(f.email);
 await press(page,'#ownerLoginBtn',info);
 await expect(page.locator('#ownerAuthStatus')).toContainText('Secure sign-in link sent');
 const once=await mailLink(page,f.email);
 await page.goto(once);
 await expect(page.locator('#ownerAppShell')).toBeVisible();
 const replay=await page.request.get(once,{maxRedirects:0});
 expect(replay.headers().location||'').not.toContain('access_token=');
 expect(replay.status()>=400||/error/.test(replay.headers().location||'')).toBeTruthy();
 expect(new URL(page.url()).port).toBe('4174');
 expect(new URL(page.url()).hash).toBe('');
 expect((await rpc(page,'owner_dashboard')).business.id).toBe(f.d.business.id);
 await module(page,'inventory',info);
 await expect(page.locator('#recordName')).toBeVisible();
});

test('site calendar and stock receipts use the signed salon',async({page},info)=>{
 const fixture=await onboard(page,info,'barber','operations');
 const initial=await rpc(page,'owner_operations',{p:{}});
 expect(initial.business).toBe(fixture.d.business.id);
 expect(initial.owner).toBe(true);
 expect(initial.staff.length).toBeGreaterThan(0);
 for(const k of ['locations','inventory']){
  await module(page,k,info);
  await page.locator('#recordName').fill('Branch '+k);
  if(k==='inventory'){
   await page.locator('.pilot-tool input').first().fill('4');
   await page.locator('.pilot-tool input').last().fill('10');
   await page.locator('#recordSite').selectOption({label:'Branch locations'});
  }
  await press(page,'[data-record=save]',info);
  await expect(page.locator('.saved-plans article')).toContainText('Branch '+k);
  const panel=page.locator('.site-operations');
  if(k==='locations'){
   await panel.getByLabel('Starts').fill('2037-01-05T10:00');
   await panel.getByLabel('Ends').fill('2037-01-05T16:00');
   await press(page,panel.getByRole('button',{name:'Schedule shift'}),info);
   await expect(panel.locator('[data-shift-site]')).toHaveCount(1);
   await press(page,panel.getByRole('button',{name:'Remove shift'}),info);
   await expect(panel.locator('[data-shift-site]')).toHaveCount(0);
   await panel.getByLabel('Concurrent shifts').fill('2');
   await press(page,panel.getByRole('button',{name:'Save capacity'}),info);
   await expect(panel).toContainText('2 chairs');
   await panel.getByLabel('First start').fill('2037-01-05T10:00');
   await panel.getByLabel('First end').fill('2037-01-05T16:00');
   await panel.getByLabel('Weeks including first').fill('3');
   await press(page,panel.getByRole('button',{name:'Schedule weekly'}),info);
   await expect(panel.locator('[data-shift-site]')).toHaveCount(3);
  }else{
   await panel.getByLabel('Supplier name').fill('Fixture supplier');
   await press(page,panel.getByRole('button',{name:'Add supplier'}),info);
   await expect(panel.getByRole('button',{name:'Receive stock'})).toBeVisible();
   await panel.getByLabel('Units').first().fill('3');
   await press(page,panel.getByRole('button',{name:'Receive stock'}),info);
   await expect(panel).toContainText('receive Fixture supplier');
   await expect(page.locator('.saved-plans article')).toContainText('7 on hand');
   await panel.getByLabel('Permanent SKU').fill('SALON-1');
   await panel.getByLabel('Standard cost').fill('250');
   await press(page,panel.getByRole('button',{name:'Save material details'}),info);
   const order=panel.getByRole('button',{name:'Record purchase order'});
   await order.locator('..').getByLabel('Units').fill('0.875');
   await press(page,order,info);
   await expect(panel).toContainText('Open order · 0.875');
   await press(page,panel.getByRole('button',{name:'Receive order'}),info);
   await expect(page.locator('.saved-plans article')).toContainText('7.875 on hand');
   await panel.getByLabel('Units on completion').fill('0.125');
   await press(page,panel.getByRole('button',{name:'Save recipe'}),info);
   await expect(panel).toContainText('0.125 pcs');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  }
 }
});

test('owner sandbox documents and simulation stay separated from production actions',async({page},info)=>{
 await onboard(page,info,'barber','simulation');
 const {handle}=await import('../../server/owner-priority.mjs');
 await page.route('**/api/owner-priority',async route=>{
  const auth=route.request().headers().authorization;
  const response=await handle(new Request(route.request().url(),{method:'POST',headers:{Authorization:auth}}),
   {NELA_SUPABASE_URL:'https://'+ 'b'.repeat(20)+'.supabase.co',NELA_PUBLISHABLE_KEY:'fixture'},(url,options)=>{
   if(url.endsWith('/auth/v1/user'))return fetch('http://127.0.0.1:9999/user',options);
   if(url.endsWith('/rest/v1/rpc/owner_priority'))return fetch('http://127.0.0.1:3000/rpc/owner_priority',options);
   throw Error('External call forbidden');
  });
  await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
 });
 await module(page,'autopilot',info);
 await press(page,'#intelligenceReview',info);
 await press(page,'#reviewPriority',info);
 await expect(page.locator('#priorityResult')).toContainText('Rules ·');
 await page.evaluate(()=>closeDrawer());
 await press(page,'[data-task="due"]',info);
 await expect(page.locator('#simQueue [role=status]')).toHaveText('No scheduled simulations.');
 await module(page,'money',info);
 await press(page,'#openSandbox',info);
 const click=async op=>{await press(page,'#testLedger [data-sim="'+op+'"]',info);};
 await click('start');
 await click('fail');
 await expect(page.locator('#testLedger')).toContainText('past_due');
 await click('settle');
 await expect(page.locator('#testLedger')).toContainText('Test access yes');
 await click('cancel');
 await click('resume');
 await expect(page.locator('#testLedger a[download]')).toHaveCount(5);
 await expect(page.locator('#ledgerStatus')).toHaveText('No live transaction.');
});
test('owner desk · location equipment and private analysis',async({page},info)=>{
 test.setTimeout(150000);
 await onboard(page,info,'barber','desk');
 const {default:AxeBuilder}=require('@axe-core/playwright');
 const findings=[];
 async function scan(id){
  const desk=page.locator('#salonDesk');
  await expect(desk).not.toBeEmpty();
  await expect(desk).not.toHaveAttribute('aria-busy','true');
  await expect(desk.locator('input:not([type=hidden]):not(label input),select:not(label select)')).toHaveCount(0);
  const a=await new AxeBuilder({page}).include('#salonDesk').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  findings.push(...a.violations.map(v=>[id,v.id,v.nodes.map(n=>n.target)]));
 }
 for(const [id,op,key,value] of [['locations','resource','label','Suite 1'],['operator','analyse','question','Review my inventory']]){
  await module(page,id,info);await press(page,'#deskOpen',info);
  const target='#salonDesk [data-op="'+op+'"]';
  await page.locator(target+' input[name="'+key+'"]').fill(value);
  await press(page,target+' button',info);
  await expect(page.locator('#deskMessage')).toContainText(/Recorded|Owner review/);
  await scan(id);
  if(id==='operator')await expect(page.locator('#salonDesk')).toContainText('Materials below target');
  await close(page);
 }
 for(const id of ['calendar','inventory','staff','customers','money','grow','impact','settings']){
  await module(page,id,info);await press(page,'#deskOpen',info);
  await scan(id);await close(page);
 }
 console.log('Desk scans',10,'findings',JSON.stringify(findings));
 expect(findings).toEqual([]);
});
test('visit builder · recover lookup, validate details and lock uncertain submission',async({page},info)=>{
 await isolate(page);
 let searches=0,submissions=0;
 await page.route('**/rpc/visit_options',route=>{
  searches++;
  return route.fulfill({status:searches===1?503:200,json:searches<3?[]:[{time:'10:00',prices:[1200,3000],total:4200,site:'qa'}]});
 });
 await page.route('**/rpc/reserve_visit',route=>{submissions++;return route.fulfill({status:503,json:{}});});
 await page.goto('/?view=booking');
 await page.waitForLoadState('networkidle');
 await page.evaluate(()=>buildVisit({business:{name:'QA'},staff:[{display_name:'QA',public_slug:'staff'}],services:[{name:'Cut',public_slug:'cut'}]}));
 const status=page.locator('#visitStatus');
 await press(page,'#moreParts',info);
 await expect(page.locator('#visitParts fieldset')).toHaveCount(3);
 await press(page,'#visitParts button',info);
 await page.locator('#visitSearch input').fill('2037-01-05');
 await press(page,'#visitSearch .primary',info);
 await expect(status).toContainText(/unavailable|nicht verfügbar/);
 await press(page,'#visitSearch .primary',info);
 await expect(status).toContainText(/No shared|Kein Termin/);
 await press(page,'#visitSearch .primary',info);
 const f=page.locator('#visitChoices');
 await expect(f.locator('select')).toBeVisible();
 await press(page,f.locator('button'),info);
 expect(submissions).toEqual(0);
 await f.locator('[name=guest]').fill('Synthetic Visit');
 await f.locator('[name=email]').fill('test@example.invalid');
 await f.locator('[type=checkbox]').check();
 await press(page,f.locator('button'),info);
 await expect(status).toContainText(/not confirmed|unbestätigt/);
 await expect(f.locator('button')).toBeDisabled();
 expect(submissions).toEqual(1);
});
