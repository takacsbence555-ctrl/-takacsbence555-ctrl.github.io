let routeRestoring=true;
const privateFragment=new URLSearchParams(location.hash.slice(1));
const stopKey=privateFragment.get('stop_marketing');
if(stopKey){history.replaceState(null,'',location.pathname+location.search);privateFragment.delete('stop_marketing');}
const withdrawalToken=privateFragment.get('withdraw_waitlist')||new URLSearchParams(location.search).get('withdraw_waitlist');
if(withdrawalToken){
 const clean=new URL(location.href);
 clean.searchParams.delete('withdraw_waitlist');if(privateFragment.has('withdraw_waitlist'))clean.hash='';
 history.replaceState(null,'',clean.pathname+clean.search+clean.hash);
}
window.__pendingModule = new URLSearchParams(location.search).get("module") || window.__pendingModule || "home";
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
function eurosToCents(v){const s=String(v??"").trim().replace(",",".");if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const [w,f=""]=s.split(".");const cents=Number(w)*100+Number((f+"00").slice(0,2));return Number.isSafeInteger(cents)?cents:null;}
const MONTHLY_PLAN_EUR=49;
function syncRevenueMath(){state.gap=state.target-state.forecast;}
function businessCurrency(){try{if($(".view:not(.hidden)")?.id==="booking")return bookingCurrency;if(!ownerDemoMode&&ownerDashboardData)return ownerDashboardData.business.currency||"EUR";}catch{}return "EUR";}
const money = (n) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: businessCurrency(),
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
const state = {
  module: "home",
  bookStep: 1,
  service: "",
  price: 0,
  barber: "",
  time: "",
  addon: 0,
  tip: 0,
  plan: "prepared",
  target: 25000,
  current: 21140,
  forecast: 23680,
  gap: 1320,
  opportunity: 1740,
  impact: 3320,
  appointments: 312,
  filled: 12,
  recoveredCustomers: 19,
  ownerHours: 13.8,
  liveSlotFilled: false,
  waitlistInvited: false,
  ownerPaymentRecorded: false,
  coreTab: "booking",
  recurringCreated: false,
  groupCreated: false,
  formSent: false,
  manualBooking: false,
  refundPending: false,
  poPrepared: false,
  loyaltyPoints: 420,
  packageCredits: 3,
  giftBalance: 65,
  guestBooking: null,
  guestDeposit: 0,
  guestPaymentStatus: "none",
  guestWaitlist: false,
  guestReview: false,
  guestMembership: false,
  guestGift: false,
  futureBooking: null,
  guestEvents: [],
  guestLang: "EN",
  cutMemory: { service:"Skin Fade", barber:"Demo Barber A", time:"16:15" },
  permissions: {
    marketing: true,
    discount: true,
    waitlist: true,
    rebooking: true,
    reviews: true,
    reactivation: true,
    inventory: false,
    refund: false,
    schedule: false,
    price: false,
  },
};

const STORAGE_KEY="operator-demo-state-v2";
const PERSIST_KEYS=["demoSettings","plan","target","current","forecast","gap","opportunity","impact","appointments","filled","recoveredCustomers","ownerHours","liveSlotFilled","waitlistInvited","ownerPaymentRecorded","recurringCreated","groupCreated","formSent","manualBooking","refundPending","poPrepared","loyaltyPoints","packageCredits","giftBalance","guestBooking","guestDeposit","guestPaymentStatus","guestWaitlist","guestReview","guestMembership","guestGift","futureBooking","guestLang","cutMemory","guestEvents"];
const PRIVATE_GUEST_KEYS=["guestBooking","guestEvents","futureBooking","guestWaitlist","guestReview"];
const GUEST_SESSION_KEY="kavelyq-guest:"+(new URLSearchParams(location.search).get("salon")||"demo-studio");
function saveDemoState(){
  const safe={}; PERSIST_KEYS.filter(k=>!PRIVATE_GUEST_KEYS.includes(k)).forEach(k=>safe[k]=state[k]);
  try{const guest={};PRIVATE_GUEST_KEYS.forEach(k=>guest[k]=state[k]);sessionStorage.setItem(GUEST_SESSION_KEY,JSON.stringify(guest))}catch(e){}
  if(document.documentElement.hasAttribute("data-invite-only"))return;
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(safe))}catch(e){}
}
function loadDemoState(){
  try{const saved=document.documentElement.hasAttribute('data-invite-only')?null:JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");if(saved){PRIVATE_GUEST_KEYS.forEach(k=>delete saved[k]);Object.assign(state,saved);localStorage.setItem(STORAGE_KEY,JSON.stringify(saved));}const guest=JSON.parse(sessionStorage.getItem(GUEST_SESSION_KEY)||"null");if(guest)PRIVATE_GUEST_KEYS.forEach(k=>{if(guest[k]!==undefined)state[k]=guest[k]})}catch(e){}
}
function clearDemoState(){try{localStorage.removeItem(STORAGE_KEY);localStorage.removeItem("operator-demo-state-v1")}catch(e){}}
loadDemoState();
// Public demo is English-only. Migrate stale saved language from older builds.
state.guestLang = new URLSearchParams(location.search).get('lang')==='de'?'DE':'EN';

const deskLinks={
 calendar:['week','All locations · weekly calendar'],locations:['rooms','Rooms, equipment and prices'],
 inventory:['lots','Batches and stocktake'],staff:['team','Team commissions'],
 customers:['benefits','Loyalty and packages'],money:['sales','Test POS and accounting'],
 grow:['marketing','Campaigns and audience'],impact:['marketing','Campaign attribution'],
 settings:['directory','Directory and reviews'],operator:['advisor','Ask about my salon']
};
function deskButton(id){
 const link=deskLinks[id];return link?'<button type="button" class="secondary" id="deskOpen">'+link[1]+'</button>':'';
}
// Reconcile only the visible synthetic EUR window. Never send or store pasted text.
function compareTestStatement(ledger,text,limit=200){
 if(typeof text!=='string'||text.length>120*limit||!text.trim())throw Error('format');
 const entries=text.trim().split(/\r?\n/);
 if(entries.length>limit)throw Error('size');
 const expected=new Map(ledger.map(r=>[r.document.number,r.cents]));
 if(expected.size!==ledger.length)throw Error('ambiguous');
 const seen=new Set(),different=[],unknown=[];
 for(const raw of entries){
  const pair=/^(TEST-[a-zA-Z0-9-]{1,48});(-?[1-9]\d{0,8})$/.exec(raw.trim());
  if(!pair||seen.has(pair[1]))throw Error('format');
  const id=pair[1];seen.add(id);
  if(!expected.has(id))unknown.push(id);
  else if(expected.get(id)!==Number(pair[2]))different.push(id);
  expected.delete(id);
 }
 return {missing:[...expected.keys()],different,unknown};
}
async function sandboxBook(page,current,business){
 const rows=[],seen=new Set();
 let cursor={p_before:null,p_last:null};
 for(;;){
  if(!current())throw Error('expired');
  const batch=await page(cursor);
  if(!current()||batch?.business!==business||!Array.isArray(batch.rows)||batch.rows.length>201)throw Error('scope');
  for(const row of batch.rows.slice(0,200)){
   if(!row.id||seen.has(row.id)||!row.created||!Number.isSafeInteger(row.cents))throw Error('invalid');
   seen.add(row.id);rows.push(row);
  }
  if(batch.rows.length<=200)return rows;
  if(rows.length>=10000)throw Error('limit');
  cursor={p_before:rows.at(-1).created,p_last:rows.at(-1).id};
 }
}
function allocationCsv(rows){
 const header='document;original;utc;type;gross_cents;tax_cents;net_cents;tax_bps;currency;staff;assistant;commission_bps;share_bps;primary_cents;assistant_cents;allocation';
 return [header,...rows.map(r=>{
  const x=r.document.allocation;
  return [r.document.number,r.document.originalNumber||'',new Date(r.created).toISOString(),r.kind,r.cents,r.tax_cents,r.cents-r.tax_cents,r.tax_bps,'EUR',x?.staff,x?.assistant,x?.rateBps,x?.shareBps,x?.primaryCents,x?.assistantCents,x?'test':'legacy_review'].map(v=>{
   const value=String(v??'');
   if(!/^(?:-?[0-9]+|[a-zA-Z0-9][a-zA-Z0-9_:.-]*)?$/.test(value))throw Error('cell');
   return value;
  }).join(';');
 })].join('\r\n');
}
function testSaleWindow(rows){
 const remaining=new Map(),groups=new Map();
 for(const r of rows){
  if(r.cents>0)remaining.set(r.id,r.cents);
  const t=groups.get(r.tax_bps)||{gross:0,tax:0};
  t.gross+=r.cents;t.tax+=r.tax_cents;groups.set(r.tax_bps,t);
 }
 for(const r of rows)if(r.cents<0&&remaining.has(r.reference)){
  remaining.set(r.reference,remaining.get(r.reference)+r.cents);
 }
 return {remaining,groups};
}
function planningReview(f,format){
 const weeks=f?.history;
 const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=Math.floor(Number.MAX_SAFE_INTEGER/32);
 const minutes=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
 if(!Array.isArray(weeks)||weeks.length!==8||!Array.from(weeks).every(valid)||!valid(f.next30)||
    !minutes(f.scheduled_minutes)||!minutes(f.reserved_minutes))return '<p>Planning unavailable. Check weekly values and shifts.</p>';
 const sum=i=>weeks.slice(i,i+4).reduce((a,b)=>a+b,0);
 const recent=sum(0),previous=sum(4);
 const amount=c=>escLive(format(c));
 // Four historical one-week forecasts. At each origin, use only the preceding four weeks.
 const errors=weeks.slice(0,4).map((actual,i)=>Math.abs(actual-Math.round(sum(i+1)/4)));
 const mae=Math.round(errors.reduce((a,b)=>a+b,0)/4);
 const evidence=weeks.filter(n=>n>0).length>=4;
 const assigned=f.scheduled_minutes,reserved=f.reserved_minutes;
 const direction=recent===previous?'unchanged':recent>previous?'up':'down';
 const next=!assigned?'Enter shifts before reviewing capacity.':
   reserved>=assigned?'Check overlapping commitments and shift coverage before offering more slots.':
   recent<previous?'Review service mix and unfilled shifts before preparing a rebooking draft.':
   'Review open shifts and waitlist matches before adding hours.';
 return '<p>Completed last 28 days '+amount(recent)+' · Previous '+amount(previous)+' · '+direction+' by '+amount(Math.abs(recent-previous))+'</p>'+
  (evidence?'<p>Weighted next four weeks '+amount(Math.round((2*recent+previous)/3))+' · recent four weeks count twice. Four historical weekly checks using preceding four-week means had an average absolute error of '+amount(mae)+'. This checks a weekly baseline, not the four-week estimate.</p>':'<p>Fewer than four weeks with positive completed value. Estimate withheld.</p>')+
  '<p>Next 30 days · booked '+amount(f.next30)+' · '+Math.round(reserved/60)+' reserved hours and '+Math.round(assigned/60)+' assigned shift hours. '+next+'</p>'+
  '<p>Shift totals can overlap and omit unassigned hours. These figures do not establish availability, profit or annual seasonality. No action taken.</p>';
}
async function openDesk(){
 const [view,title]=deskLinks[state.module],epoch=ownerSessionEpoch,business=ownerDashboardData.business.id;
 openDrawer('<h2>'+title+'</h2><p role="status" id="deskMessage"></p><div id="salonDesk"></div>');
 const revision=drawerRevision,box=$('#salonDesk'),status=$('#deskMessage');
 const current=()=>epoch===ownerSessionEpoch&&revision===drawerRevision&&box.isConnected&&ownerDashboardData?.business.id===business;
 const escape=escLive,fmt=n=>money(Number(n)/100);
 const input=(key,label,type='text',extra='')=>'<label>'+label+'<input name="'+key+'" type="'+type+'" '+extra+' required></label>';
 const num=(key,label,max=10000000,min=0,step=1)=>input(key,label,'number','min="'+min+'" max="'+max+'" step="'+step+'"');
 const pick=(key,label,rows,empty='',multi=false)=>'<label>'+label+'<select name="'+key+'" '+(multi?'multiple size="4"':empty?'':'required')+'>'+(empty?'<option value="">'+empty+'</option>':'')+rows.map(r=>'<option value="'+escape(r.id??r)+'">'+escape(r.name??r)+'</option>').join('')+'</select></label>';
 const form=(op,fields,label,attrs='')=>'<form data-op="'+op+'" '+attrs+'>'+fields+'<button type="submit" class="secondary">'+label+'</button></form>';
 const hidden=(key,v)=>'<input type="hidden" name="'+key+'" value="'+escape(v)+'">';
 const record=id=>hidden('id',id);
 const download=(name,data,title)=>'<a download="'+name+'" href="data:text/plain;charset=utf-8,'+encodeURIComponent(data)+'">'+title+'</a>';
 const site=(a,label='Main salon')=>pick('site','Location',a.sites,label);
 let busy=false,filter={},message='',lastQuestion='';
 const localChat=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('localChat')==='1';
 function render(a,d){
  const employee=pick('staff','Team member',a.staff),client=pick('customer','Customer',a.clients);
  const service=pick('service','Service',a.services),units=num('units','Units',1000000,0.001,0.001);
  const ref=input('booking','Booking UUID','text','maxlength="36"');
  const label=(rows,id)=>escape(rows.find(x=>x.id===id)?.name||'Main salon');
  let html='';
  if(view==='week'){
   const totals=new Map();
   for(const v of a.visits){
    const key=v.site||'Main salon',t=totals.get(key)||{done:0,planned:0,cancelled:0};
    if(v.state==='completed')t.done+=Number(v.cents);
    if(v.state==='confirmed')t.planned+=Number(v.cents);
    if(v.state==='cancelled')t.cancelled++;
    totals.set(key,t);
   }
   html=form('filter',site(a,'All locations')+input('day','Week starting','date','value="'+escape(a.day)+'"'),'Show week')+
    '<p>'+escape(a.zone)+' · '+a.visits.length+' bookings</p>'+
    [...totals].map(([key,t])=>'<p>'+escape(key)+' · Completed value '+escape(fmt(t.done))+' · Scheduled '+escape(fmt(t.planned))+' · Cancellations '+t.cancelled+'</p>').join('')+
    a.visits.map(x=>'<article><b>'+escape(new Date(x.start).toLocaleString('en-GB',{timeZone:a.zone}))+' · '+escape(x.site||'Main salon')+'</b><p>'+escape(x.staff)+' · '+escape(x.service)+' · '+escape(x.state)+' · '+escape(fmt(x.cents))+(x.part?' · Part '+x.part:'')+'</p><small>'+escape(x.id)+'</small></article>').join('')+
    '<h3>Multi-service appointment</h3><p>Services run in sequence for the same customer and team member. Each segment has its own booking.</p>'+
    form('bundle',site(a)+client+employee+input('start','Local start · '+escape(a.zone),'datetime-local')+service+pick('second','Next service',a.services,'None')+pick('third','Third service',a.services,'None'),'Reserve visit');
  }
  if(view==='rooms'){
   html=form('resource',site(a)+pick('kind','Type',['room','equipment','chair'])+input('label','Resource name','text','maxlength="60"'),'Add resource')+
   form('offer',site(a)+service+num('cents','Location price in cents',100000000)+pick('enabled','Availability',[{id:'true',name:'Available'},{id:'false',name:'Unavailable'}])+pick('resources','Required resources at this location',a.resources.map(r=>({id:r.id,name:r.label+' · '+r.kind})), '',true),'Save offering')+
   a.catalog.map(o=>'<p>'+label(a.sites,o.site)+' · '+label(a.services,o.service)+' · '+(o.enabled?escape(fmt(o.cents)):'Closed')+' · '+o.resources.map(id=>escape(a.resources.find(r=>r.id===id)?.label)).join(', ')+'</p>').join('');
  }
  if(view==='lots'){
   html='<p>FIFO and moving weighted-average values use recorded costs. Expired lots are excluded from normal consumption. Dispose of expired batches before reconciling counts.</p>';
   if(a.stock.length)html+=form('scan',input('sku','Scan SKU or enter manually','text','maxlength="48" autocomplete="off"'),'Find count field');
   for(const i of a.stock){
    const fixed=hidden('item',i.id)+hidden('version',i.version);
    html+='<h3>'+escape(i.name)+'</h3><p>On hand '+i.balance+' · FIFO '+escape(fmt(i.fifo))+' · Average '+escape(fmt(i.average))+'</p>';
    if(i.order)html+=form('partial',fixed+hidden('order',i.order.id)+input('batch','Batch code','text','maxlength="60"')+input('expires','Expiry','date')+num('units','Remaining order · '+i.order.units,i.order.units,0.001,0.001),'Receive batch');
    html+=form('count',fixed+num('units','Counted stock',1000000000,0,0.001),'Reconcile count');
    for(const lot of i.lots)html+='<p>'+escape(lot.label)+' · '+lot.remaining+' · '+escape(lot.expires||'No expiry recorded')+'</p>'+form('dispose',fixed+hidden('lot',lot.id)+pick('reason','Reason',['waste','return'])+units,'Record removal');
   }
   if(!a.stock.length)html+='<p>Configure a material and supplier in Inventory first.</p>';
  }
  if(view==='team'){
   html=form('commission',employee+input('day','Effective from','date')+num('bps','Commission in basis points · 100 = 1%',10000),'Save rate')+
   '<h3>Last 30 days · estimated commission</h3>'+d.performance.map(t=>'<p>'+escape(t.display_name)+' · '+t.visits+' visits · '+escape(fmt(t.gross))+' · '+escape(fmt(t.commission))+' commission</p>').join('');
  }
  if(view==='team'&&d.team?.periods){
   html+='<h3>Leave and cover</h3><p>Cover moves existing visits only. Removing leave does not move them back.</p>'+
    form('leave',pick('site','Time reference for staff leave',a.sites,'Salon · '+a.zone)+employee+pick('cover','Cover',a.staff,'No existing visits')+input('start','From','datetime-local')+input('end','Until','datetime-local'),'Record leave')+
    d.team.periods.map(l=>form('remove_leave',record(l.id)+'<p>'+label(a.staff,l.staff)+' · '+escape(l.start)+' – '+escape(l.end)+'</p>','Remove leave')).join('');
   if(a.sites.length&&d.team.members.length)html+='<h3>Site supervisors</h3><p>View occupancy and confirm pending appointments only.</p>'+form('delegate',pick('site','Location',a.sites)+pick('member','Staff account',d.team.members),'Grant access');
   html+=d.team.delegates.map(t=>form('revoke',hidden('member',t.member)+hidden('site',t.site)+'<p>'+label(a.sites,t.site)+' · '+escape(t.member)+'</p>','Revoke access')).join('');
  }
  if(view==='benefits'){
   html='<p>Internal credits only. Gift balances use cents. Memberships and packages use visits. No payment is taken.</p>'+
    '<p>Automatic points per completed visit · '+(d.loyalty?.points||0)+'</p>'+
    form('loyalty',num('units','Points per future visit · 0 disables',10000)+num('days','Validity in days',3650,1),'Set earning rule')+
    form('issue',client+pick('kind','Benefit',['points','membership','gift','package'])+pick('service','Limit to service',a.services,'Any service')+num('units','Issue amount',10000000,1)+input('expires','Valid through','date'),'Issue credit')+
    d.benefits.map(t=>'<p>'+label(a.clients,t.customer)+' · '+t.kind+' · '+t.balance+' · '+t.expires+'</p>'+form('redeem',record(t.id)+hidden('version',t.version)+ref+num('units','Use amount',t.balance,1),'Redeem credit')).join('');
  }
  if(view==='marketing'){
   html='<p>Approved campaigns simulate automatically while this panel stays open and idle. Consent checked at simulation time. No delivery. Last simulated campaign within 14 days. Associated value is not incremental revenue.</p>'+
   form('campaign',input('title','Campaign title','text','maxlength="80"')+pick('segment','Audience',['due','regular','new','all'])+num('cost','Planned cost in cents')+input('due','Scheduled time · '+escape(a.zone),'datetime-local'),'Prepare campaign')+
   form('process','','Simulate due campaigns')+
   d.campaigns.map(c=>'<article><h3>'+escape(c.title)+'</h3><p>'+c.status+' · '+escape(c.segment||'')+' · '+escape(c.due||'')+' · '+c.audience+' eligible · '+c.conversions+' completions · '+escape(fmt(c.gross))+' · ROI proxy '+(c.roi==null?'unavailable':c.roi+'%')+'</p>'+
    (c.status==='draft'?form('approve',record(c.id),'Approve simulation'):'')+(['approved','draft'].includes(c.status)?form('cancel',record(c.id),'Cancel campaign'):'')+'</article>').join('');
  }
  if(view==='directory'){
   html='<p>Directory requires separately enabled public booking. Only approved reviews appear. Check for personal data before publication.</p>'+
    form('listing',input('city','City','text','maxlength="64" value="'+escape(d.listing?.city||'')+'"')+pick('enabled','Visibility',[{id:'false',name:'Private'},{id:'true',name:'List when eligible'}]),'Save directory settings')+
    d.ratings.map(r=>'<p>'+escLive(r.stars)+'/5 · '+escape(r.text)+' · '+r.state+'</p>'+form('moderate',record(r.id)+pick('state','Decision',['hidden','published']),'Moderate review')).join('');
  }
  if(view==='sales'&&ownerDashboardData.business.currency&&ownerDashboardData.business.currency!=='EUR'){
   html='<p role="status">Test checkout is available for EUR salons only. Your existing business currency is unchanged.</p>';
  }else if(view==='sales'){
   const {remaining,groups}=testSaleWindow(d.ledger);
   const csv=['document;original;date;type;gross_cents;tax_cents;net_cents;bps;currency',...d.ledger.map(r=>[r.document.number,r.document.originalNumber||'',r.created,r.kind,r.cents,r.tax_cents,r.document.net,r.tax_bps,'EUR'].join(';'))].join('\r\n');
   html='<p>TEST ONLY · EUR · No payment, tax invoice or fiscal receipt. Latest 200 sandbox events.</p>'+
    [...groups].map(([rate,t])=>'<p>'+Number(rate)/100+'% · Gross '+escape(fmt(t.gross))+' · Tax '+escape(fmt(t.tax))+' · Net '+escape(fmt(t.gross-t.tax))+'</p>').join('')+
    '<details><summary>Compare test statement</summary><label>One test document and signed cents per line, e.g. TEST-1;1200. Synthetic entries only. Checks this window only.<textarea id="testStatement" maxlength="24000" autocomplete="off" spellcheck="false"></textarea></label><button class="secondary" type="button" id="compareTest">Compare locally</button><p role="status" id="comparison"></p></details>'+
    '<details><summary>Full test ledger · up to 10,000 rows</summary><button type="button" class="secondary" id="readBook">Load test allocations</button><div id="bookResult" role="status"></div></details>'+
    download('sandbox.csv',csv,'Save accounting sample')+form('sale',ref+pick('kind','Operation',['deposit','balance','no_show'])+num('units','Amount in cents',100000000,1)+num('bps','Tax basis points · 100 = 1%',10000),'Simulate transaction')+
    d.ledger.map(r=>'<p>'+escape(r.document.number)+' · '+r.kind+' · EUR '+(r.cents/100).toFixed(2)+' · '+download('simulation.json',JSON.stringify(r.document,null,2),'Save draft')+'</p>'+
     (remaining.get(r.id)>0?form('sale',record(r.id)+hidden('booking',r.booking)+hidden('kind','refund')+num('units','Refund cents',remaining.get(r.id),1),'Simulate refund'):'')).join('');
  }
  if(view==='advisor'){
   html='<p>Ask about revenue, rebooking, capacity or inventory. Only the topic and aggregate figures are saved. '+(localChat?'Local chat enabled. Do not enter personal data.':'Questions stay in this browser.')+'</p>'+
    form('analyse',input('question','Business question','text','maxlength="240"'),'Analyse')+
    d.memory.map((r,j)=>{
     const prior=d.memory.slice(j+1).find(x=>x.topic===r.topic),n=r.facts[r.topic],format=x=>r.topic==='revenue'?fmt(x):String(x);
     const prompts={capacity:'Upcoming confirmed visits in 7 days. Review shifts and open chairs.',inventory:'Materials below target. Review purchase orders.',rebook:'Overdue customers with consent. Prepare a due campaign for approval.',revenue:'Completed value in 30 days. Review service mix and capacity.'};
     return '<p>'+escape(r.created)+' · '+escape(format(n))+' · '+prompts[r.topic]+(prior?' Previous '+escape(format(prior.facts[r.topic])):'')+'</p>';
    }).join('')+(d.memory[0]?.topic==='rebook'&&d.memory[0].facts.rebook>0?
     form('campaign',hidden('segment','due')+hidden('title','Operator rebooking review')+num('cost','Planned campaign cents')+input('due','Simulation time','datetime-local'),'Prepare draft for approval in Grow'):'')+form('forget','','Clear analysis history');
  }
  const o=d.operations;
  if(o){
   if(view==='rooms'&&a.resources.length){
    const choices=a.resources.map(t=>({name:t.label,id:t.id})),display=id=>escape(a.resources.find(r=>r.id===id)?.label||'—');
    html+=form('maintenance',pick('id','Resource under maintenance',choices)+pick('spare','Dedicated spare of same kind at same location',choices,'Block bookings')+input('start','Start · '+a.zone,'datetime-local')+input('end','End · '+a.zone,'datetime-local')+'<p>Existing bookings and active offers take priority. Windows are fixed once saved.</p>','Schedule maintenance')+
     (d.portal?.maintenance||[]).map(t=>'<p>'+display(t.resource)+' → '+display(t.spare)+' · '+escape(t.start)+' – '+escape(t.end)+'</p>').join('');
   }
   if(view==='lots'){
    html+='<h3>Count records and supplier credits</h3>'+o.counts.map(t=>'<p>'+label(a.stock,t.item)+' · '+t.expected+' → '+t.counted+' · '+escape(t.closed)+'</p>').join('')+
    o.credits.map(t=>'<p>'+escape(t.id)+' · Expected '+escape(fmt(t.expected))+'</p>'+(t.received===null?
     form('credit',record(t.id)+input('reference','Supplier credit reference','text','maxlength="80"')+num('cents','Actual credit in cents'),'Reconcile'):
     '<p>'+escape(t.reference)+' · Difference '+escape(fmt(t.received-t.expected))+'</p>')).join('');
   }
   if(view==='benefits'){
    if(Array.isArray(d.requests))html+=form('stop_link',pick('id','Consenting customer',a.clients),'Create private opt-out link')+
     d.requests.map(r=>'<p>'+label(a.clients,r.customer)+' · '+escape(r.kind)+' · '+Number(r.units)+' · '+escape(r.booking)+'</p>'+form('approve_request',record(r.id),'Approve redemption')+form('decline_request',record(r.id),'Decline request')).join('');
    html+=form('pass',pick('id','Verified customer',a.clients)+'<p>Verify identity in person first. Share privately. Replaces any unused code.</p>','Issue one-time balance code')+'<h3>Transfers and manual renewals</h3><p>No charge. Renewal issues a new allotment immediately.</p>'+
    d.benefits.filter(t=>t.kind==='gift').map(t=>form('transfer_gift',record(t.id)+hidden('version',t.version)+'<p>From '+label(a.clients,t.customer)+' · '+escape(fmt(t.balance))+'</p>'+pick('customer','Recipient',a.clients.filter(c=>c.id!==t.customer))+num('units','Cents to transfer',t.balance,1),'Transfer credit')).join('')+
    o.memberships.map(t=>form('renew',record(t.id)+hidden('version',t.version)+'<p>'+label(a.clients,t.customer)+' · '+t.issued+' visits · '+escape(t.expires)+'</p>'+input('expires','New expiry','date'),'Renew membership')).join('');
   }
   if(view==='team'){
    html+='<h3>Share estimated commission</h3>'+form('split',input('id','Completed appointment UUID')+pick('staff','Second team member',a.staff)+num('bps','Share of commission in basis points',9999,1),'Set split')+
    o.splits.map(x=>{const share=Math.round(x.pool*x.bps/10000);return '<p>'+escape(x.id)+' · '+label(a.staff,x.staff_id)+' '+escape(fmt(x.pool-share))+' · '+label(a.staff,x.assistant)+' '+escape(fmt(share))+'</p>';}).join('');
   }
   if(view==='marketing'){
    html+=(d.portal?.variants||[]).map(t=>'<h4>'+escape(t.title)+'</h4><p>A · '+escape(t.message)+' ('+t.first_count+') · B · '+escape(t.variant_b||'—')+' ('+t.second_count+')</p>'+(t.status==='draft'?form('variant',record(t.id)+'<label>Alternative message (blank disables split)<textarea name="message" maxlength="1000">'+escape(t.variant_b||'')+'</textarea></label>','Update simulated A/B test'):'')).join('')+'<h3>Campaign templates</h3>'+form('template',input('title','Title (same title updates template)','text','maxlength="80"')+pick('segment','Segment',['all','due','regular','new'])+'<label>Message<textarea name="message" maxlength="1000" required></textarea></label>','Save template')+
    o.templates.map(t=>form('schedule',record(t.id)+'<h4>'+escape(t.title)+' · '+t.segment+'</h4><p>'+escape(t.message)+'</p>'+num('cost','Planned cost in cents')+input('due','Local time','datetime-local'),'Create campaign draft')).join('');
   }
   if(view==='directory'){
    if(d.listing)html+=form('profile','<p>Publish coordinates only with permission.</p><label>Public description<textarea name="bio" maxlength="500" required>'+escape(d.listing.bio||'')+'</textarea></label>'+num('latitude','Latitude',90,-90,0.00001)+num('longitude','Longitude',180,-180,0.00001),'Save profile');
    html+=(d.portal?.log||[]).map(t=>'<p>'+escape(t.changed)+' · '+escape(t.review.slice(0,8))+' · '+escape(t.decision)+(t.appealed?' · appeal':'')+(t.flagged?' · reported':'')+'</p>').join('');
    html+=o.replies.map(t=>form('reply',record(t.id)+'<p>'+(t.flagged?'Reported · ':'')+escape(d.ratings.find(x=>x.id===t.id)?.text||'')+'</p><label>Reply for moderation<textarea name="reply" maxlength="500">'+escape(t.reply||'')+'</textarea></label>','Submit for moderation')).join('');
   }
   if(view==='advisor'||state.module==='impact'){
    html+='<h3>Planning estimates</h3>'+planningReview(o.forecast,fmt)+
    '<h3>Rebooking decision</h3><p>Execution creates a campaign draft only. A second approval is required in Grow. Reversal is available until processing.</p>'+
    form('propose',num('cost','Budget in cents'),'Prepare decision')+
    o.proposals.map(r=>{
     const action={draft:'authorize',approved:'execute',executed:'reverse'}[r.status];
     return '<p>'+escape(r.created)+' · '+r.status+' · Budget '+escape(fmt(r.cost))+' · Previous 30 days '+escape(fmt(r.baseline))+(r.observed==null?'':' · Subsequent completed value (up to 30 days) '+escape(fmt(r.observed)))+'</p>'+(action?form(action,record(r.id),{authorize:'Approve',execute:'Create draft',reverse:'Reverse draft'}[action]):'');
    }).join('');
   }
  }
  box.innerHTML=html;
  const readBook=box.querySelector('#readBook');
  if(readBook)readBook.onclick=async()=>{
   if(!current()||readBook.disabled)return;
   const out=box.querySelector('#bookResult');
   readBook.disabled=true;out.textContent='Loading…';
   try{
    const rows=await sandboxBook(p=>ownerRpc('sandbox_page',p),()=>current()&&readBook.isConnected,business);
    if(!current())return;
    const total=rows.reduce((n,r)=>n+r.cents,0),pool=rows.reduce((n,r)=>n+(r.document.allocation?.poolCents||0),0);
    out.innerHTML='<p>'+rows.length+' test entries · EUR cents '+total+' · allocated commission cents '+pool+' · legacy rows requiring review '+rows.filter(r=>!r.document.allocation).length+'</p>'+
      download('test-allocations.csv',allocationCsv(rows),'Save test allocations')+
      '<label>Full synthetic statement · TEST reference;cent amount<textarea maxlength="1200000"></textarea></label><button type="button" class="secondary">Compare all loaded rows locally</button><output></output>';
    out.querySelector('button').onclick=()=>{
     if(!current())return;
     const field=out.querySelector('textarea'),result=out.querySelector('output');
     try{
      const diff=compareTestStatement(rows,field.value,10000);
      result.textContent=Object.entries(diff).map(([k,v])=>k+' '+v.length).join(' · ')+' · No settlement verified.';
     }catch{result.textContent='Invalid or duplicate test entry.';}finally{field.value='';}
    };
   }catch{if(current())out.textContent='Could not load a complete test ledger. Check access or the 10,000-row limit.';}
   finally{readBook.disabled=false;}
  };
  const compare=box.querySelector('#compareTest');
  if(compare)compare.onclick=()=>{
   if(!current())return;
   const field=box.querySelector('#testStatement'),out=box.querySelector('#comparison');
   try{
    const diff=compareTestStatement(d.ledger,field.value);
    out.textContent=Object.entries(diff).filter(([,ids])=>ids.length).map(([k,ids])=>k+' · '+ids.join(', ')).join(' / ')||'Visible test entries match. No settlement verified.';
   }catch{out.textContent='Use up to 200 unique TEST references with signed whole cents.';}
   finally{field.value='';}
  };
  box.dirty=false;box.oninput=()=>{box.dirty=true;};
  if(filter.site&&box.querySelector('[data-op=filter]'))box.querySelector('[data-op=filter] select').value=filter.site;
  box.onsubmit=e=>{
   e.preventDefault();if(!current()||busy)return;
   const f=e.target,data=new FormData(f),p=Object.fromEntries(data);p.op=f.dataset.op;
   if(p.op==='scan'){
    const matches=a.stock.filter(i=>i.name.split(' · ').at(-1)===p.sku.trim().toUpperCase());
    status.textContent=matches.length===1?'Verify batch and count before submitting.':matches.length?'Multiple locations. Choose the material manually.':'No matching SKU.';
    if(matches.length===1){
     const target=[...box.querySelectorAll('form[data-op=count]')].find(row=>row.elements.namedItem('item').value===matches[0].id);
     target?.elements.units.focus();
    }
    return;
   }
   if(p.op==='filter'){filter={site:p.site||null,day:p.day};return run();}
   if(p.op==='offer')p.resources=data.getAll('resources');
   if(p.op==='bundle')p.services=[p.service,p.second,p.third].filter(Boolean);
   if(p.op==='dispose')p.op=p.reason==='return'&&o?'supplier_return':p.reason;
   if(p.op==='count'&&o)p.op='close_count';
   if(p.op==='sale'){
    p.requestKey=f.dataset.requestKey||=crypto.randomUUID();
    p.revision=Math.max(0,...d.ledger.filter(r=>r.booking===p.booking).map(r=>r.revision));
   }
   if(p.op==='analyse'){
    const q=p.question.toLowerCase();
    p.topic=/stock|inventory|material|bestand|készlet/.test(q)?'inventory':/rebook|return|due|vissza|wieder/.test(q)?'rebook':/capacity|visit|appointment|termin|kapacit/.test(q)?'capacity':/revenue|sales|umsatz|bevétel/.test(q)?'revenue':null;
    if(!p.topic&&/why|compare|before|and |what about|previous|trend|change|warum|vorher|miért|előző|változ/.test(q))p.topic=d.memory[0]?.topic;
    if(localChat){lastQuestion=p.question;if(!p.topic)p.topic=d.memory[0]?.topic||'revenue';}
    delete p.question;
    if(!p.topic){status.textContent='Choose revenue, capacity, inventory or rebooking.';return;}
   }
   for(const k of Object.keys(p))if(p[k]==='')p[k]=null;
   void run(p);
  };
 }
 async function run(p){
  if(!current())return;
  busy=true;status.textContent='Checking…';box.setAttribute('aria-busy','true');
  try{
   if(p?.op==='stop_link'){
    const code=await ownerRpc('customer_desk',{p});
    if(current()&&typeof code==='string'){
     status.textContent='Private opt-out link · '+location.origin+location.pathname+'#stop_marketing='+code;
     setTimeout(()=>{if(status.textContent.endsWith(code))status.textContent='Link hidden.';},60000);
    }
    return;
   }
   if(p?.op==='pass'){
    const code=await ownerRpc('portal_admin',{p});
    if(current()){
     status.textContent='Private code · expires in ten minutes · '+code;
     setTimeout(()=>{if(status.textContent.endsWith(code))status.textContent='Code hidden.';},60000);
    }
    return;
   }
   if(p)await ownerRpc(['approve_request','decline_request'].includes(p.op)?'customer_desk':['maintenance','variant'].includes(p.op)?'portal_admin':['close_count','supplier_return','credit','transfer_gift','renew','split','template','schedule','profile','reply','propose','authorize','execute','reverse'].includes(p.op)?'commercial_ops':['leave','remove_leave','delegate','revoke'].includes(p.op)?'team_time':['resource','bundle','offer','partial','waste','count','return'].includes(p.op)?'salon_desk':'business_tools',{p});
   if(!current())return;
   const a=await ownerRpc('salon_desk',{p:filter});
   if(!current())return;
   const d=await ownerRpc('business_tools',{p:{}});
   if(!current()||a?.business!==business||d?.business!==business)throw Error();
   if(view==='benefits'){try{d.requests=await ownerRpc('customer_desk',{p:{op:'read'}});}catch{d.requests=null;}}
   if(view==='team'){try{d.team=await ownerRpc('team_time',{p:{op:'read'}});}catch{}}
   if(!current())return;
   const ops=await ownerRpc('commercial_ops',{p:{}});
   if(!current()||ops.business!==business)throw Error();
   if(ops.forecast)d.operations=ops;
   if(['marketing','directory','rooms'].includes(view)&&ops.forecast){
    d.portal=await ownerRpc('portal_admin',{p:{op:'read'}});
    if(!current())return;
   }
   render(a,d);status.textContent=p?'Recorded. No external actions.':'';
   if(view==='marketing'){
    clearTimeout(box.processTimer);
    const next=d.campaigns.filter(c=>c.status==='approved').map(c=>Date.parse(c.due)).filter(Number.isFinite);
    if(next.length)box.processTimer=setTimeout(function tick(){
     if(!current())return;
     if(busy||box.dirty||document.hidden||box.contains(document.activeElement)||Date.now()<Math.min(...next)){
      box.processTimer=setTimeout(tick,15000);return;
     }
     void run({op:'process'});
    },Math.min(2147483000,Math.max(15000,Math.min(...next)-Date.now()+1000)));
   }
   if(p?.op==='analyse'){
    try{
     const r=await fetch('/api/owner-priority',{method:'POST',headers:{Authorization:'Bearer '+ownerAccessToken,'X-Nela-Topic':p.topic,...(localChat?{'Content-Type':'application/json'}:{})},...(localChat?{body:JSON.stringify({question:lastQuestion})}:{}),credentials:'omit',redirect:'error',signal:AbortSignal.timeout(14000)});
     if(!r.ok)throw Error();
     const result=await r.json();
     if(!current()||result.topic!==p.topic||result.value!==d.memory[0]?.facts[p.topic]||result.requiresApproval!==true)throw Error();
     status.textContent=(result.source==='model'?'Local model · '+result.analysis:'Rules')+' · '+result.suggestion+'. Owner review required. Nothing executed.';
    }catch{if(current())status.textContent='Recorded. Server advice unavailable. Local rules shown.';}
   }
  }catch{if(current())status.textContent='Not confirmed. Check owner access, data and availability. Reopen to refresh before retrying.';}
  finally{busy=false;box.removeAttribute('aria-busy');}
 }
 await run();
}

const titles = {
  home: ["Home", "Executive overview · September 2026"],
  operator: ["AI Operator", "Goal-driven plan · owner approval required"],
  live: ["Live Business", "Real-time capacity and decision-required events"],
  calendar: ["Calendar", "Appointments, waitlist and capacity"],
  customers: [
    "Customer Intelligence",
    "Value, behavior, risk and next best action",
  ],
  staff: ["Staff Intelligence", "Capacity, economics and actionable growth"],
  goals: ["Goals", "Tell the system what outcomes matter"],
  autopilot: ["Autopilot", "Rules, permissions and approval thresholds"],
  memory: ["Business Memory", "What the system learned from actual outcomes"],
  simulator: ["Ask Your Business", "Scenario modeling · demo / simulated data"],
  core: [
    "Business Core",
    "Complete platform · AI-first, manual always available",
  ],
  money: ["Money", "Checkout, payments and financial reporting"],
  grow: ["Grow", "Automated growth and marketing"],
  inventory: ["Inventory", "Stock, retail and purchasing"],
  locations: ["Locations", "Owner-level multi-location intelligence"],
  impact: ["Impact", "Traceable attributed business outcomes"],
  decisions: ["Decision Log", "Every AI action, reason, cost and result"],
  settings: ["Settings", "Business core, integrations and data protection · demo state persists locally"],
};
function toast(t, x = "") {
  let e = $("#toast");
  if(!e) return;
  const tt=$("#toastTitle"), tx=$("#toastText"); if(tt)tt.textContent=t;if(tx)tx.textContent=x;
  e.classList.remove("hidden");
  clearTimeout(window.tt);
  window.tt = setTimeout(() => e.classList.add("hidden"), 3400);
}
function setView(id) {
  if(!["booking","hq"].includes(id))return;
  $$(".view").forEach((v) => v.classList.toggle("hidden", v.id !== id));
  $$("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === id));
  window.scrollTo({ top: 0, behavior: "instant" });
  if(document.readyState!=="loading")saveRoute();
}
// Delegated navigation is resilient to rerenders and mobile Safari event quirks.
document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : (e.target && e.target.parentElement);
  if (!target) return;
  const preview = target.closest("[data-preview-plan],[data-preview-guest]");
  if (preview) {
    $("#salesEntry")?.classList.add("hidden");
    if (preview.hasAttribute("data-preview-guest")) return setView("booking");
    setView("hq");
    if (!ownerAccessToken) {
      state.module = "operator";
      showOwnerApp(true);
    }
    return;
  }
  const viewButton = target.closest("[data-view]");
  if (viewButton) { e.preventDefault(); setView(viewButton.dataset.view); return; }
  const moduleButton = target.closest("[data-module]");
  if (moduleButton) { e.preventDefault(); renderModule(moduleButton.dataset.module); return; }
}, true);
function schedule() {
  return '<div class="schedule"><div></div><div class="shead">Demo Barber B</div><div class="shead">Demo Barber A</div><div class="shead">Demo Barber C</div><div class="hour">10:00</div><div class="appt" data-action="appointment"><b>Demo Guest A · Cut</b><small>10:00–10:45</small></div><div></div><div class="appt blue" data-action="appointment"><b>Demo Risk Guest A · Fade</b><small>10:00–10:50</small></div><div class="hour">11:00</div><div></div><div class="appt sand" data-action="appointment"><b>Demo Guest B · Beard</b><small>11:15–11:45</small></div><div></div><div class="hour">12:00</div><div class="appt blue" data-action="appointment"><b>Demo Guest C · Combo</b><small>12:00–13:00</small></div><div></div><div class="appt" data-action="appointment"><b>Demo Guest D · Cut</b><small>12:15–13:00</small></div><div class="hour">14:00</div><div class="appt sand" data-action="appointment"><b>Demo Guest E · Fade</b><small>14:00–14:50</small></div><div class="appt blue" data-action="appointment"><b>Demo Guest F · Cut</b><small>14:00–14:45</small></div><div class="appt risk" data-action="appointment"><b>Demo Risk Guest · Combo</b><small>AI risk · 14:30</small></div></div>';
}
function calendar() {
  let rows = [
    ["10:00", "Demo Guest A · Classic Cut", "", "Demo Risk Guest A · Skin Fade"],
    ["11:00", "", "Demo Guest B · Beard", ""],
    ["12:00", "Demo Guest C · Combo", "", "Demo Guest D · Cut"],
    ["13:00", "Lunch", "Lunch", "Lunch"],
    ["14:00", "Demo Guest E · Skin Fade", "Demo Guest F · Classic Cut", "Demo Risk Guest · Combo"],
    ["15:00", "Demo Guest G · Undercut", "AI gap · €42", ""],
    ["16:00", "Demo Guest H · Cut", "Demo Guest I · Fade", "Demo Guest J · Beard"],
    ["17:00", "", "Demo Guest K · Cut", "Demo Guest L · Combo"],
  ];
  if (state.guestBooking && state.guestBooking.status !== "Cancelled") {
    const label = "DEMO GUEST · " + state.guestBooking.service + " · €" + state.guestBooking.price;
    const hour = (state.guestBooking.time || "16:00").slice(0,2) + ":00";
    const row = rows.find(r => r[0] === hour);
    if (row) {
      const col = state.guestBooking.barber.includes("B") ? 1 : state.guestBooking.barber.includes("C") ? 3 : 2;
      row[col] = label;
    } else rows.push([hour,"",label,""]);
  }
  if (state.futureBooking && state.futureBooking.status !== "Cancelled") {
    const label = "FUTURE DEMO · " + state.futureBooking.service + " · €" + state.futureBooking.price;
    rows.push(["20:00","",label,""]);
  }
  let h =
    '<div class="calendar-grid"><div></div><div class="calhead"><b>Demo Barber B</b><small>84% · €248</small></div><div class="calhead"><b>Demo Barber A</b><small>91% · €294</small></div><div class="calhead"><b>Demo Barber C</b><small>72% · €142</small></div>';
  rows.forEach((r) => {
    h += '<div class="cal-time">' + r[0] + "</div>";
    r.slice(1).forEach((x, i) => {
      h += x
        ? '<div class="cal-card ' +
          (x.includes("gap") ? "gap" : i === 1 ? "blue" : "") +
          " " +
          (x.includes("Demo Risk Guest") ? "risk" : "") + (x.includes("DEMO GUEST") ? " demo-guest" : "") +
          '" data-action="' +
          (x.includes("gap") ? "fill-gap" : "appointment") +
          '"><b>' +
          x +
          "</b><small>" +
          (x.includes("gap") ? "6 waitlist match" : "Open details") +
          "</small></div>"
        : "<div></div>";
    });
  });
  return h + "</div>";
}
const modules = {
  today: () =>
    '<section class="ai-brief"><div><span class="spark">✦ AI DAILY BRIEF</span><h2>3 decisions can protect +€286 revenue today.</h2><p>The Operator analyzed bookings, customer cycles and empty-chair capacity.</p></div><div class="brief-points"><span>15:30 empty slot can be filled from the waitlist</span><span>2 high-risk bookings need confirmation</span><span>14 customers are due for rebooking</span></div><button data-action="run-brief">Execution plan →</button></section><div class="grid-4"><article class="kpi"><span>TODAY\'S BOOKINGS</span><b>17</b><small>+3 vs yesterday</small></article><article class="kpi"><span>EXPECTED REVENUE</span><b>€684</b><small>82% utilization</small></article><article class="kpi"><span>RETURNING</span><b>71%</b><small>+8% vs last month</small></article><article class="kpi"><span>PROTECTED REVENUE</span><b>€104</b><small>no-show protection</small></article></div><div class="content-grid"><section class="panel"><div class="panel-head"><h2>Today\'s chair plan</h2><button data-go="calendar">Full calendar →</button></div>' +
    schedule() +
    '</section><div class="side-stack"><section class="panel opportunity"><small>EMPTY CHAIR OPPORTUNITY</small><b class="amount">€42</b><p>6 suitable customers match Demo Barber A\'s 15:30 slot.</p><button data-action="fill-gap">Fill slot with AI</button></section><section class="panel"><div class="panel-head"><h2>Live activity</h2><small>now</small></div><div class="activity-list"><div class="activity-row"><i></i><div><b>New booking</b><small>Demo Guest F · Classic Cut · Demo Barber A</small></div><time>2p</time></div><div class="activity-row"><i></i><div><b>Card pre-authorized</b><small>Demo Risk Guest A · higher risk</small></div><time>18p</time></div><div class="activity-row"><i></i><div><b>5★ review</b><small>„Perfekt wie immer”</small></div><time>1h</time></div></div></section><section class="panel"><div class="panel-head"><h2>Walk-in queue</h2><button data-action="add-walkin">+ Customer</button></div><div class="walkin"><span><b>Demo Walk-in A</b><small>Skin Fade · 12 min</small></span><b>Demo Barber A</b></div><div class="walkin"><span><b>Walk-in #18</b><small>Classic Cut · 28 min</small></span><b>Demo Barber B</b></div></section></div></div>',
  calendar: () =>
    '<div class="section-bar"><div><h2>Calendar · September 22</h2><small class="muted">3 barbers · 82% utilization</small></div><div class="filters"><button class="active">Day</button><button>Week</button><button>List</button><button data-action="add-block">+ Block</button></div></div><div class="calendar-board">' +
    calendar() +
    '</div><div class="content-grid"><section class="panel"><div class="panel-head"><h2>Smart waitlist</h2><small>6 customers · real-time ranking</small></div><table class="table"><thead><tr><th>CUSTOMER</th><th>SERVICE</th><th>AVAILABILITY</th><th>AI MATCH</th><th></th></tr></thead><tbody><tr><td><b>Demo Waitlist Guest A</b></td><td>Skin Fade</td><td>14:00–18:00</td><td><span class="badge">96%</span></td><td><button class="ghost" data-action="invite-waitlist">Invite</button></td></tr><tr><td><b>Demo Waitlist Guest B</b></td><td>Classic Cut</td><td>after 15:00</td><td><span class="badge">91%</span></td><td><button class="ghost" data-action="invite-waitlist">Invite</button></td></tr></tbody></table></section><section class="panel"><div class="panel-head"><h2>Capacity forecast</h2><span class="badge blue">AI FORECAST</span></div><p class="muted">Friday 16:00–19:00 is over capacity; Wednesday morning has 31% spare capacity.</p><button class="primary small" data-action="capacity">Open staffing suggestion</button></section></div>',
  customers: () =>
    '<div class="section-bar"><div><h2>Customers</h2><small class="muted">1,284 profiles · 71% returning</small></div><div class="filters"><button class="active">All</button><button>Due 28</button><button>At risk 9</button><button>VIP 42</button></div></div><div class="customer-layout"><section class="customer-list"><div class="list-search"><input placeholder="Search customers…"></div><div class="client-row active"><span class="avatar dark">LM</span><div><b>Demo Customer</b><small>VIP · 12 visits · €624</small></div></div><div class="client-row"><span class="avatar lime">MF</span><div><b>Demo Customer B</b><small>Due 4 days ago · €288</small></div></div><div class="client-row"><span class="avatar sand">PN</span><div><b>Demo Customer C</b><small>At-risk · No visit for 9 weeks</small></div></div><div class="client-row"><span class="avatar pale">JW</span><div><b>Demo Customer D</b><small>New customer · 1 visit</small></div></div></section><section class="customer-profile"><div class="profile-top"><div class="profile-name"><span class="avatar dark">LM</span><div><h2>Demo Customer</h2><p>VIP · Demo Barber A client · Last visit: Aug 28</p></div></div><div class="profile-actions"><button class="ghost" data-action="message-client">Message</button><button class="primary small" data-action="rebook-client">Rebook</button></div></div><div class="profile-body"><div class="profile-stats"><div class="mini-stat"><span>VISITS</span><b>12</b></div><div class="mini-stat"><span>TOTAL SPEND</span><b>€624</b></div><div class="mini-stat"><span>AVG CYCLE</span><b>25 days</b></div><div class="mini-stat"><span>NO-SHOW</span><b>0</b></div></div><section class="cut-memory"><div class="cut-head"><div><span>✦ CUT MEMORY · AI SUMMARY</span><h3>Demo Customer preferred cut</h3></div><span>Updated Aug 28</span></div><div class="cut-specs"><div><small>SIDES</small><b>0 → 1.5 skin fade</b></div><div><small>TOP</small><b>5 cm, textured</b></div><div><small>BLEND</small><b>Low–mid, soft</b></div><div><small>BEARD</small><b>6 mm, sharp line</b></div><div><small>PRODUCT</small><b>Matte Clay</b></div><div><small>NOTE</small><b>Keep natural crown</b></div></div></section><div class="timeline"><h3>Visit timeline</h3><div class="visit"><b>aug. 28.</b><span><b>Skin Fade + Beard · Demo Barber A</b><small>5★ · Matte Clay purchase</small></span><b>€64</b></div><div class="visit"><b>aug. 02.</b><span><b>Skin Fade · Demo Barber A</b><small>Cut Memory updated</small></span><b>€42</b></div></div></div></section></div>',
  staff: () =>
    '<div class="section-bar"><div><h2>Team & performance</h2><small class="muted">Shifts, permissions, commissions and goals</small></div><button class="primary small" data-action="add-staff">+ Staff</button></div><table class="table"><thead><tr><th>BARBER</th><th>TODAY</th><th>UTILIZATION</th><th>30D REVENUE</th><th>REBOOKING</th><th>RATING</th></tr></thead><tbody><tr><td><b>Demo Barber A</b><br><span class="muted">Fade specialist</span></td><td>7 customers</td><td><span class="badge">91%</span></td><td>€5,840</td><td>78%</td><td>4,9 ★</td></tr><tr><td><b>Demo Barber B</b><br><span class="muted">Senior barber</span></td><td>6 customers</td><td><span class="badge">84%</span></td><td>€5,260</td><td>74%</td><td>4,9 ★</td></tr><tr><td><b>Demo Barber C</b><br><span class="muted">Barber & stylist</span></td><td>4 customers</td><td><span class="badge blue">72%</span></td><td>€4,110</td><td>66%</td><td>4,8 ★</td></tr></tbody></table><div class="content-grid"><section class="panel"><div class="panel-head"><h2>AI Performance Coach</h2><span class="badge blue">WEEKLY</span></div><p>Demo Barber A performs strongly on fade-customer retention. Demo Barber C\'s chair-side rebooking is 11% below the demo business average.</p><button class="primary small" data-action="coach">Personal coaching plan</button></section><section class="panel"><div class="panel-head"><h2>Upcoming shifts</h2></div><div class="walkin"><span><b>Wednesday</b><small>10:00–20:00</small></span><b>3 barbers</b></div><div class="walkin"><span><b>Thursday</b><small>10:00–20:00</small></span><b>3 barbers</b></div></section></div>',
  money: () =>
    '<div class="section-bar"><div><h2>Checkout · Demo Customer</h2><small class="muted">Skin Fade + Beard · Demo Barber A · 16:15</small></div><div class="filters"><button>Daily close</button><button>Transactions</button><button>Reports</button></div></div><div class="checkout"><section class="receipt"><h2>Items</h2><div class="line-item"><span><b>Skin Fade + Beard</b><small class="muted">60 min · Demo Barber A</small></span><b>€52</b></div><div class="line-item addon-line hidden"><span><b>NOIR Matte Clay</b><small class="muted">AI suggestion · 100 ml</small></span><b>€18</b></div><div class="addon"><span><b>✦ Smart add-on</b><br><small class="muted">Demo Customer bought Matte Clay on the previous visit.</small></span><button data-action="add-product">+ €18</button></div><div class="total-line"><span>Total</span><b id="checkoutTotal">€52</b></div></section><aside class="pay-panel"><h2>Payment</h2><small class="muted">Tip</small><div class="tip-row"><button class="active" data-tip="0">None</button><button data-tip="5">5%</button><button data-tip="10">10%</button><button data-tip="15">15%</button></div><div class="payment-methods"><button class="active">◉ Tap to Pay</button><button>▣ Cash</button><button>↗ Payment link</button><button>◇ Gift card</button></div><button class="pay-now" data-action="pay">Pay · <span id="payAmount">€52</span></button><p class="muted" style="font-size:.68rem">Receipt, commission and inventory update automatically.</p></aside></div>',
  grow: () =>
    '<div class="section-bar"><div><h2>Growth Center</h2><small class="muted">Segments, automations, campaigns and reviews</small></div><button class="primary small" data-action="new-campaign">+ Campaign</button></div><div class="campaign-grid"><article class="campaign"><span class="tag">✦ AI REACTIVATION</span><h3>9 at-risk customers</h3><p>No return for 6–10 weeks despite being due based on their previous cycle.</p><span class="estimate">+€286</span><small>estimated revenue</small><button data-action="campaign">Prepare campaign</button></article><article class="campaign"><span class="tag">EMPTY CHAIR</span><h3>Demo Barber A · today 15:30</h3><p>Demo Waitlist Guest is the highest-ranked match among 6 waitlist customers.</p><span class="estimate">+€42</span><small>recoverable</small><button data-action="fill-gap">Send invite</button></article><article class="campaign"><span class="tag">REVIEWS</span><h3>14 review requests ready</h3><p>Happy returning customers with personalized review links.</p><span class="estimate">4.9 ★</span><small>current average</small><button data-action="reviews">Start review flow</button></article></div><div class="content-grid"><section class="panel"><div class="panel-head"><h2>Active automations</h2><button>All</button></div><table class="table"><tr><td><b>25-day rebooking reminder</b></td><td><span class="badge">ACTIVE</span></td><td>€724 / 30 days</td></tr><tr><td><b>No-show confirmation</b></td><td><span class="badge">ACTIVE</span></td><td>€312 protected</td></tr><tr><td><b>Birthday offer</b></td><td><span class="badge">ACTIVE</span></td><td>18 bookings</td></tr></table></section><section class="panel"><div class="panel-head"><h2>Channels</h2></div><div class="walkin"><span><b>SMS</b><small>98.7% delivery</small></span><span class="badge">ACTIVE</span></div><div class="walkin"><span><b>WhatsApp</b><small>Human handoff enabled</small></span><span class="badge">ACTIVE</span></div><div class="walkin"><span><b>Email</b><small>Branded template</small></span><span class="badge">ACTIVE</span></div></section></div>',
  inventory: () =>
    '<div class="section-bar"><div><h2>Inventory & products</h2><small class="muted">48 products · 2 reorder alerts</small></div><button class="primary small" data-action="stock-order">New order</button></div><table class="table"><thead><tr><th>PRODUCT</th><th>STOCK</th><th>SALES / 30D</th><th>MARGIN</th><th>FORECAST</th><th></th></tr></thead><tbody><tr><td><b>NOIR Matte Clay</b></td><td>18 units</td><td>24 units</td><td>61%</td><td><span class="badge">21 days</span></td><td><button class="ghost">Details</button></td></tr><tr><td><b>Beard Oil Cedar</b></td><td>5 units</td><td>13 units</td><td>58%</td><td><span class="badge red">8 days</span></td><td><button class="ghost" data-action="reorder">Reorder</button></td></tr><tr><td><b>Sea Salt Spray</b></td><td>7 units</td><td>11 units</td><td>54%</td><td><span class="badge red">12 days</span></td><td><button class="ghost" data-action="reorder">Reorder</button></td></tr></tbody></table><div class="content-grid"><section class="panel"><div class="panel-head"><h2>AI inventory forecast</h2><span class="badge blue">FORECAST</span></div><p>Beard Oil Cedar may run out before the next wholesale delivery. Suggested order: 18 units.</p><button class="primary small" data-action="reorder">Create purchase order</button></section><section class="panel"><div class="panel-head"><h2>Retail performance</h2></div><b style="font-size:1.8rem">€1,842</b><p class="muted">Product revenue / 30 days · +14%</p></section></div>',
  ai: () =>
    '<div class="section-bar"><div><h2>AI Manager</h2><small class="muted">Barber-specific intelligence with owner control</small></div><div class="filters"><button class="active">Recommendations</button><button>Automations</button><button>Guardrails</button></div></div><div class="ai-grid"><article class="ai-action featured"><span class="tag">01 · EMPTY CHAIR RECOVERY</span><h3>Fill Demo Barber A’s 15:30 slot</h3><p>Demo Waitlist Guest is a 96% match, available, and last visited 23 days ago.</p><span class="estimate">+€42</span><button data-action="fill-gap">Approve & send</button></article><article class="ai-action"><span class="tag">02 · HAIRCUT CYCLE</span><h3>14 customers are due today</h3><p>Personalized rebooking timed to each customer’s actual haircut cycle.</p><span class="estimate">+€286</span><button data-action="campaign">Review messages</button></article><article class="ai-action"><span class="tag">03 · NO-SHOW RISK</span><h3>2 bookings need confirmation</h3><p>Explainable risk signal; pre-authorization is suggested for only one.</p><span class="estimate">€104 protected</span><button data-action="risk">Open risks</button></article><article class="ai-action"><span class="tag">04 · BARBER MATCH</span><h3>Better matching for new customers</h3><p>Based on style, hair type, portfolio, reviews and available capacity.</p><span class="estimate">98% top match</span><button data-action="match">View logic</button></article><article class="ai-action"><span class="tag">05 · CONTENT STUDIO</span><h3>8 before/after posts ready</h3><p>Customer consent checked and barber-brand tone applied.</p><span class="estimate">8 draft</span><button data-action="content">Open content</button></article><article class="ai-action"><span class="tag">06 · MARGIN COACH</span><h3>Cut + Beard price is low</h3><p>A €3–5 increase can be modeled from time and cost data.</p><span class="estimate">+€410 / month</span><button data-action="pricing">Run pricing model</button></article></div><div class="feature-matrix"><details open><summary>All 22 barber-specific AI capabilities</summary><p>Haircut Cycle Predictor · Empty Chair Recovery · No-show Risk Engine · Barber Match AI · Cut Memory · Visual Consultation · Walk-in Queue Optimiser · Smart Gap Compression · Demand & Capacity Forecast · AI Daily Brief · Client Churn Predictor · Personalised Reactivation · Revenue Attribution · AI Review Assistant · Before/After Content Studio · Price & Margin Coach · Smart Add-on Coach · Barber Performance Coach · Inventory Forecast · Conversational OS Command · AI Revenue Guardrails · Multilingual Concierge</p></details></div>',
  impact: () =>
    '<section class="impact-hero"><div><small>OPERATOR ATTRIBUTED VALUE · 30 DAYS</small><h2>' +
    money(state.impact) +
    " <span>estimated</span></h2></div></section>",
  settings: () =>
    '<div class="section-bar"><div><h2>Settings & integrations</h2><small class="muted">Core platform capabilities are represented in the demo</small></div><button class="primary small" data-action="save-settings">Save</button></div><div class="settings-grid"><article class="setting-card"><div class="toggle"></div><h3>Online booking</h3><p>White-label page, widget, direct link, QR, social and Reserve with Google.</p></article><article class="setting-card"><div class="toggle"></div><h3>Payments & protection</h3><p>Deposit, prepayment, card on file, pre-auth, cancellation fee, Tap to Pay.</p></article><article class="setting-card"><div class="toggle"></div><h3>Communication</h3><p>SMS, WhatsApp, email, push, two-way inbox and multilingual templates.</p></article><article class="setting-card"><div class="toggle"></div><h3>Services</h3><p>Variants, combos, add-ons, buffers, resources, custom pricing and barber levels.</p></article><article class="setting-card"><div class="toggle"></div><h3>Data & permissions</h3><p>GDPR, export, roles, audit log, consent and data retention.</p></article><article class="setting-card"><div class="toggle"></div><h3>Integrations</h3><p>Google Calendar, Meta, Google Business, accounting, API and webhooks.</p></article></div><div class="feature-matrix"><details open><summary>Booking & calendar</summary><p>24/7 booking · real-time availability · barber/first available · lead time · cancel/reschedule · drag-and-drop · break/time off · multiple locations · waitlist · combo/add-on/variant · buffer · resource · walk-in queue</p></details><details><summary>CRM & protection</summary><p>Profiles · history · notes · photos · forms · signatures · tags · VIP/blocking · wallet · inbox · reminder · deposit · prepayment · cancellation/no-show fee · risk-based pre-auth</p></details><details><summary>POS, marketing & operations</summary><p>POS · cash/card · Tap to Pay · terminal · tip · refund · receipt/VAT · gift card · package · membership · campaigns · segmentation · loyalty · reviews · analytics · staff · payroll/commission · inventory · multi-location</p></details></div>',
};
const coreGroups = {
  booking: {
    label: "Booking & Calendar",
    summary: "Full booking control without losing the AI-first workflow.",
    features: [
      [
        "Online + manual booking",
        "LIVE",
        "live",
        "manual-booking",
        "Create booking",
      ],
      [
        "Recurring appointments",
        "PREVIEW",
        "preview",
        "core-recurring",
        state.recurringCreated ? "4 visits created" : "Create series",
      ],
      [
        "Group booking",
        "PREVIEW",
        "preview",
        "core-group",
        state.groupCreated ? "Party reserved" : "Reserve party",
      ],
      [
        "Resources / rooms / equipment",
        "PREVIEW",
        "preview",
        "core-resource",
        "Manage chairs",
      ],
      [
        "Forms & consultations",
        "PREVIEW",
        "preview",
        "core-form",
        state.formSent ? "Consent captured" : "Send form",
      ],
      [
        "Waitlist, walk-ins & queue",
        "PREVIEW",
        "preview",
        "fill-live-slot",
        "Run predictive fill",
      ],
      [
        "Booking rules, buffers & availability",
        "PREVIEW",
        "preview",
        "core-rules",
        "Edit rules",
      ],
      [
        "Multi-location booking",
        "PREVIEW",
        "preview",
        "core-locations",
        "Open locations",
      ],
    ],
  },
  crm: {
    label: "CRM & Customer",
    summary: "Customer record, history and intelligence in one timeline.",
    features: [
      [
        "Profiles, visits, payments & communication",
        "PREVIEW",
        "preview",
        "core-profile",
        "Open profile",
      ],
      [
        "Notes, photos, documents & forms",
        "PREVIEW",
        "preview",
        "core-documents",
        "Open records",
      ],
      [
        "Tags, preferences & preferred employee",
        "PREVIEW",
        "preview",
        "core-segments",
        "Manage segments",
      ],
      [
        "LTV, retention, churn & next visit",
        "PREVIEW",
        "preview",
        "reactivate",
        "Execute intervention",
      ],
      [
        "Saved cards & customer wallet",
        "PREVIEW",
        "preview",
        "core-wallet",
        "Open wallet",
      ],
      [
        "No-show history & policy state",
        "PREVIEW",
        "preview",
        "risk",
        "Review risk",
      ],
    ],
  },
  payments: {
    label: "POS & Payments",
    summary:
      "Checkout, protection and value programs remain manually controllable.",
    features: [
      [
        "Cash, card, Tap to Pay & receipts",
        "PREVIEW",
        "preview",
        "open-checkout",
        "Open checkout",
      ],
      [
        "Deposits, prepayment & cancellation fees",
        "PREVIEW",
        "preview",
        "core-deposit",
        "Edit protection",
      ],
      [
        "Tips & split payments",
        "PREVIEW",
        "preview",
        "core-split",
        "Run split payment",
      ],
      [
        "Refunds & adjustments",
        "PREVIEW",
        "preview",
        "core-refund",
        state.refundPending ? "Approval pending" : "Request refund",
      ],
      [
        "Gift cards",
        "PREVIEW",
        "preview",
        "core-gift",
        "Balance " + money(state.giftBalance),
      ],
      [
        "Memberships",
        "PREVIEW",
        "preview",
        "core-membership",
        "Active · Monthly Cut",
      ],
      [
        "Packages",
        "PREVIEW",
        "preview",
        "core-package",
        state.packageCredits + " credits left",
      ],
      [
        "Cash management & payment reporting",
        "COMING SOON",
        "coming",
        "core-cash",
        "Open day close",
      ],
    ],
  },
  staff: {
    label: "Staff & Resources",
    summary: "Operational controls plus actionable capacity intelligence.",
    features: [
      [
        "Schedules, shifts, breaks & time off",
        "PREVIEW",
        "preview",
        "core-shifts",
        "Open schedule",
      ],
      [
        "Roles & advanced permissions",
        "PREVIEW",
        "preview",
        "core-permissions",
        "Edit access",
      ],
      [
        "Commission, tips & payout estimate",
        "PREVIEW",
        "preview",
        "core-payout",
        "Review payout",
      ],
      [
        "Services, prices & working hours",
        "LIVE",
        "live",
        "core-staff-services",
        "Edit staff setup",
      ],
      [
        "Revenue, utilization, retention & ticket",
        "PREVIEW",
        "preview",
        "staff-plan",
        "Create growth plan",
      ],
    ],
  },
  growth: {
    label: "Marketing & Growth",
    summary:
      "Owner sets the outcome; Operator chooses audience, channel and timing.",
    features: [
      [
        "Email, SMS & WhatsApp campaigns",
        "PREVIEW",
        "preview",
        "campaign",
        "Prepare campaign",
      ],
      [
        "Rebooking, reactivation & win-back",
        "PREVIEW",
        "preview",
        "reactivate",
        "Execute plan",
      ],
      [
        "Birthday, reviews & Google reviews",
        "PREVIEW",
        "preview",
        "reviews",
        "Activate flow",
      ],
      [
        "Referrals & loyalty",
        "PREVIEW",
        "preview",
        "core-loyalty",
        state.loyaltyPoints + " points",
      ],
      [
        "Promotions, discounts & off-peak offers",
        "PREVIEW",
        "preview",
        "pricing",
        "Review guardrails",
      ],
      [
        "Campaign analytics & attribution",
        "PREVIEW",
        "preview",
        "impact-detail",
        "Trace revenue",
      ],
      [
        "Marketplace, social & Google booking",
        "COMING SOON",
        "coming",
        "core-channels",
        "Manage channels",
      ],
    ],
  },
  inventory: {
    label: "Inventory & Retail",
    summary: "Stock control enhanced by booked-demand prediction.",
    features: [
      [
        "Products, stock & movements",
        "PREVIEW",
        "preview",
        "core-stock",
        "Open stock ledger",
      ],
      [
        "Product sales & service consumption",
        "PREVIEW",
        "preview",
        "core-consumption",
        "Review usage",
      ],
      [
        "Low-stock warnings",
        "PREVIEW",
        "preview",
        "reorder",
        "Prepare replenishment",
      ],
      [
        "Suppliers & purchase orders",
        "PREVIEW",
        "preview",
        "core-purchase",
        state.poPrepared ? "PO awaiting approval" : "Create PO",
      ],
      [
        "Inventory valuation & reporting",
        "COMING SOON",
        "coming",
        "core-valuation",
        "Open valuation",
      ],
      [
        "Online retail / click & collect",
        "COMING SOON",
        "coming",
        "core-retail",
        "View roadmap",
      ],
    ],
  },
  reports: {
    label: "Reporting & Analytics",
    summary: "Every report ends in an explanation or executable next action.",
    features: [
      [
        "Revenue, sales & payments",
        "PREVIEW",
        "preview",
        "core-report",
        "Open report",
      ],
      [
        "Appointments, customers & no-shows",
        "PREVIEW",
        "preview",
        "core-report",
        "Open report",
      ],
      [
        "Retention, churn & LTV",
        "PREVIEW",
        "preview",
        "core-report-plan",
        "Execute improvement plan",
      ],
      [
        "Utilization & staff performance",
        "PREVIEW",
        "preview",
        "staff-plan",
        "Create capacity plan",
      ],
      [
        "Marketing & inventory attribution",
        "PREVIEW",
        "preview",
        "impact-detail",
        "Trace result",
      ],
      [
        "Locations & financial reporting",
        "PREVIEW",
        "preview",
        "diagnose-location",
        "Diagnose location",
      ],
      [
        "Data export & connector",
        "COMING SOON",
        "coming",
        "core-export",
        "View export plan",
      ],
    ],
  },
  platform: {
    label: "Platform & Admin",
    summary: "Complete replacement controls, integrations and migration.",
    features: [
      [
        "Multi-location, roles & security",
        "PREVIEW",
        "preview",
        "core-admin",
        "Open admin",
      ],
      [
        "Responsive owner experience",
        "PREVIEW",
        "preview",
        "core-mobile",
        "Preview mobile",
      ],
      [
        "Customer booking experience",
        "LIVE",
        "live",
        "core-guest",
        "Open guest view",
      ],
      [
        "Website, booking page & widget",
        "PREVIEW",
        "preview",
        "core-channels",
        "Manage channels",
      ],
      [
        "Notifications & social integrations",
        "PREVIEW",
        "preview",
        "core-channels",
        "Manage integrations",
      ],
      [
        "Data import / export",
        "COMING SOON",
        "coming",
        "core-import",
        "View migration",
      ],
      [
        "Marketplace / discovery",
        "COMING SOON",
        "coming",
        "core-marketplace",
        "View ecosystem",
      ],
    ],
  },
};
function coreCard(f) {
 const active=f[2]==="live";
 return '<article class="core-card"><header><em class="'+f[2]+'">'+f[1]+'</em></header><h3>'+f[0]+'</h3>'+(active?'<button data-action="'+f[3]+'">'+f[4]+' →</button>':'<button type="button" disabled aria-disabled="true">'+(f[2]==="coming"?"Coming soon":"Preview only")+'</button>')+'</article>';
}
modules.core = () => {
  const setCoreLabel = (group, action, label) => {
    const feature = coreGroups[group].features.find((f) => f[3] === action);
    if (feature) feature[4] = label;
  };
  setCoreLabel(
    "booking",
    "core-recurring",
    state.recurringCreated ? "4 visits created" : "Create series",
  );
  setCoreLabel(
    "booking",
    "core-group",
    state.groupCreated ? "Party reserved" : "Reserve party",
  );
  setCoreLabel(
    "booking",
    "core-form",
    state.formSent ? "Consent captured" : "Send form",
  );
  setCoreLabel(
    "payments",
    "core-refund",
    state.refundPending ? "Approval pending" : "Request refund",
  );
  setCoreLabel(
    "payments",
    "core-package",
    state.packageCredits + " credits left",
  );
  setCoreLabel("growth", "core-loyalty", state.loyaltyPoints + " points");
  setCoreLabel(
    "inventory",
    "core-purchase",
    state.poPrepared ? "PO awaiting approval" : "Create PO",
  );
  let g = coreGroups[state.coreTab];
  return (
    '<section class="core-hero"><div><span>NELAVUDARI PRODUCT MAP</span><h2>Live today. Preview next.</h2><p>Only features marked LIVE are enabled in the production workflow. Preview and Coming Soon items are visible for product direction only.</p></div></section><div class="core-tabs">' +
    Object.entries(coreGroups)
      .map(
        ([k, v]) =>
          '<button class="' +
          (k === state.coreTab ? "active" : "") +
          '" data-core-tab="' +
          k +
          '">' +
          v.label +
          "</button>",
      )
      .join("") +
    '</div><section class="core-section"><header><div><h2>' +
    g.label +
    "</h2><p>" +
    g.summary +
    '</p></div><span class="demo-chip">PRODUCT STATUS</span></header><div class="core-grid">' +
    g.features.map(coreCard).join("") +
    '</div></section><div class="core-legend"><span><i class="live"></i> LIVE</span><span><i class="preview"></i> PREVIEW</span><span><i class="coming"></i> COMING SOON</span><b>Preview items cannot execute production actions.</b></div>'
  );
};
function statusLabel() {
  return state.plan === "active"
    ? '<span class="status-good">BACK ON TRACK</span>'
    : '<span class="status-risk">AT RISK</span>';
}
function planButton() {
  return state.plan === "active"
    ? '<button class="primary small" data-action="view-results">VIEW RESULTS</button>'
    : '<button class="primary small" data-action="approve-plan">REVIEW PLAN</button>';
}
modules.home = () =>
  '<div class="executive-top"><div><span class="eyebrow">MONTHLY REVENUE GOAL</span><h2>' +
  money(state.target) +
  "</h2>" +
  statusLabel() +
  '</div><div class="goal-track"><div><span>Current revenue</span><b>' +
  money(state.current) +
  "</b></div><div><span>Forecast revenue</span><b>" +
  money(state.forecast) +
  '</b></div><div><span>Projected gap</span><b class="' +
  (state.gap > 0 ? "negative" : "positive") +
  '">' +
  (state.gap > 0 ? "−" + money(state.gap) : "+" + money(Math.abs(state.gap))) +
  "</b></div><div><span>Business health</span><b>" +
  (state.plan === "active" ? "94" : "78") +
  ' / 100</b></div></div></div><section class="operator-alert"><div class="op-icon">✦</div><div><span>AI OPERATOR</span><h2>' +
  (state.plan === "active"
    ? "PLAN ACTIVE · " + money(1500) + " EXPECTED IMPACT"
    : "AI FOUND " + money(state.opportunity) + " IN OPPORTUNITIES") +
  "</h2><p>" +
  (state.plan === "active"
    ? "5 approved actions are executing within your rules."
    : "5 actions prepared. One owner decision required.") +
  "</p></div>" +
  planButton() +
  '</section><div class="grid-4"><article class="kpi"><span>UTILIZATION</span><b>' +
  (state.plan === "active" ? "79%" : "74%") +
  '</b><small>Target 82%</small></article><article class="kpi"><span>RETENTION</span><b>' +
  (state.plan === "active" ? "73%" : "71%") +
  '</b><small>Target 76%</small></article><article class="kpi"><span>TODAY APPOINTMENTS</span><b>' +
  (state.plan === "active" ? "22" : "17") +
  "</b><small>" +
  (state.plan === "active" ? "+5 by Operator" : "3 staff working") +
  '</small></article><article class="kpi"><span>EXPECTED REVENUE</span><b>' +
  (state.plan === "active" ? "€894" : "€684") +
  '</b><small>Today</small></article></div><div class="content-grid"><section class="panel"><div class="panel-head"><h2>Today at a glance</h2><button data-go="live">Open live business →</button></div><div class="metric-list"><div><span>Empty slots</span><b>' +
  (state.plan === "active" ? "3" : "8") +
  "</b></div><div><span>Cancellations</span><b>2</b></div><div><span>Staff working</span><b>3</b></div><div><span>Decisions required</span><b>" +
  (state.plan === "active" ? "0" : "1") +
  '</b></div></div></section><section class="panel notification-card"><span>DECISION PHILOSOPHY</span><h3>Less administration.<br>Fewer decisions.<br>Better outcomes.</h3><p>Normal operations stay quiet. You are notified only when policy, money or strategy requires your judgment.</p></section></div><div class="home-footer"><button class="ghost" data-action="reset-demo">↻ Reset full demo story</button><span>All numbers marked as demo data are simulated.</span></div>';
modules.operator = () => {
  const active = state.plan === "active";
  return '<section class="operator-command"><div class="operator-command-copy"><span class="eyebrow">✦ AI BUSINESS OPERATOR · DEMO</span><h2>' +
    (active ? 'Your growth plan is running.' : 'I found 6 opportunities to close the revenue gap.') +
    '</h2><p>' + (active ? 'Approved actions are executing inside your rules. Outcomes are measured and written back to Business Memory.' : 'I analyzed capacity, return cycles, churn risk and margin. One owner decision unlocks the plan.') +
    '</p></div><div class="operator-goal-ring"><small>MONTHLY GOAL</small><b>'+money(state.target)+'</b><span>'+money(state.forecast)+' forecast</span></div></section>' +
    '<div class="operator-command-metrics"><div><small>CURRENT</small><b>'+money(state.current)+'</b></div><div><small>FORECAST</small><b>'+money(state.forecast)+'</b></div><div><small>GAP</small><b class="'+(state.gap>0?'negative':'positive')+'">'+(state.gap>0?'−'+money(state.gap):'+'+money(Math.abs(state.gap)))+'</b></div><div><small>MODE</small><b>COPILOT</b></div></div>' +
    '<section class="operator-priority"><div class="priority-head"><div><span>HIGHEST-IMPACT OPPORTUNITY</span><h3>Recover demand already inside the business</h3></div><span class="demo-chip">SIMULATED</span></div><div class="priority-body"><div class="priority-number"><small>EXPECTED IMPACT</small><b>+€540</b><span>12 high-value customers</span></div><div class="priority-why"><span>WHY NOW</span><p>47 customers are due to return and Tuesday–Thursday utilization is only 61%. Business Memory favors personalized rebooking over broad discounting.</p></div><div class="priority-confidence"><span>CONFIDENCE</span><b>82%</b><small>Low risk · €18 estimated cost</small></div></div></section>' +
    '<section class="operator-opportunities"><div class="panel-head"><div><span class="eyebrow">OPPORTUNITY QUEUE</span><h2>6 opportunities ranked by expected business impact</h2></div><button class="text-btn" data-action="reasoning">How I ranked these →</button></div>' +
    '<div class="opportunity-queue">' +
    '<article class="op-row featured"><span class="op-rank">01</span><div><b>Reactivate high-value customers</b><small>12 customers · cycle-aware outreach · no broad discount</small></div><span class="op-signal">82% confidence</span><strong>+€540</strong></article>' +
    '<article class="op-row"><span class="op-rank">02</span><div><b>Personalized rebooking</b><small>47 customers due to return · preferred barber/time considered</small></div><span class="op-signal">79% confidence</span><strong>+€390</strong></article>' +
    '<article class="op-row"><span class="op-rank">03</span><div><b>Recover cancellations with smart waitlist</b><small>8 best-fit offers · no discount required</small></div><span class="op-signal">88% confidence</span><strong>+€280</strong></article>' +
    '<article class="op-row"><span class="op-rank">04</span><div><b>Contextual service & product upsell</b><small>Only where purchase history indicates relevance</small></div><span class="op-signal">71% confidence</span><strong>+€170</strong></article>' +
    '<article class="op-row"><span class="op-rank">05</span><div><b>Shift underperforming campaign budget</b><small>Move €47 toward the higher-converting segment</small></div><span class="op-signal">76% confidence</span><strong>+€120</strong></article>' +
    '<article class="op-row quiet"><span class="op-rank">06</span><div><b>Protect two higher-risk bookings</b><small>Confirmation / pre-auth within existing policy</small></div><span class="op-signal">Risk reduction</span><strong>Protect</strong></article></div></section>' +
    '<section class="operator-plan-dock"><div><small>PREPARED PLAN · 5 REVENUE ACTIONS</small><b>+€1,500 expected impact</b><span>€47 estimated cost · 78% plan confidence · Low risk</span></div><div class="plan-actions">' +
    (active ? '<button class="primary" data-action="view-results">VIEW MEASURED IMPACT</button><button class="secondary" data-go="decisions">DECISION LOG</button>' : '<button class="primary" data-action="approve-plan">APPROVE & EXECUTE</button><button class="secondary" data-action="modify-plan">MODIFY</button><button class="secondary" data-action="reject-plan">REJECT</button><button class="text-btn" data-action="reasoning">SHOW REASONING</button>') +
    '</div></section>' +
    '<section class="operator-loop"><span><i>1</i><b>OBSERVE</b><small>Bookings · customers · staff</small></span><em>→</em><span><i>2</i><b>DETECT</b><small>Risks & opportunities</small></span><em>→</em><span><i>3</i><b>PLAN</b><small>Rank expected impact</small></span><em>→</em><span><i>4</i><b>ACT</b><small>Within permissions</small></span><em>→</em><span><i>5</i><b>MEASURE</b><small>Attribute outcomes</small></span><em>→</em><span><i>6</i><b>LEARN</b><small>Update Business Memory</small></span></section>';
};
modules.live = () =>
  '<div class="live-strip"><div><span>LIVE BUSINESS</span><b>3 staff · ' +
  (state.plan === "active" ? "22" : "17") +
  ' appointments</b></div><span class="live-now"><i></i> Updated now</span></div><div class="staff-live"><article><header><span class="avatar lime">SA</span><div><b>Demo Barber D</b><small>BUSY · ends 14:45</small></div></header><div class="seat-progress"><i style="width:82%"></i></div><p>Utilization 92% · next 15:00</p></article><article><header><span class="avatar dark">MK</span><div><b>Demo Barber B</b><small>AVAILABLE · next 15:30</small></div></header><div class="seat-progress"><i style="width:61%"></i></div><p>Capacity for +€2,100 / month</p></article><article class="' +
  (state.liveSlotFilled ? "" : "attention") +
  '"><header><span class="avatar sand">DS</span><div><b>Demo Barber A</b><small>' +
  (state.liveSlotFilled
    ? "BOOKED · Demo Customer M at 14:30"
    : "CANCELLATION · 14:30 available") +
  '</small></div></header><div class="seat-progress"><i style="width:' +
  (state.liveSlotFilled ? "79" : "58") +
  '%"></i></div><p>' +
  (state.liveSlotFilled
    ? "€45 recovered · recorded in Impact"
    : "8 matching customers found") +
  "</p></article></div>" +
  (state.liveSlotFilled
    ? '<section class="resolved-card"><span>✓ SLOT FILLED</span><h2>Demo Waitlist Guest accepted the 14:30 appointment.</h2><p>Calendar, customer history, forecast, Impact, Decision Log and Business Memory were updated.</p><button class="primary" data-go="decisions">View decision trail</button></section>'
    : '<section class="decision-required"><div><span>DECISION REQUIRED</span><h2>€45 revenue opportunity detected.</h2><p>8 matching customers found. Waitlist offers are allowed automatically by your policy.</p></div><div><small>POTENTIAL REVENUE</small><b>€45</b><button class="primary" data-action="fill-live-slot">FILL SLOT</button></div></section>');
modules.goals = () =>
  '<div class="goals-intro"><div><span>OWNER RESPONSIBILITY</span><h2>Set outcomes. The Operator handles the work.</h2><p>Every recommendation and autonomous action is evaluated against these goals and your rules.</p></div><span class="demo-chip">DEMO DATA</span></div><div class="goal-list">' +
  [
    [
      "Monthly revenue",
      "€25,000",
      "€" + (state.forecast / 1000).toFixed(1) + "k",
      state.plan === "active" ? "100%" : "95%",
    ],
    [
      "Utilization",
      "82%",
      state.plan === "active" ? "79%" : "74%",
      state.plan === "active" ? "96%" : "90%",
    ],
    ["Retention", "76%", state.plan === "active" ? "73%" : "71%", Math.round((state.plan === "active" ? 73 : 71) / 76 * 100) + "%"],
    ["Average ticket", "€49", "€46", "94%"],
    ["Customer rating", "4.9", "4.9", "100%"],
    ["Profit margin", "24%", "22.8%", "95%"],
  ]
    .map(
      (g) =>
        "<article><div><span>" +
        g[0] +
        "</span><b>" +
        g[1] +
        '</b></div><div class="goal-bar"><i style="width:' +
        g[3] +
        '"></i></div><div><small>CURRENT / FORECAST</small><b>' +
        g[2] +
        '</b></div><button data-action="goal-improve">LET AI IMPROVE</button></article>',
    )
    .join("") +
  '</div><section class="budget-card"><div><span>MARKETING BUDGET</span><b>€600 / month</b></div><p>€384 used · Operator may automatically spend up to €100 / week.</p><button class="ghost" data-go="autopilot">Edit rule</button></section>';
modules.autopilot = () =>
  '<div class="mode-select"><button><span>ASSIST</span><small>AI identifies and suggests only.</small></button><button class="active"><span>COPILOT</span><small>AI prepares; owner approves material decisions.</small></button><button><span>AUTOPILOT</span><small>AI executes within owner-defined rules.</small></button></div><section class="permission-panel"><div class="panel-head"><div><h2>Execution permissions</h2><small>The owner can change every rule. Price changes are never automatic.</small></div><span class="demo-chip">DEFAULT · COPILOT</span></div><div class="permission-list">' +
  permissionRow("marketing", "Marketing spend", "≤ €100 / week", "Automatic") +
  permissionRow("discount", "Discount", "≤ 10%", "Automatic") +
  permissionRow("waitlist", "Waitlist offers", "No spend", "Automatic") +
  permissionRow("rebooking", "Rebooking", "Existing customers", "Automatic") +
  permissionRow(
    "reviews",
    "Review requests",
    "After completed visit",
    "Automatic",
  ) +
  permissionRow(
    "reactivation",
    "Customer reactivation",
    "No discount",
    "Automatic",
  ) +
  permissionRow("inventory", "Inventory purchase", "> €50", "Approval") +
  permissionRow("refund", "Refund", "Any amount", "Approval") +
  permissionRow("schedule", "Staff schedule change", "Any change", "Approval") +
  permissionRow("price", "Price change", "Any change", "Never automatic") +
  '</div></section><section class="notification-rule"><div><span>NOTIFICATION RULE</span><h3>Notify me only when a decision is required.</h3><p>Routine executions are summarized in the Decision Log and daily brief.</p></div><div class="toggle on"></div></section>';
function permissionRow(k, n, l, m) {
  return (
    '<div class="permission-row"><div><b>' +
    n +
    "</b><small>" +
    l +
    '</small></div><select data-permission="' +
    k +
    '"><option ' +
    (state.permissions[k] ? "selected" : "") +
    ">Automatic</option><option " +
    (!state.permissions[k] ? "selected" : "") +
    '>Approval</option><option>Never</option></select><span class="policy-state ' +
    (state.permissions[k] ? "auto" : "approval") +
    '">' +
    m +
    "</span></div>"
  );
}
modules.memory = () =>
  '<div class="memory-hero"><span>BUSINESS MEMORY</span><h2>The Operator improves strategy from outcomes, not assumptions.</h2><p>Only observed business results are promoted into memory.</p></div><div class="memory-grid"><article><span>REBOOKING</span><h3>Personalized rebooking performs 2.3× better than discounts.</h3><small>Based on 184 completed outreach actions</small></article><article><span>CAPACITY</span><h3>Thursday 13:00–16:00 consistently underperforms.</h3><small>Observed across 14 weeks</small></article><article><span>CUSTOMER CYCLE</span><h3>Demo Barber B’s customers return every 26.4 days on average.</h3><small>Confidence 91%</small></article><article><span>MARGIN</span><h3>Saturday discounts reduce margin without meaningful growth.</h3><small>Strategy guardrail updated</small></article><article><span>REVIEWS</span><h3>Review requests within two hours perform 34% better.</h3><small>Based on 312 completed visits</small></article>' +
  (state.plan === "active"
    ? '<article class="new-memory"><span>NEW · PLAN RESULT</span><h3>Cycle-aware reactivation closed the revenue gap without increasing discounts.</h3><small>Recorded from approved plan · today</small></article>'
    : "") +
  '</div><section class="strategy-change"><div><span>AI STRATEGY CHANGE</span><h2>Stop using broad discounts for slow periods.</h2></div><div class="strategy-flow"><div><small>OLD STRATEGY</small><b>15% Tuesday discount</b></div><div><small>WHAT HAPPENED</small><b>Bookings +4%, margin −11%</b></div><div><small>LEARNING</small><b>Timing beats discounting</b></div><div><small>NEXT STRATEGY</small><b>Cycle-aware rebooking first</b></div></div></section>';
modules.simulator = () =>
  '<section class="simulator-head"><span>ASK YOUR BUSINESS</span><h2>Test a decision before you make it.</h2><p>Predictive outputs below are clearly labeled simulated and are not financial guarantees.</p><span class="demo-chip">DEMO / SIMULATED DATA</span></section><div class="question-chips"><button data-sim="price">What happens if I increase haircut prices by €5?</button><button data-sim="hire">What happens if I hire another employee?</button><button data-sim="sunday">Should we open Sundays?</button><button data-sim="marketing">What if I spend €500 more on marketing?</button><button data-sim="discount">What if we stop discounts?</button></div><div id="simulationResult">' +
  simulation("price") +
  "</div>";
function simulation(k) {
  let data = {
    price: [
      "Increase haircut prices by €5",
      "+€1,840",
      "+€1,310",
      "−3.2%",
      "Medium",
      "82%",
      "Increase €3 for new customers first",
    ],
    hire: [
      "Hire another employee",
      "+€4,200",
      "+€1,460",
      "+18% capacity",
      "Medium",
      "74%",
      "Add two peak-day contractors first",
    ],
    sunday: [
      "Open Sundays",
      "+€1,060",
      "−€240",
      "Low organic demand",
      "High",
      "68%",
      "Pilot two Sundays per month",
    ],
    marketing: [
      "Add €500 marketing",
      "+€1,280",
      "+€430",
      "+37 leads",
      "Medium",
      "72%",
      "Spend €220 on reactivation instead",
    ],
    discount: [
      "Stop discounts",
      "−€320",
      "+€610",
      "−5 bookings",
      "Low",
      "86%",
      "Replace with personalized rebooking",
    ],
  }[k];
  return (
    '<section class="simulation-card"><header><div><small>SCENARIO</small><h3>' +
    data[0] +
    '</h3></div><span class="demo-chip">SIMULATED</span></header><div class="scenario-grid"><div><small>CURRENT SCENARIO</small><b>€23,680 forecast</b></div><div><small>PREDICTED REVENUE</small><b>' +
    data[1] +
    "</b></div><div><small>PROFIT IMPACT</small><b>" +
    data[2] +
    "</b></div><div><small>DEMAND IMPACT</small><b>" +
    data[3] +
    "</b></div><div><small>RISK</small><b>" +
    data[4] +
    "</b></div><div><small>CONFIDENCE</small><b>" +
    data[5] +
    '</b></div></div><div class="alternative"><small>LOWER-RISK ALTERNATIVE</small><b>' +
    data[6] +
    "</b></div></section>"
  );
}
modules.locations = () =>
  '<div class="location-grid"><article><div><span>VIENNA CENTER</span><b>Health 94</b></div><h3>€25,180</h3><p>Forecast revenue · 82% utilization</p><span class="badge">ON TRACK</span></article><article class="location-risk"><div><span>VIENNA WEST</span><b>Health 78</b></div><h3>€18,420</h3><p>Forecast revenue · 61% utilization</p><span class="badge red">ATTENTION</span></article><article><div><span>VIENNA NORTH</span><b>Health 87</b></div><h3>€21,740</h3><p>Forecast revenue · 76% utilization</p><span class="badge blue">STABLE</span></article></div><section class="decision-required"><div><span>OPERATOR DIAGNOSIS</span><h2>Vienna West requires attention.</h2><p>Tue–Thu capacity is underused; rebooking is 14 points below network average.</p></div><div><small>RECOVERABLE / MONTH</small><b>€2,140</b><button class="primary" data-action="diagnose-location">DIAGNOSE</button></div></section>';
modules.decisions = () =>
  '<div class="section-bar"><div><h2>Decision Log</h2><small class="muted">Complete audit trail · newest first</small></div><span class="demo-chip">DEMO DATA</span></div><div class="decision-log">' +
  (state.recurringCreated
    ? decisionEntry(
        "Today · 14:18",
        "Manual recurring booking requested",
        "4 cycle-aware visits reserved",
        "€0",
        "Forecast +€168",
        "Manual control uses the same shared state",
      )
    : "") +
  (state.manualBooking
    ? decisionEntry(
        "Today · 14:12",
        "Owner created an appointment",
        "Demo Customer N booked with Demo Barber B",
        "€0",
        "Forecast +€42",
        "Manual actions remain fully auditable",
      )
    : "") +
  (state.liveSlotFilled
    ? decisionEntry(
        "Today · 14:03",
        "Cancellation detected",
        "8 matching customers found → waitlist contacted",
        "€0",
        "Demo Customer M booked · €45 recovered",
        "Result added to Business Memory",
      )
    : "") +
  (state.plan === "active"
    ? decisionEntry(
        "Today · 13:48",
        "Revenue goal projected to miss by €1,320",
        "5-action plan approved by owner",
        "€47",
        "Forecast increased to €25,180",
        "Cycle-aware rebooking outperformed discounts",
      )
    : "") +
  decisionEntry(
    "Yesterday · 18:12",
    "Completed visit with 5★ signal",
    "Review request sent within 2 hours",
    "€0.06",
    "Review received",
    "Fast review timing performs 34% better",
  ) +
  decisionEntry(
    "Sep 20 · 09:15",
    "High no-show risk on peak slot",
    "Card pre-authorization requested",
    "€0",
    "Booking confirmed · €52 protected",
    "Pre-auth effective for explained high-risk cases",
  ) +
  "</div>";
function decisionEntry(w, y, a, c, r, l) {
  return (
    '<article><div class="decision-when">' +
    w +
    "</div><div><small>WHY</small><b>" +
    y +
    "</b></div><div><small>WHAT</small><b>" +
    a +
    "</b></div><div><small>COST</small><b>" +
    c +
    "</b></div><div><small>RESULT</small><b>" +
    r +
    "</b></div><div><small>LEARNING</small><b>" +
    l +
    "</b></div></article>"
  );
}
modules.customers = () =>
  '<div class="section-bar"><div><h2>Customer Intelligence</h2><small class="muted">1,284 profiles · decisions, not database administration</small></div><span class="demo-chip">DEMO DATA</span></div><div class="customer-layout"><section class="customer-list"><div class="list-search"><input placeholder="Search customer…"></div><div class="client-row active"><span class="avatar dark">LM</span><div><b>Demo Customer</b><small>VIP · LTV €1,840</small></div></div><div class="client-row"><span class="avatar lime">MF</span><div><b>Demo Customer B</b><small>' +
  (state.plan === "active"
    ? "REACTIVATED · booked"
    : "LIKELY OVERDUE · 71% AI chance") +
  '</small></div></div><div class="client-row"><span class="avatar sand">PN</span><div><b>Demo Customer C</b><small>Churn risk · high value</small></div></div></section><section class="customer-profile"><div class="profile-top"><div class="profile-name"><span class="avatar dark">LM</span><div><h2>Demo Customer</h2><p>VIP · preferred employee: Demo Barber A · preferred time: 16:00–18:00</p></div></div><div class="profile-actions"><button class="primary small" data-action="reactivate">REACTIVATE</button></div></div><div class="profile-body"><div class="profile-stats"><div class="mini-stat"><span>LIFETIME VALUE</span><b>€1,840</b></div><div class="mini-stat"><span>VISITS</span><b>28</b></div><div class="mini-stat"><span>AVERAGE SPEND</span><b>€65.70</b></div><div class="mini-stat"><span>TYPICAL CYCLE</span><b>25 days</b></div><div class="mini-stat"><span>LAST VISIT</span><b>28 Aug</b></div><div class="mini-stat"><span>NO-SHOWS</span><b>0</b></div><div class="mini-stat"><span>LOYALTY</span><b>840 pts</b></div><div class="mini-stat"><span>MEMBERSHIP</span><b>NOIR Plus</b></div></div><section class="customer-ai"><span>✦ AI STATUS · LIKELY OVERDUE</span><div><p>Return probability without action</p><b>34%</b></div><div><p>Personalized rebooking probability</p><b>71%</b></div><p>Predicted next visit: September 24–29 · recommended channel: WhatsApp · no discount.</p></section><div class="customer-tabs"><span>Booking history</span><span>Payment history</span><span>Notes & preferences</span><span>Photos</span><span>Communication</span></div><section class="cut-memory"><div class="cut-head"><div><span>CUT MEMORY</span><h3>0 → 1.5 low–mid fade · 5 cm textured top</h3></div><span>Updated Aug 28</span></div></section></div></section></div>';
modules.staff = () =>
  '<div class="section-bar"><div><h2>Staff Intelligence</h2><small class="muted">Capacity and economics · no vanity ranking</small></div><span class="demo-chip">DEMO DATA</span></div><div class="staff-cards"><article><header><span class="avatar lime">SA</span><div><h3>Demo Barber D</h3><p>Senior barber</p></div></header><div class="staff-metrics"><span>Revenue <b>€8,420</b></span><span>Utilization <b>94%</b></span><span>Retention <b>82%</b></span><span>Avg. ticket <b>€58</b></span><span>Hours <b>168</b></span><span>Payout est. <b>€3,940</b></span></div><div class="staff-insight"><b>✦ Capacity insight</b><p>Demo Barber D is approaching capacity. Additional marketing is unlikely to produce meaningful growth.</p><button data-action="staff-plan">CREATE GROWTH PLAN</button></div></article><article><header><span class="avatar dark">MK</span><div><h3>Demo Barber B</h3><p>Barber & stylist</p></div></header><div class="staff-metrics"><span>Revenue <b>€5,260</b></span><span>Utilization <b>68%</b></span><span>Retention <b>74%</b></span><span>Avg. ticket <b>€49</b></span><span>Hours <b>160</b></span><span>Payout est. <b>€2,710</b></span></div><div class="staff-insight opportunity-insight"><b>✦ Growth capacity</b><p>Demo Barber B has capacity for approximately €2,100 additional monthly revenue.</p><button data-action="staff-plan">CREATE GROWTH PLAN</button></div></article></div><section class="core-links"><span>Schedule</span><span>Roles & permissions</span><span>Commission</span><span>Tips</span><span>Holidays</span><span>Working hours</span><span>Services</span><span>Customers</span></section>';
modules.calendar = () =>
  '<div class="section-bar"><div><h2>Calendar · September 22</h2><small class="muted">3 staff · ' +
  (state.plan === "active" ? "79%" : "74%") +
  " utilization · " +
  (state.plan === "active" ? "5 Operator bookings added" : "8 empty slots") +
  '</small></div><div class="filters"><button class="active">Day</button><button>Week</button><button>Locations</button><button data-action="manual-booking">+ Manual booking</button></div></div>' +
  (state.manualBooking
    ? '<section class="state-change-banner"><b>Manual booking added · Demo Customer N · Classic Cut · 18:00</b><span>+€42 forecast · shared demo state</span></section>'
    : "") +
  (state.recurringCreated
    ? '<section class="state-change-banner"><b>Recurring series created · Demo Risk Guest A · 4 visits</b><span>+€168 forecast · next 4 cycles reserved</span></section>'
    : "") +
  (state.plan === "active"
    ? '<section class="state-change-banner"><b>✓ OPERATOR PLAN APPLIED</b><span>5 new bookings added · forecast +€1,500 · traceable in Impact</span></section>'
    : "") +
  '<div class="calendar-board">' +
  calendar() +
  "</div>" +
  (state.plan === "active"
    ? '<section class="new-bookings"><h3>New bookings from approved plan</h3><div><span>Demo Customer B · Rebooking</span><b>Wed 17:00 · €42</b></div><div><span>Demo Customer C · Reactivation</span><b>Thu 15:30 · €52</b></div><div><span>Demo Customer M · Waitlist recovery</span><b>Today 14:30 · €45</b></div></section>'
    : "");
modules.impact = () =>
  '<section class="impact-hero"><div><span class="demo-chip">DEMO DATA · ATTRIBUTED</span><h2>' +
  money(state.impact) +
  ' <span>estimated business impact</span></h2><p>Every amount links to an AI action, customer and booking.</p></div><div class="roi">' +
  Math.round(state.impact / MONTHLY_PLAN_EUR) +
  '×<small> impact / €49 subscription</small></div></section><div class="impact-grid"><article><small>REVENUE GENERATED</small><b>' +
  money(state.plan === "active" ? 3610 : 2410) +
  "</b><span>from completed / expected bookings</span></article><article><small>REVENUE RECOVERED</small><b>" +
  money(state.plan === "active" ? 870 : 570) +
  "</b><span>cancellations and churn</span></article><article><small>COSTS AVOIDED</small><b>€340</b><span>no-shows and inefficient spend</span></article><article><small>AI ACTIONS EXECUTED</small><b>" +
  (state.plan === "active" ? "127" : "122") +
  "</b><span>view audit trail</span></article><article><small>CUSTOMERS RECOVERED</small><b>" +
  (state.plan === "active" ? "31" : "19") +
  "</b><span>reactivated and booked</span></article><article><small>EMPTY APPOINTMENTS FILLED</small><b>" +
  (state.plan === "active" ? "17" : "12") +
  "</b><span>waitlist and direct offers</span></article><article><small>OWNER TIME SAVED</small><b>" +
  (state.plan === "active" ? "19.4" : "13.8") +
  ' h</b><span>estimated from automated work</span></article></div><section class="attribution-table"><div class="panel-head"><h2>Attribution trail</h2><span class="demo-chip">CLICKABLE DEMO DATA</span></div><div data-action="impact-detail"><span>Cycle-aware reactivation plan</span><b>12 customers</b><strong>+€540</strong><em>View →</em></div><div data-action="impact-detail"><span>Cancellation / waitlist recovery</span><b>8 offers · 3 bookings</b><strong>+€280</strong><em>View →</em></div><div data-action="impact-detail"><span>Personalized rebooking</span><b>47 messages · 9 bookings</b><strong>+€390</strong><em>View →</em></div><div data-action="impact-detail"><span>No-show protection</span><b>5 protected bookings</b><strong>+€238</strong><em>View →</em></div></section>';
function renderModule(id) {
  if(!titles[id]||!modules[id])return;
  state.module = id;
  saveDemoState();
  if(!ownerDemoMode&&ownerDashboardData){$("#pageTitle").textContent=titles[id][0];$("#pageSub").textContent=ownerDashboardData.business.name+" · Live workspace";$("#moduleContent").innerHTML=liveWorkspace(id)+deskButton(id);bindLiveWorkspace();bindLiveOwnerRows();bind();if(document.readyState!=="loading")saveRoute();return;}
  let t = titles[id];
  $("#pageTitle").textContent = t[0];
  $("#pageSub").textContent = t[1];
  $("#moduleContent").innerHTML = '<p class="demo-chip" role="status">ILLUSTRATIVE DEMO · Sample metrics and simulated actions. Live data is explicitly labelled below.</p>'+modules[id]();
  if (!ownerDemoMode && ownerDashboardData && ["home","calendar","customers"].includes(id)) { $("#moduleContent").insertAdjacentHTML("afterbegin",liveSubscriptionPanel()+liveOnboardingPanel()+liveMetricsPanel()+liveOwnerPanel()+(id==="customers"||id==="home"?liveCrmPanel():"")); bindOnboarding(); bindLiveCrm(); }
  if (!ownerDemoMode && ownerAccessToken && id==="settings") { if(ownerBusinessSettings) $("#moduleContent").insertAdjacentHTML("afterbegin",liveSettingsPanel()); if(ownerSetup) $("#moduleContent").insertAdjacentHTML("afterbegin",liveSetupPanel()); }
  if(!ownerDemoMode&&ownerAccessToken&&['operator','impact','decisions'].includes(id)){
   const epoch=ownerSessionEpoch;
   loadLiveOperator().then(snapshot=>{
    if(snapshot&&snapshot===liveOperatorSnapshot&&epoch===ownerSessionEpoch&&id===state.module)
     $("#moduleContent").insertAdjacentHTML("afterbegin",liveOperatorBanner());
   });
  }
  if (state.guestBooking && ["calendar","customers","money","impact","decisions"].includes(id)) {
    const b = state.guestBooking;
    const synced = document.createElement("section");
    synced.className = "synced-booking";
    synced.innerHTML =
      '<div><span>SYNCED GUEST BOOKING · WORKING DEMO</span><h3>' +
      (id === "money" ? "No online payment collected" :
       id === "impact" ? "Direct booking · excluded from AI attribution" :
       id === "customers" ? "Demo Guest profile updated" :
       id === "decisions" ? "Guest lifecycle audit trail" :
       "Guest booking added to calendar") +
      '</h3><p>' + escLive(b.service) + ' · ' + escLive(b.barber) + ' · ' + escLive(b.time) +
      ' · Total €' + b.price + ' · Deposit €' + (b.deposit || 0) + ' · Remaining €' + b.remaining +
      '</p></div><b>' + (b.status === "Cancelled" ? "CANCELLED" : "CONFIRMED") + '</b>';
    $("#moduleContent").prepend(synced);
    if(state.futureBooking && ["calendar","customers"].includes(id)){
      const f=document.createElement("section"); f.className="synced-booking";
      f.innerHTML='<div><span>FUTURE REBOOK · WORKING DEMO</span><h3>Next visit reserved</h3><p>'+state.futureBooking.service+' · '+state.futureBooking.barber+' · '+state.futureBooking.time+' · €'+state.futureBooking.price+'</p></div><b>CONFIRMED</b>';
      $("#moduleContent").prepend(f);
    }
    if(id==="decisions" && state.guestEvents.length){
      const trail=document.createElement("section"); trail.className="guest-audit-trail";
      trail.innerHTML='<div class="panel-head"><h2>Guest booking events</h2><span class="demo-chip">WORKING DEMO</span></div>'+
        state.guestEvents.map(x=>'<div class="guest-event"><b>'+x.type+'</b><span>'+x.detail+'</span><strong>'+x.result+'</strong></div>').join("");
      $("#moduleContent").prepend(trail);
    }
  }
  $$("[data-module]").forEach((b) =>
    b.classList.toggle("active", b.dataset.module === id),
  );
  bind();
  bindLiveOwnerRows();
  window.scrollTo({ top: 0, behavior: "instant" });
  if(document.readyState!=="loading")saveRoute();
}
window.renderModule = renderModule;
window.act = act;
window.openDrawer = openDrawer;
window.closeDrawer = closeDrawer;

// One delegated controller for dynamic Owner OS controls. It survives every innerHTML rerender.
document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : e.target?.parentElement;
  if (!target) return;
  const go = target.closest("[data-go]");
  if (go) { e.preventDefault(); if(go.closest('#drawer'))closeDrawer(); return renderModule(go.dataset.go); }

  const action = target?.closest("[data-action]");
  if(action?.dataset.action==="guest-auth-info"){e.preventDefault();openDrawer('<h2>Apple / Google</h2><p>Apple- und Google-Anmeldung sind noch nicht eingerichtet. Buche ohne Konto mit Name und Email oder Telefon. / Apple and Google sign-in are not connected yet. Book without an account using your name and email or phone.</p><button class="secondary" data-action="close-drawer">OK</button>');return;}
  if(action?.dataset.action==="manage-guest-booking"){e.preventDefault();openGuestBookingManager();return;}
  if(action?.dataset.action==="crm-save-memory" && !ownerDemoMode){e.preventDefault();const id=action.dataset.customerId;ownerRpc("owner_save_cut_memory",{p_customer_id:id,p_notes:$("#crmMemory").value,p_rebook_interval_days:Number($("#crmDays").value)||28}).then(()=>refreshOwnerLive()).then(()=>{closeDrawer();toast("Customer memory saved");}).catch(()=>toast("Could not save"));return;}
  if(action?.dataset.action==="crm-save-consent" && !ownerDemoMode){e.preventDefault();const id=action.dataset.customerId;ownerRpc("owner_set_marketing_consent",{p_customer_id:id,p_consent:$("#crmConsent").checked}).then(()=>refreshOwnerLive()).then(()=>toast("Consent preference saved")).catch(()=>toast("Could not save consent"));return;}
  if(action?.dataset.action==="crm-export" && !ownerDemoMode){e.preventDefault();const id=action.dataset.customerId;ownerRpc("owner_export_customer",{p_customer_id:id}).then(d=>downloadJson("kavelyq-customer-export.json",d)).catch(()=>toast("Could not export"));return;}
  if(action?.dataset.action==="crm-anonymize-confirm" && !ownerDemoMode){e.preventDefault();const id=action.dataset.customerId;openDrawer('<span class="drawer-kicker">PERMANENT PRIVACY ACTION</span><h2>Anonymize customer?</h2><p>This removes the customer’s personal data from NELAVUDARI. This cannot be undone.</p><label>Type ANONYMIZE to confirm<input id="anonConfirm" autocomplete="off"></label><button class="danger" data-action="crm-anonymize-now" data-customer-id="'+id+'">Permanently anonymize</button>');return;}
  if(action?.dataset.action==="crm-anonymize-now" && !ownerDemoMode){e.preventDefault();if($("#anonConfirm")?.value!=="ANONYMIZE")return toast("Confirmation required","Type ANONYMIZE exactly.");const id=action.dataset.customerId;ownerRpc("owner_delete_customer_data",{p_customer_id:id}).then(()=>refreshOwnerLive()).then(()=>{closeDrawer();toast("Customer anonymized","Personal data removed.");}).catch(()=>toast("Could not anonymize"));return;}
  if(action?.dataset.action==="owner-signout"){e.preventDefault();ownerSignOut();return;}
  if(action?.dataset.action==="save-live-service" && !ownerDemoMode){e.preventDefault();const id=action.dataset.serviceId;withLiveSetupSave(()=>ownerRpc("owner_update_service",{p_service_id:id,p_name:$('[data-edit-svc-name="'+id+'"]').value,p_duration_minutes:Number($('[data-edit-svc-dur="'+id+'"]').value),p_price_cents:eurosToCents($('[data-edit-svc-price="'+id+'"]').value),p_active:$('[data-edit-svc-active="'+id+'"]').checked})).catch(()=>toast("Could not save service"));return;}
  if(action?.dataset.action==="save-live-staff" && !ownerDemoMode){e.preventDefault();const id=action.dataset.staffId;withLiveSetupSave(()=>ownerRpc("owner_update_staff",{p_staff_id:id,p_name:$('[data-edit-staff-name="'+id+'"]').value,p_active:$('[data-edit-staff-active="'+id+'"]').checked})).catch(()=>toast("Could not save staff"));return;}
  if(action?.dataset.action==="remove-live-timeoff" && !ownerDemoMode){e.preventDefault();withLiveSetupSave(()=>ownerRpc("owner_remove_time_off",{p_time_off_id:action.dataset.timeoffId})).catch(()=>toast("Could not remove blocked time"));return;}
  if(action?.dataset.action==="manage-live-setup" && !ownerDemoMode){e.preventDefault();openLiveSetup();return;}
  if(action?.dataset.action==="add-live-service" && !ownerDemoMode){e.preventDefault();withLiveSetupSave(()=>ownerRpc("owner_add_service",{p_name:$("#newSvcName").value,p_duration_minutes:Number($("#newSvcDur").value),p_price_cents:eurosToCents($("#newSvcPrice").value)})).catch(()=>toast("Could not add service","Check the fields."));return;}
  if(action?.dataset.action==="add-live-staff" && !ownerDemoMode){e.preventDefault();withLiveSetupSave(()=>ownerRpc("owner_add_staff",{p_name:$("#newStaffName").value})).catch(()=>toast("Could not add staff","Check the name."));return;}
  if(action?.dataset.action==="save-live-hours" && !ownerDemoMode){e.preventDefault();const sid=action.dataset.staffId;const days=[0,1,2,3,4,5,6].map(i=>({weekday:i,start:$('[data-live-start="'+sid+'|'+i+'"]').value,end:$('[data-live-end="'+sid+'|'+i+'"]').value,enabled:$('[data-live-day="'+sid+'|'+i+'"]').checked}));withLiveSetupSave(()=>ownerRpc("owner_set_staff_week_hours",{p_staff_id:sid,p_days:days})).catch(()=>toast("Could not save hours","No weekly changes were applied. Check all opening and closing times."));return;}
  if(action?.dataset.action==="add-live-timeoff" && !ownerDemoMode){e.preventDefault();const sid=action.dataset.staffId;withLiveSetupSave(()=>ownerRpc("owner_add_time_off_local",{p_staff_id:sid,p_starts_local:$('[data-off-start="'+sid+'"]').value,p_ends_local:$('[data-off-end="'+sid+'"]').value,p_reason:$('[data-off-reason="'+sid+'"]').value})).catch(e=>toast("Could not block time",e.message.includes("TIME_OFF_CONFLICTS_WITH_BOOKING")?"An appointment already occupies this time.":e.message.includes("TIME_OFF_ALREADY_BLOCKED")?"This time is already blocked.":e.message.includes("INVALID_LOCAL_TIME")?"That time does not exist because of daylight saving.":"Check start and end in the business timezone."));return;}
  if(action?.dataset.action==="guest-load-slots"){e.preventDefault();loadGuestManageSlots();return;}
  if(action?.dataset.action==="guest-self-cancel"){e.preventDefault();cancelGuestBooking();return;}
  if(action?.dataset.action==="edit-live-settings" && !ownerDemoMode){e.preventDefault();openLiveSettings();return;}
  if(action?.dataset.action==="save-live-settings" && !ownerDemoMode){
    e.preventDefault();
    const val=id=>$("#"+id)?.value||"";
    ownerRpc("owner_update_business_settings",{p_contact_email:val("lsEmail"),p_contact_phone:val("lsPhone"),p_address:val("lsAddress"),p_cancellation_window_hours:Number(val("lsCancel")),p_deposit_percent:Number(val("lsDeposit")),p_no_show_policy:val("lsPolicy"),p_privacy_url:val("lsPrivacy"),p_terms_url:val("lsTerms")}).then(x=>{ownerBusinessSettings=x;closeDrawer();renderModule("settings");toast("Live settings saved","Booking policy updated.");}).catch(()=>toast("Could not save","Check the policy values and try again."));return;
  }
  if(action?.dataset.action==="new-appointment" && !ownerDemoMode && ownerDashboardData){e.preventDefault();ownerBookingModal("create");return;}
  if (action && !action.matches('[data-action="repeat-cut"],[data-action="waitlist"],[data-action="new-booking"]')) {
    e.preventDefault();
    return act(action.dataset.action, action);
  }

  const coreTab = target?.closest("[data-core-tab]");
  if (coreTab) { e.preventDefault(); state.coreTab = coreTab.dataset.coreTab; return renderModule("core"); }

  const sim = target?.closest("[data-sim]");
  if (sim) {
    e.preventDefault();
    const out = $("#simulationResult");
    if (out) out.innerHTML = simulation(sim.dataset.sim);
    $$("[data-sim]").forEach(x => x.classList.toggle("active", x === sim));
  }
});

function bind() {
  bindOwnerControls();
  $$("[data-permission]").forEach(
    (s) =>
      (s.onchange = () => {
        state.permissions[s.dataset.permission] = s.value === "Automatic";
        toast(
          "Policy updated",
          s.closest(".permission-row").querySelector("b").textContent +
            " · " +
            s.value,
        );
      }),
  );
  $$(".mode-select button").forEach(
    (b) =>
      (b.onclick = () => {
        $$(".mode-select button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        toast("Operating mode changed", b.querySelector("span").textContent);
      }),
  );
  $$("[data-tip]").forEach(
    (b) =>
      (b.onclick = () => {
        $$("[data-tip]").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        state.tip = +b.dataset.tip;
        checkout();
      }),
  );
  $$(".payment-methods button").forEach(
    (b) =>
      (b.onclick = () => {
        $$(".payment-methods button").forEach((x) =>
          x.classList.remove("active"),
        );
        b.classList.add("active");
      }),
  );
}
let drawerReturnFocus=null;
let drawerRevision = 0;
function openDrawer(h) {
  clearTimeout($('#salonDesk')?.processTimer);
  drawerRevision++;
  clearPrivateBalances();
  $('#historyRows')?.endSession?.();
  drawerReturnFocus=document.activeElement;
  $("#drawerContent").innerHTML = h;
  $("#drawer").classList.remove("hidden");
  $("#overlay").classList.remove("hidden");
  const drawer=$("#drawer");drawer.setAttribute("aria-label",drawer.querySelector("h2")?.textContent||"Details");
  drawer.querySelector("button,input,select,textarea,a[href]")?.focus();
  // Dynamic actions use the single delegated controller.
}
function closeDrawer() {
  clearTimeout($('#salonDesk')?.processTimer);
  drawerRevision++;
  clearPrivateBalances();
  $('#historyRows')?.endSession?.();
  $("#drawer").classList.add("hidden");
  $("#overlay").classList.add("hidden");
  if($('#salonSearch')&&$('#salesEntry')?.dataset.directoryCover==='true'){
   const cover=$('#salesEntry');delete cover.dataset.directoryCover;
   if(!ownerAccessToken){cover.classList.remove('hidden');cover.querySelector('a[href="?view=directory"]')?.focus();return;}
  }
  if(drawerReturnFocus?.isConnected)drawerReturnFocus.focus();
}
function appointment() {
  openDrawer(
    '<span class="drawer-kicker">BOOKING · TODAY 16:15</span><h2>Demo Customer</h2><p class="muted">Skin Fade + Beard · Demo Barber A · 60 min</p><div class="drawer-section"><div class="detail-grid"><div><small>STATUS</small><b>✓ Confirmed</b></div><div><small>PAYMENT</small><b>€52 on site</b></div><div><small>RISK</small><b>Low · 4%</b></div><div><small>CYCLE</small><b>Day 25 · on schedule</b></div></div></div><div class="drawer-section"><h3>✦ Cut Memory</h3><p>0 → 1.5 low–mid fade · 5 cm textured top · 6 mm beard · Matte Clay · keep natural crown.</p></div><div class="drawer-section"><h3>Customer history</h3><p>12 visits · €624 spend · 0 no-shows · 4.9 ★ average review</p></div><div class="drawer-actions"><button class="confirm" data-action="open-checkout">Open checkout</button><button data-action="message-client">Message</button><button data-action="reschedule">Reschedule</button><button class="danger" data-action="cancel-booking">Cancel</button></div>',
  );
}
let liveOperatorSnapshot=null,operatorRead=0;
async function loadLiveOperator(){
 if(ownerDemoMode||!ownerAccessToken)return null;
 const generation=++operatorRead,epoch=ownerSessionEpoch,business=ownerDashboardData?.business?.id;
 liveOperatorSnapshot=null;
 try{
  const snapshot=await ownerRpc("owner_operator_snapshot",{});
  if(!business||epoch!==ownerSessionEpoch||generation!==operatorRead||ownerDashboardData?.business?.id!==business)return null;
  liveOperatorSnapshot=snapshot;return snapshot;
 }catch{return null;}
}
function liveOperatorBanner(){
 if(ownerDemoMode||!liveOperatorSnapshot)return "";
 const s=liveOperatorSnapshot.signals||{},d=(liveOperatorSnapshot.decisions||[])[0];
 return '<section class="synced-booking"><div><span>AI OPERATOR · LIVE BUSINESS SIGNALS</span><h3>'+escLive(s.cancelled_future)+' cancelled future slots · '+escLive(s.upcoming_7d)+' upcoming bookings</h3><p>Booked revenue in current month: €'+((s.booked_revenue_cents||0)/100).toFixed(0)+' · '+escLive(s.customers)+' customers</p></div><b>LIVE</b></section>'+
 (d?'<section class="guest-audit-trail"><div class="panel-head"><h2>Latest live decision</h2><span class="demo-chip">'+escLive(String(d.status).toUpperCase())+'</span></div><div class="guest-event"><b>'+escLive(d.kind)+'</b><span>'+escLive(d.reason)+'</span><strong>Expected €'+((d.expected_impact_cents||0)/100).toFixed(0)+'</strong></div></section>':'');
}
async function runLiveOperator(){
 const epoch=ownerSessionEpoch;let executed=false;
 try{
  const decisionId=await ownerRpc("owner_operator_prepare",{});
  if(epoch!==ownerSessionEpoch)return;
  await loadLiveOperator();if(epoch!==ownerSessionEpoch)return;renderModule("operator");
  const ok=confirm("Approve this live Operator action? It will record and execute the decision in the business database. No external messages or payments will be sent.");
  if(!ok){toast("Live plan prepared","Decision saved but not executed.");return;}
  await ownerRpc("owner_operator_execute",{p_decision_id:decisionId});
  executed=true;if(epoch!==ownerSessionEpoch)return;
  await ownerRpc("owner_operator_measure",{p_decision_id:decisionId});
  await loadLiveOperator();await loadOwnerDashboard();renderModule("operator");
  toast("Operator action executed","Decision Log updated · no external messages sent");
 }catch(e){console.error(e);if(epoch===ownerSessionEpoch)toast(executed?"Execution recorded":"Action not confirmed","Check Decision Log before retrying. Measurement may be pending.");}
}
let executionTimer;
function startExecution() {
  if(state.plan==="executing")return;
  state.plan = "executing";
  let steps = [
    "Analyzing customers…",
    "Matching customers with capacity…",
    "Creating personalized campaigns…",
    "Checking owner permissions…",
    "Executing approved actions…",
  ];
  let i = 0;
  $("#moduleContent").innerHTML =
    '<section class="execution-screen"><span class="eyebrow">PLAN EXECUTION · DEMO</span><h2>Operator is executing the approved plan.</h2><p>Every step is constrained by your goals and permissions.</p><div id="executionSteps">' +
    steps
      .map(
        (s, n) =>
          '<div class="' +
          (n === 0 ? "running" : "") +
          '"><i>' +
          (n === 0 ? "◌" : "") +
          "</i><span>" +
          s +
          "</span><b></b></div>",
      )
      .join("") +
    '</div><div class="execution-foot"><span id="executionCount">1 of 5</span><small>Do not close this demo flow</small></div></section>';
  let timer = executionTimer = setInterval(() => {
    let rows = $$("#executionSteps>div");
    if(rows.length!==steps.length){clearInterval(timer);state.plan="prepared";saveDemoState();return;}
    rows[i].className = "done";
    rows[i].querySelector("i").textContent = "✓";
    rows[i].querySelector("b").textContent = "Complete";
    i++;
    if (i < steps.length) {
      rows[i].className = "running";
      rows[i].querySelector("i").textContent = "◌";
      $("#executionCount").textContent = i + 1 + " of 5";
    } else {
      clearInterval(timer);
      setTimeout(completePlan, 500);
    }
  }, 650);
}
function completePlan() {
  state.plan = "active";
  state.forecast = 25180;
  state.gap = -180;
  state.impact = 4820;
  state.appointments += 5;
  state.filled = 17;
  state.recoveredCustomers = 31;
  state.ownerHours = 19.4;
  saveDemoState();
  $("#moduleContent").innerHTML =
    '<section class="plan-activated"><div class="activation-check">✓</div><span>PLAN ACTIVATED</span><h2>Revenue goal is back on track.</h2><p>The Operator updated capacity, customer outreach and forecast across the system.</p><div class="activation-metrics"><div><small>FORECAST</small><b>€23,680 → €25,180</b></div><div><small>NEW BOOKINGS</small><b>+5</b></div><div><small>EXPECTED IMPACT</small><b>+€1,500</b></div></div><div class="plan-actions"><button class="primary" data-go="calendar">VIEW UPDATED CALENDAR</button><button class="secondary" data-go="impact">VIEW IMPACT</button><button class="secondary" data-go="decisions">DECISION LOG</button></div></section>';
  bind();
}
function act(a, e) {
  if (a === "start-pilot") { $("#salesEntry")?.classList.add("hidden");setView("hq");showOwnerGate("Enter your invited email to request a sign-in link.");return;}
  if (a === "unused-pilot-preview") return openDrawer('<span class="drawer-kicker">NELAVUDARI PRO · FREE TRIAL</span><h2>14 days free. No card required.</h2><p class="muted">Use the complete NELAVUDARI Pro experience before deciding.</p><div class="drawer-section"><div class="detail-grid"><div><small>FREE TRIAL</small><b>14 days</b></div><div><small>AFTER TRIAL</small><b>No active checkout · billing disabled</b></div><div><small>SETUP FEE</small><b>€0</b></div><div><small>BOOKING COMMISSION</small><b>€0</b></div></div></div><p class="muted">Cancel anytime. The demo does not charge money; live billing is enabled only after payment setup is connected.</p><button class="primary" data-action="close-drawer">CONTINUE</button>');
  if (a === "new-appointment") return act("manual-booking", e);
  if (a === "demo-directions") return toast("Demo location", "Directions are simulated · no real address is exposed");
  if (a === "reschedule") return toast("Reschedule prepared", "DEMO: choose a new time from Calendar");
  if (a === "cancel-booking") { closeDrawer(); return toast("Cancellation prepared", "DEMO: no real booking affected"); }
  if (a === "add-walkin") return toast("Walk-in added", "DEMO queue updated");
  if (a === "add-block") return toast("Calendar block created", "DEMO availability updated");
  if (a === "capacity") return renderModule("operator");
  if (a === "rebook-client") return renderModule("operator");
  if (a === "add-staff") return toast("Staff draft created", "DEMO staff profile prepared");
  if (a === "coach") return toast("Coaching plan prepared", "DEMO performance action created");
  if (a === "new-campaign") return renderModule("operator");
  if (a === "stock-order") { state.poPrepared=true; saveDemoState(); return toast("Stock order prepared", "DEMO purchase order awaiting approval"); }
  if (a === "match") return toast("Match complete", "DEMO waitlist candidates ranked");
  if (a === "content") return toast("Content prepared", "DEMO campaign copy generated");
  if (a === "pricing") return toast("Pricing simulation ready", "DEMO only · no live prices changed");
  if (a === "coverage-booking") return renderModule("calendar");
  if (a === "coverage-crm") return renderModule("customers");
  if (a === "coverage-payments") return renderModule("money");
  if (a === "coverage-operations") return renderModule("live");
  if (a === "coverage-growth") return renderModule("operator");
  if (a === "manual-booking" && !ownerDemoMode && ownerDashboardData)return ownerBookingModal("create");
  if (a === "manual-booking")
    return openDrawer(
      '<span class="drawer-kicker">MANUAL CONTROL · WORKING DEMO</span><h2>Create appointment</h2><p class="muted">The Operator can do this from a goal, but full manual control remains available.</p><div class="drawer-section"><div class="detail-grid"><div><small>CUSTOMER</small><b>Demo Customer A</b></div><div><small>SERVICE</small><b>Classic Cut · €42</b></div><div><small>STAFF</small><b>Demo Barber B</b></div><div><small>TIME</small><b>Today · 18:00</b></div></div></div><button class="primary" data-action="confirm-manual">CREATE BOOKING</button>',
    );
  if (a === "confirm-manual") {
    if(state.manualBooking)return toast("Already created","Duplicate demo booking prevented");
    Object.assign(state, {
      manualBooking: true,
      appointments: state.appointments + 1,
      forecast: state.forecast + 42,
    });
    syncRevenueMath();saveDemoState();
    closeDrawer();
    renderModule("calendar");
    return toast(
      "Booking created",
      "Calendar and revenue forecast updated · +€42",
    );
  }
  if (a === "core-recurring") {
    if(state.recurringCreated)return toast("Already created");
    Object.assign(state, {
      recurringCreated: true,
      appointments: state.appointments + 4,
      forecast: state.forecast + 168,
    });
    syncRevenueMath();saveDemoState();
    renderModule("core");
    return toast(
      "Recurring series created",
      "4 visits · Calendar and forecast updated · +€168",
    );
  }
  if (a === "core-group") {
    if(state.groupCreated)return toast("Already created");
    Object.assign(state, {
      groupCreated: true,
      appointments: state.appointments + 3,
      forecast: state.forecast + 156,
    });
    syncRevenueMath();saveDemoState();
    renderModule("core");
    return toast("Group booking reserved", "3 customers · 2 resources · +€156");
  }
  if (a === "core-form") {
    state.formSent = true; saveDemoState();
    renderModule("core");
    return toast(
      "Consultation completed",
      "Signed consent attached to customer timeline",
    );
  }
  if (a === "core-refund") {
    state.refundPending = true; saveDemoState();
    renderModule("core");
    return toast(
      "Decision required",
      "€42 refund is outside automatic permissions",
    );
  }
  if (a === "core-purchase") {
    state.poPrepared = true; saveDemoState();
    renderModule("core");
    return toast(
      "Purchase order prepared",
      "18 units · €126 · owner approval required",
    );
  }
  if (a === "core-split")
    return openDrawer(
      '<span class="drawer-kicker">SPLIT PAYMENT · SIMULATED FEATURE</span><h2>€70 checkout</h2><div class="drawer-section"><div class="attribution-mini"><span>Card</span><b>€40</b></div><div class="attribution-mini"><span>Cash</span><b>€30</b></div></div><button class="primary" data-action="close-drawer">RECORD PAYMENT</button>',
    );
  if (a === "core-package") {
    if (state.packageCredits > 0) state.packageCredits--;
    renderModule("core");
    return toast(
      "Package redeemed",
      state.packageCredits + " credits remaining",
    );
  }
  if (a === "core-loyalty") {
    state.loyaltyPoints += 50;
    renderModule("core");
    saveDemoState();return toast("Loyalty updated", "Visit completed · +50 points");
  }
  if (a === "core-report-plan") return renderModule("operator");
  if (a === "core-guest") return setView("booking");
  if (a === "core-locations") return renderModule("locations");
  if (a === "core-profile") return renderModule("customers");
  if (a.startsWith("coverage-"))
    return openDrawer(
      '<span class="drawer-kicker">COMPETITIVE COVERAGE · INTERNAL</span><h2>' +
        e.closest(".coverage-row").querySelector("b").textContent +
        '</h2><p class="muted">Evidence is mapped feature-by-feature in the audit workbook. Coverage includes working and simulated demo states; planned production items are not counted as implemented.</p><div class="drawer-section"><h3>Operator enhancement</h3><p>' +
        e.closest(".coverage-row").children[3].textContent +
        '</p></div><div class="detail-grid"><div><small>CRITICAL GAP</small><b>None in target architecture</b></div><div><small>PRODUCTION CLAIM</small><b>Not asserted</b></div></div>',
    );
  if (a.startsWith("core-")) {
    const card = e.closest(".core-card");
    return openDrawer(
      '<span class="drawer-kicker">MANUAL CONTROL · ' +
        (card?.querySelector("em")?.textContent || "DEMO") +
        "</span><h2>" +
        (card?.querySelector("h3")?.textContent || "Capability") +
        '</h2><p class="muted">This control is discoverable in the complete platform layer. The Operator uses the same permissioned action when it can safely reduce owner workload.</p><button class="primary" data-action="close-drawer">DONE</button>',
    );
  }
  if (a === "approve-plan") return (!ownerDemoMode && ownerAccessToken) ? runLiveOperator() : startExecution();
  if (a === "view-results") return renderModule("impact");
  if (a === "reset-demo") {
    Object.assign(state, {
      plan: "prepared",
      forecast: 23680,
      gap: 1320,
      impact: 3320,
      appointments: 312,
      filled: 12,
      recoveredCustomers: 19,
      ownerHours: 13.8,
      liveSlotFilled: false,
      recurringCreated: false,
      groupCreated: false,
      formSent: false,
      manualBooking: false,
      refundPending: false,
      poPrepared: false,
      loyaltyPoints: 420,
      packageCredits: 3,
      giftBalance: 65,
      guestBooking: null,
      guestDeposit: 0,
      guestPaymentStatus: "none",
      guestWaitlist: false,
      guestReview: false,
      guestMembership: false,
      guestGift: false,
      futureBooking: null,
      guestEvents: [],
      guestLang: "EN",
      bookStep: 1,
      service: "",
      price: 0,
      barber: "",
      time: "",
      addon: 0,
      tip: 0,
    });
    clearDemoState(); saveDemoState();
    const gn=$("#guestName"),gp=$("#guestPhone"); if(gn)gn.value="Demo Guest";if(gp)gp.value="Demo phone";
    $$(".book-step").forEach((x,i)=>x.classList.toggle("hidden",i!==0));$$("[data-service],[data-barber],[data-time]").forEach(x=>x.classList.remove("selected"));
    const success=$("#bookingSuccess");if(success)success.classList.add("hidden");const actions=$("#bookActions");if(actions)actions.classList.remove("hidden");
    bookingDate=viennaISODate();applyGuestLanguage("EN");bookRefresh();
    return renderModule("home");
  }
  if (a === "reasoning")
    return openDrawer(
      '<span class="drawer-kicker">OPERATOR REASONING · DEMO DATA</span><h2>Why this plan?</h2><div class="drawer-section"><h3>1 · Close the gap without broad discounting</h3><p>Business Memory shows personalized rebooking performs 2.3× better than discounts and preserves margin.</p></div><div class="drawer-section"><h3>2 · Use existing capacity first</h3><p>Tuesday–Thursday utilization is 61%, so hiring or extra acquisition spend is not the first move.</p></div><div class="drawer-section"><h3>3 · Stay within owner rules</h3><p>€47 marketing cost is below the €100 weekly automatic threshold. No price, refund or staff schedule change is included.</p></div><div class="detail-grid"><div><small>CONFIDENCE</small><b>78%</b></div><div><small>RISK</small><b>Low</b></div></div>',
    );
  if (a === "modify-plan")
    return openDrawer(
      '<span class="drawer-kicker">MODIFY PLAN</span><h2>Change constraints, not tasks.</h2><p class="muted">The Operator will rebuild the plan from your desired outcome.</p><div class="drawer-section"><label>Maximum marketing spend<input value="€47" style="width:100%;padding:12px;margin-top:8px;border:1px solid #ddd"></label></div><div class="drawer-section"><label>Minimum margin<input value="22%" style="width:100%;padding:12px;margin-top:8px;border:1px solid #ddd"></label></div><div class="drawer-actions"><button class="confirm" data-action="save-modified">REBUILD PLAN</button><button data-action="close-drawer">Cancel</button></div>',
    );
  if (a === "save-modified") {
    closeDrawer();
    return toast("Plan rebuilt", "Goals and constraints preserved");
  }
  if (a === "reject-plan") {
    state.plan = "rejected"; saveDemoState();
    return toast(
      "Plan rejected",
      "No actions were executed. Reason saved for learning.",
    );
  }
  if (a === "fill-live-slot") {
    if(state.liveSlotFilled) return toast("Slot already recovered","Duplicate AI attribution prevented");
    state.liveSlotFilled=true; state.appointments++; state.forecast+=45; syncRevenueMath(); state.impact+=45; state.filled++;
    saveDemoState(); renderModule("live");
    return toast("Cancellation recovered","€45 forecast + AI-attributed impact recorded");
  }
  if (a === "impact-detail")
    return openDrawer(
      '<span class="drawer-kicker">ATTRIBUTION TRAIL · DEMO DATA</span><h2>Cycle-aware reactivation</h2><p class="muted">Every outcome links to the approved action and resulting booking.</p><div class="drawer-section"><div class="attribution-mini"><span>Demo Customer B · WhatsApp rebook</span><b>€42</b></div><div class="attribution-mini"><span>Demo Customer C · SMS reactivation</span><b>€52</b></div><div class="attribution-mini"><span>Demo Customer D · membership return</span><b>€64</b></div></div><div class="detail-grid"><div><small>COST</small><b>€18</b></div><div><small>ATTRIBUTED</small><b>€540</b></div></div>',
    );
  if (a === "diagnose-location")
    return openDrawer(
      '<span class="drawer-kicker">VIENNA WEST DIAGNOSIS</span><h2>Retention, not demand, is the constraint.</h2><p>Rebooking is 14 points below network average. Demo Barber B has €2,100 monthly spare capacity.</p><div class="drawer-section"><h3>Prepared plan</h3><p>Cycle-aware rebooking · staff coaching · Thursday capacity campaign. No price change.</p></div><button class="primary" data-action="save-modified">PREPARE FOR APPROVAL</button>',
    );
  if (a === "goal-improve" || a === "reactivate" || a === "staff-plan")
    return renderModule("operator");
  if (a === "close-drawer") return closeDrawer();
  if (a === "appointment") return appointment();
  if (a === "open-checkout") {
    closeDrawer();
    return renderModule("money");
  }
  if (a === "fill-gap") {
    if(state.liveSlotFilled) return toast("Slot already filled","No duplicate booking created");
    state.liveSlotFilled=true; state.appointments++; state.forecast+=42; syncRevenueMath(); state.impact+=42; state.filled++;
    saveDemoState(); renderModule(state.module==="today"?"today":"live");
    return toast("Empty slot filled","Demo Waitlist Guest accepted · +€42 forecast and attributed impact");
  }
  if (a === "run-brief") return renderModule("operator");
  if (a === "campaign") return renderModule("operator");
  if (a === "send-campaign") {
    closeDrawer();
    return toast("Campaign started", "14 personalized messages · approved");
  }
  if (a === "risk")
    return openDrawer(
      '<span class="drawer-kicker">NO-SHOW RISK ENGINE</span><h2>2 bookings need review</h2><p class="muted">Explainable risk; no automatic punishment.</p><div class="drawer-section"><h3>Demo Risk Guest · 14:30 · 68% risk</h3><p>2 late cancellations · new phone number · peak 60-minute service.</p><button class="primary small" data-action="preauth">Request €52 pre-auth</button></div>',
    );
  if (a === "preauth") {
    closeDrawer();
    return toast("Pre-auth sent", "Demo Risk Guest has 30 minutes to confirm");
  }
  if (a === "add-product") {
    state.addon = 18;
    $(".addon-line").classList.remove("hidden");
    e.disabled = true;
    e.textContent = "Added";
    return checkout();
  }
  if (a === "pay") {
    if(state.ownerPaymentRecorded) return toast("Payment already recorded","Duplicate demo charge prevented");
    state.ownerPaymentRecorded=true; const amount=52+state.addon; state.current+=amount; saveDemoState();
    return toast("SIMULATED payment recorded", money(amount)+" · no real charge · Money state updated");
  }
  if (a === "message-client")
    return toast("Message prepared", "WhatsApp · owner approval not required");
  if (a === "invite-waitlist") {
    if(state.waitlistInvited) return toast("Invite already active","Demo slot remains reserved");
    state.waitlistInvited=true; saveDemoState();
    return toast("Demo waitlist invite sent","Slot reserved for Demo Waitlist Guest for 15 minutes");
  }
  if (a === "reorder") { state.poPrepared=true; saveDemoState(); return toast("Purchase order prepared", "Approval required above €50"); }
  if (a === "reviews")
    return toast("Review flow active", "14 requests scheduled");
  if (a === "save-settings") { saveDemoState(); return toast("Settings saved", "Demo preferences saved on this device — no live integrations changed"); }
  if (a === "master-apply")
    return toast(
      "SIMULATED network playbook",
      "Demo approval scenario prepared · no real businesses affected",
    );
  if (a) return toast("Demo feature", "This control is intentionally simulated in the current product demo.");
}
function checkout() {
  const subtotalCents=(52+state.addon)*100;
  const totalCents=Math.round(subtotalCents*(100+state.tip)/100);
  if ($("#checkoutTotal")) $("#checkoutTotal").textContent = money(subtotalCents/100);
  if ($("#payAmount")) $("#payAmount").textContent = money(totalCents/100);
}
const SUPABASE_URL="https://lpnewhfsbpwyjgdpoxqj.supabase.co";
const SUPABASE_KEY="sb_publishable_3FRbG5Y2r1K_iLK27KErIQ_1CMH1a0Q";
const BOOKING_BUSINESS=new URLSearchParams(location.search).get("salon")||"demo-studio";
const SERVICE_SLUGS={"Classic Cut":"classic-cut","Skin Fade":"skin-fade","Cut + Beard":"cut-beard","Beard Ritual":"beard-ritual"};
const STAFF_SLUGS={"Demo Barber A":"demo-barber-a","Demo Barber B":"demo-barber-b","Demo Barber C":"demo-barber-c"};
function formatDateTimeLocalInZone(value,timeZone){const p=new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(value));const x={};p.forEach(v=>x[v.type]=v.value);return x.year+"-"+x.month+"-"+x.day+"T"+x.hour+":"+x.minute;}
function splitLocalDateTime(value){const [d,t]=String(value||"").split("T");return {date:d,time:t&&t.length===5?t+":00":t};}
let bookingTimeZone="Europe/Vienna",bookingCurrency="EUR",bookingBusinessType="barber",bookingIsDemo=BOOKING_BUSINESS==="demo-studio";
function viennaISODate(offsetDays=0){const parts=new Intl.DateTimeFormat("en-US",{timeZone:bookingTimeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v={};parts.forEach(p=>v[p.type]=p.value);const d=new Date(Date.UTC(+v.year,+v.month-1,+v.day+offsetDays));return d.toISOString().slice(0,10)}
let bookingDate=viennaISODate();

async function supabaseRpc(fn,params){
  const res=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+fn,{method:"POST",headers:{"apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify(params)});
  const body=await res.text(); if(!res.ok) throw new Error(body||("HTTP "+res.status)); return body?JSON.parse(body):null;
}
function selectedStaffSlug(){return STAFF_SLUGS[state.barber]||null}
function selectedServiceSlug(){return SERVICE_SLUGS[state.service]||null}
let siteBooking=false,selectedSiteSlot=null,availabilitySequence=0, slotStaffMap={}, selectedBookingStaffSlug=null,bookingCatalogReady=false,bookingCancellationPolicy="";
function slotSummary(){
 const slot=selectedSiteSlot;
 const alternate=slot?.siteLocal&&slot.siteZone&&slot.siteZone!==bookingTimeZone;
 return bookingDate+' · '+state.time+(alternate?' '+bookingTimeZone+' · '+slot.siteLocal+' '+slot.siteZone:'')+(slot?.label?' · '+slot.label:'');
}
let calendarWindow=false;
const availabilityCache=new Map();
function attachSiteDay(){
 const strip=$('#bookStep3 .date-strip');
 if(!strip||$('#siteDate'))return;
 const de=state.guestLang!=='EN';
 const control=document.createElement('div');
 control.innerHTML='<label for="siteDate">'+(de?'Datum je Standort (Ortszeit)':'Date in each location’s local time')+'</label> <input type="date" id="siteDate" min="2000-01-01" max="2100-12-31"> <button type="button" class="secondary">'+(de?'Geschäftskalender':'Business calendar')+'</button>';
 strip.before(control);
 const input=control.querySelector('input');
 const refresh=()=>{
  strip.hidden=!!input.value;
  strip.style.display=input.value?'none':'';
  bookingDate=strip.querySelector('button.active')?.dataset.date||viennaISODate();
  void refreshLiveAvailability();
 };
 input.onchange=refresh;
 control.querySelector('button').onclick=()=>{input.value='';refresh();strip.querySelector('button.active')?.focus();};
}
async function windowSlots(staff,service,start,local){
 const p={p_business_slug:BOOKING_BUSINESS,p_staff_slug:staff,p_service_slug:service,p_date:start,p_local:local};
 const key=JSON.stringify(p),cached=availabilityCache.get(key);
 if(cached&&cached.until>Date.now())return cached.slots;
 const slots=await supabaseRpc('calendar_window',p);
 if(!Array.isArray(slots)||slots.some(x=>!x.businessDay||!x.time||(local&&x.siteLocal?.slice(0,10)!==start)))throw Error('CALENDAR_RESPONSE');
 if(availabilityCache.size>=32)availabilityCache.delete(availabilityCache.keys().next().value);
 if(slots.length)availabilityCache.set(key,{slots,until:Date.now()+5000});
 return slots;
}
async function refreshLiveAvailability(){
  if(!bookingCatalogReady||!state.service||!state.barber)return;
  const sequence=++availabilitySequence, serviceSlug=selectedServiceSlug(), barber=state.barber;
  const buttons=$$(".date-strip button"),grid=$("#booking .slot-grid");if(!grid)return;
  grid.setAttribute("role","status");grid.innerHTML='<span class="muted">Loading available times…</span>';
  state.time="";selectedBookingStaffSlug=null;selectedSiteSlot=null;$("#sumTime").textContent="—";bookRefresh();
  try{
    const staffSlugs=barber==="First available"?Object.values(STAFF_SLUGS):[selectedStaffSlug()];
    // Limit requests per refresh and preserve staff priority regardless of response order.
    const localDate=calendarWindow&&$('#siteDate')?.value;
    const days=localDate?[{date:localDate,staffSlots:[]}]:Array.from(buttons,b=>({date:b.dataset.date,staffSlots:[]}));
    const jobs=(calendarWindow?days.slice(0,1):days).flatMap(day=>staffSlugs.map((staff,index)=>({day,staff,index})));
    let next=0,failed=false;
    async function worker(){
     while(sequence===availabilitySequence&&!failed&&next<jobs.length){
      const {day,staff,index}=jobs[next++];
      const p={p_business_slug:BOOKING_BUSINESS,p_staff_slug:staff,p_service_slug:serviceSlug,p_date:day.date};
      try{
       if(calendarWindow){
        const all=await windowSlots(staff,serviceSlug,days[0].date,!!localDate);
        for(const target of days)target.staffSlots[index]={staff,slots:localDate?all:all.filter(x=>x.businessDay===target.date)};
        continue;
       }
       const slots=!siteBooking?(await supabaseRpc('get_public_availability',p)||[]).map(time=>({time})):await supabaseRpc('site_availability',p);
       day.staffSlots[index]={staff,slots};
      }catch(error){failed=true;throw error;}
     }
    }
    await Promise.all(Array.from({length:Math.min(4,jobs.length)},worker));
    if(sequence!==availabilitySequence)return;
    const results=days.map(({date,staffSlots})=>{
      const map={},options=new Map();
      staffSlots.forEach(x=>x.slots.forEach(o=>{
       const key=(o.businessDay||date)+'|'+o.time+'|'+(o.site||'');
       if(!options.has(key))options.set(key,{...o,staff:x.staff});
       if(!map[o.time])map[o.time]=x.staff;
      }));
      return {date,map,times:[...options.values()].sort((a,b)=>localDate?a.siteLocal.localeCompare(b.siteLocal):a.time.localeCompare(b.time))};
    });
    if(!localDate)results.forEach((r,i)=>{buttons[i].classList.toggle("has-slots",!!r.times.length);buttons[i].classList.toggle("active",r.date===bookingDate)});
    const chosen=localDate?results[0]:results.find(r=>r.date===bookingDate);slotStaffMap=chosen?.map||{};
    if(!chosen?.times.length){grid.innerHTML='<span class="muted">No available times on this day. Choose another date.</span>';return;}
    grid.innerHTML=chosen.times.map((o,i)=>'<button data-time="'+escLive(o.time)+'" data-option="'+i+'">'+(localDate?escLive(o.siteLocal+' '+o.siteZone):escLive(o.time)+(o.siteLocal&&o.siteZone!==bookingTimeZone?' · '+escLive(o.siteLocal+' '+o.siteZone):''))+(o.label?' · '+escLive(o.label):'')+(Number.isInteger(o.cents)?' · '+escLive(money(o.cents/100)):'')+'</button>').join("");
    $$("[data-time]",grid).forEach(b=>b.onclick=()=>{
      if(sequence!==availabilitySequence||!b.isConnected||chosen.date!==(localDate||bookingDate))return;
      state.time=b.dataset.time;selectedSiteSlot=chosen.times[Number(b.dataset.option)];
      if(localDate)bookingDate=selectedSiteSlot.businessDay;
      if(Number.isInteger(selectedSiteSlot?.cents)){state.price=selectedSiteSlot.cents/100;$('#sumPrice').textContent=money(state.price);}
      if(barber==="First available"){selectedBookingStaffSlug=selectedSiteSlot?.staff||slotStaffMap[state.time]||null;const name=Object.keys(STAFF_SLUGS).find(k=>STAFF_SLUGS[k]===selectedBookingStaffSlug);$("#sumBarber").textContent=name?("First available · "+name):"First available";}else selectedBookingStaffSlug=selectedStaffSlug();
      $("#sumTime").textContent=slotSummary();
      state.bookStep=4;bookRefresh();bookingChoiceConfirm(state.time+" selected");
    });
  }catch(e){if(sequence!==availabilitySequence)return;grid.innerHTML='<span class="muted">Availability could not be loaded. Please try again.</span>';}
}
async function createLiveBooking(guestName,guestPhone,guestEmail){
  if(!bookingCatalogReady||!selectedServiceSlug()||!selectedBookingStaffSlug)throw new Error("SELECTION_EXPIRED");
  availabilityCache.clear();
  const quoted=siteBooking&&Number.isInteger(selectedSiteSlot?.cents);
  return await supabaseRpc(!siteBooking?"create_public_booking_local_v2":quoted?"book_quoted":"book_at_site",{...(quoted?{p_cents:selectedSiteSlot.cents}:{}),...(!siteBooking?{}:{p_site:selectedSiteSlot?.site||null}),p_business_slug:BOOKING_BUSINESS,p_staff_slug:(selectedBookingStaffSlug||selectedStaffSlug()),p_service_slug:selectedServiceSlug(),p_date:bookingDate,p_time:state.time+":00",p_display_name:guestName,p_email:guestEmail||null,p_phone:guestPhone});
}

let ownerAccessToken=null, ownerDashboardData=null, ownerMetrics=null, ownerCrm=[], ownerRebooking=[], ownerOnboarding=null, ownerSubscription=null, ownerBusinessSettings=null, ownerSetup=null, ownerDemoMode=false;
function ownerAuthHeaders(){return {"apikey":SUPABASE_KEY,"Authorization":"Bearer "+ownerAccessToken,"Content-Type":"application/json"}}
let ownerSessionEpoch=0,ownerAuthCallbackError='';
function clearOwnerSession(){
 ownerSessionEpoch++;operatorRead++;liveOperatorSnapshot=null;ownerAccessToken=null;ownerPending.clear();ownerRefreshPending=null;
 ['kavelyq-owner-token','operator-owner-token','kavelyq-owner-refresh','kavelyq-owner-demo'].forEach(k=>sessionStorage.removeItem(k));
 ownerDashboardData=null;ownerMetrics=null;ownerCrm=[];ownerRebooking=[];ownerOnboarding=null;ownerSubscription=null;ownerBusinessSettings=null;ownerSetup=null;ownerIndustryProfile=null;ownerDemoMode=false;
 liveCalendarSequence++;liveCalendarCache={key:null,rows:[],error:null};livePerformanceCache={key:null,data:null,error:false};
 document.querySelectorAll('#staffSchedule,.live-booking-modal').forEach(n=>n.remove());closeDrawer();$('#drawerContent')?.replaceChildren();const content=$('#moduleContent');if(content)content.replaceChildren();
}
function expireOwnerSession(message){clearOwnerSession();showOwnerGate(message);}
function parseAuthHash(){
 const url=new URL(location.href),hash=new URLSearchParams(url.hash.replace(/^#/,""));
 const token=hash.get("access_token"),refresh=hash.get("refresh_token");
 const queryAuth=['code','token_hash','error','error_code','error_description'].some(k=>url.searchParams.has(k));
 const callback=token||refresh||hash.has('error')||hash.has('error_code')||queryAuth;
 if(callback){
  const onboarding=url.searchParams.get('new_business')==='1';url.hash='';url.search='';url.searchParams.set(onboarding?'new_business':'view',onboarding?'1':'hq');
  history.replaceState(null,"",url.pathname+url.search);
  ['kavelyq-owner-token','operator-owner-token','kavelyq-owner-refresh','kavelyq-owner-demo'].forEach(k=>sessionStorage.removeItem(k));ownerAccessToken=null;ownerSessionEpoch++;
  if(!token||!refresh||queryAuth||hash.has("error")||hash.has("error_code")){
   ownerAuthCallbackError=queryAuth&&!hash.has('error')?'This sign-in callback cannot be completed in this browser. Open Owner sign-in in Safari and request a fresh secure link.':'This sign-in link is invalid or expired. Request a new secure link.';return false;
  }
  ownerAuthCallbackError='';ownerAccessToken=token;sessionStorage.setItem("kavelyq-owner-token",token);sessionStorage.setItem("kavelyq-owner-refresh",refresh);return true;
 }
 ownerAccessToken=sessionStorage.getItem("kavelyq-owner-token")||sessionStorage.getItem("operator-owner-token")||null;return !!ownerAccessToken;
}
async function resumeOwnerSignIn(){
 const epoch=ownerSessionEpoch;showOwnerGate('Verifying your sign-in…');
 try{
  let response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:ownerAuthHeaders()});
  if(epoch!==ownerSessionEpoch)return;
  if([401,403].includes(response.status)&&await refreshOwnerSession())response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:ownerAuthHeaders()});
  if(epoch!==ownerSessionEpoch)return;
  if(!response.ok)throw new Error([401,403].includes(response.status)?'AUTH_REQUIRED':'AUTH_UNAVAILABLE');
  const user=JSON.parse(await response.text());if(!/^[0-9a-f-]{36}$/i.test(user.id||''))throw new Error('AUTH_REQUIRED');
  const membership=await fetch(SUPABASE_URL+'/rest/v1/business_members?select=role&user_id=eq.'+encodeURIComponent(user.id),{headers:ownerAuthHeaders()});
  if(epoch!==ownerSessionEpoch)return;if(!membership.ok)throw new Error('AUTH_UNAVAILABLE');
  const roles=JSON.parse(await membership.text());if(!Array.isArray(roles))throw new Error('AUTH_UNAVAILABLE');
  if(epoch!==ownerSessionEpoch)return;
  if(roles.some(x=>['owner','manager'].includes(x.role))){history.replaceState(null,'',location.pathname+'?view=hq');return showOwnerApp(false);}
  if(roles.some(x=>x.role==='staff')&&document.documentElement.hasAttribute('data-invite-only')){
   const shifts=await ownerRpc('staff_schedule',{});
   if(epoch!==ownerSessionEpoch)return;
   showOwnerGate('Assigned site schedule');
   const roster=document.createElement('section');roster.id='staffSchedule';
   roster.innerHTML='<h2>Upcoming shifts</h2>'+(shifts.map(h=>'<p>'+escLive(h.site)+' · '+escLive(h.staff)+' · '+escLive(new Date(h.start).toLocaleString('en-GB',{timeZone:h.zone}))+' – '+escLive(new Date(h.end).toLocaleString('en-GB',{timeZone:h.zone}))+' · '+escLive(h.zone)+'</p>').join('')||'<p>No assigned shifts.</p>');
   $('#ownerAuthStatus').after(roster);void delegatedCapacity(roster,epoch).catch(()=>{});
   try{
    const rows=await ownerRpc('staff_capacity',{});
    if(epoch===ownerSessionEpoch&&roster.isConnected)roster.insertAdjacentHTML('beforeend','<h2>Reserved slots · next 14 days</h2>'+rows.map(h=>'<p>'+escLive(h.site)+' · '+escLive(h.staff)+' · '+escLive(new Date(h.begins).toLocaleString('en-GB',{timeZone:h.zone}))+' – '+escLive(new Date(h.finishes).toLocaleString('en-GB',{timeZone:h.zone}))+' · '+escLive(h.zone)+'</p>').join(''));
   }catch{/* An older installation can still display shifts. */}
   return;
  }
  if(roles.length){expireOwnerSession('This account does not have Owner access. Contact your business owner.');return;}
  showOwnerGate('Sign-in verified. Create your business to continue.');openBusinessSetup();
 }catch(e){if(epoch===ownerSessionEpoch)expireOwnerSession(e.message==='AUTH_REQUIRED'?'Session expired. Request a new secure link.':'Sign-in could not be verified. Check your connection and request a fresh link.');}
}

function ownerSignOut(){
 const token=ownerAccessToken,headers=ownerAuthHeaders();clearOwnerSession();const epoch=ownerSessionEpoch;showOwnerGate("Signed out on this device.");
 if(token)fetch(SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers}).then(r=>{if(!r.ok)throw new Error("Sign-out unavailable");}).catch(()=>{if(epoch===ownerSessionEpoch)showOwnerGate("Signed out on this device. Server sign-out could not be confirmed.");});
}
const ownerPending=new Map();
async function ownerRpc(fn,params={}){
 const key=ownerSessionEpoch+fn+JSON.stringify(params);if(ownerPending.has(key))return ownerPending.get(key);
 const pending=performOwnerRpc(fn,params);ownerPending.set(key,pending);try{return await pending}finally{ownerPending.delete(key)}
}
async function performOwnerRpc(fn,params={},retried=false){
 const epoch=ownerSessionEpoch;
 const res=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+fn,{method:"POST",headers:ownerAuthHeaders(),body:JSON.stringify(params)});
 if(epoch!==ownerSessionEpoch)throw new Error("SESSION_CHANGED");
 if(res.status===401){if(!retried&&await refreshOwnerSession()){if(epoch!==ownerSessionEpoch)throw new Error("SESSION_CHANGED");return performOwnerRpc(fn,params,true);}if(epoch===ownerSessionEpoch)expireOwnerSession("Session expired. Request a new secure link.");throw new Error("AUTH_REQUIRED");}
 const t=await res.text();if(epoch!==ownerSessionEpoch)throw new Error("SESSION_CHANGED");if(!res.ok)throw new Error(t||("HTTP "+res.status));return t?JSON.parse(t):null;
}
async function loadOwnerDashboard(){
 if(!ownerAccessToken)return null;
 const epoch=ownerSessionEpoch,data=await ownerRpc("owner_dashboard",{});if(epoch!==ownerSessionEpoch)throw new Error("SESSION_CHANGED");ownerDashboardData=data;return data;
}
function showOwnerApp(demo=false){
 const epoch=ownerSessionEpoch;
 ownerDemoMode=demo;$(".live-pill").innerHTML=demo?"<i></i> Demo workspace":"<i></i> Live owner workspace";$(".owner b").textContent=demo?"Demo Owner":"Business account";$$("#sideNav [data-module] i:not(.ai-dot)").forEach(n=>n.style.display=demo?"":"none"); if(demo)sessionStorage.setItem("kavelyq-owner-demo","1");else sessionStorage.removeItem("kavelyq-owner-demo"); $("#ownerAuthGate")?.classList.add("hidden"); $("#ownerAppShell")?.classList.remove("hidden");
 if(demo){renderModule(state.module||window.__pendingModule||"home");return;}
 showOwnerGate("Loading your verified business…");
 return Promise.all([loadOwnerDashboard(),ownerRpc("owner_industry_profile",{}).catch(()=>null),ownerRpc("owner_business_metrics",{}).catch(()=>null),ownerRpc("owner_customer_crm",{}).catch(()=>[]),ownerRpc("owner_rebooking_opportunities",{}).catch(()=>[]),ownerRpc("owner_onboarding_snapshot",{}).catch(()=>null),ownerRpc("owner_subscription_snapshot",{}).catch(()=>null),ownerRpc("owner_business_settings",{}).catch(()=>null),ownerRpc("owner_setup_snapshot",{}).catch(()=>null)]).then(([data,industry,metrics,crm,rebooking,onboarding,subscription,businessSettings,setup])=>{ if(epoch!==ownerSessionEpoch)return;ownerIndustryProfile=industry; ownerMetrics=metrics; ownerCrm=crm||[]; ownerRebooking=rebooking||[]; ownerOnboarding=onboarding; ownerSubscription=subscription; ownerBusinessSettings=businessSettings; ownerSetup=setup;
   if(!data){expireOwnerSession("This account is not connected to a business yet.");return;}
   $("#ownerAuthGate")?.classList.add("hidden");$("#ownerAppShell")?.classList.remove("hidden");
   const brand=$(".brand small");if(brand)brand.textContent=(data.business?.name||"BUSINESS")+" · LIVE";
   const owner=$(".owner small");if(owner)owner.textContent=(data.business?.role||"owner").toUpperCase()+" · LIVE BACKEND";
   renderModule(state.module||window.__pendingModule||"home");
 }).catch(()=>{if(epoch===ownerSessionEpoch)expireOwnerSession("Sign-in expired. Request a new secure link.");});
}
function showOwnerGate(message=""){
 $("#staffSchedule")?.remove();
 $("#ownerAppShell")?.classList.add("hidden");$("#ownerAuthGate")?.classList.remove("hidden");const s=$("#ownerAuthStatus");if(s)s.textContent=message;$("#ownerAuthCancel")?.classList.toggle("hidden",!ownerAccessToken);
}
async function startOwnerTrial(){
 if(document.documentElement.hasAttribute('data-invite-only'))return sendOwnerMagicLink();
 const email=$("#ownerEmail")?.value?.trim();
 if(!email||!/^\S+@\S+\.\S+$/.test(email))return showOwnerGate("Enter a valid email first, then start the free trial.");
 const btn=$("#ownerTrialBtn");if(btn)btn.disabled=true;
 try{
  const redirect=location.origin+location.pathname+"?new_business=1";
  const res=await fetch(SUPABASE_URL+"/auth/v1/otp?redirect_to="+encodeURIComponent(redirect),{method:"POST",headers:{"apikey":SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify({email,create_user:true})});
  if(!res.ok)throw new Error(await res.text());
  showOwnerGate("Trial link sent. Open the email link in Safari to create your business.");
 }catch(e){showOwnerGate("Could not start the trial. Please try again.");}
 finally{if(btn)btn.disabled=false;}
}
function openBusinessSetup(){
 const wrap=document.createElement("div");wrap.className="live-booking-modal";
 wrap.innerHTML='<div class="live-booking-card" role="dialog" aria-modal="true" aria-label="Create your business"><button type="button" class="modal-close" aria-label="Close business setup">×</button><small>NELAVUDARI · NEW BUSINESS</small><h2>Create your business</h2><p>Pilot period set by administrator · no card required</p><label>Business type<select id="setupIndustry"><option value="barber">Barber &amp; Hair</option><option value="beauty">Beauty &amp; Makeup</option><option value="nails">Nails &amp; Lashes</option><option value="wellness">Massage &amp; Spa</option><option value="other">Other Services</option></select></label><label>Business name<input id="setupBusiness" placeholder="Studio name"></label><label>Booking link<input id="setupSlug" placeholder="studio-name"></label><label>Your / first staff name<input id="setupStaff" placeholder="Your name"></label><label>First service<input id="setupService" placeholder="Haircut"></label><label>Duration (minutes)<input id="setupDuration" type="number" min="5" value="45"></label><label>Currency<select id="setupCurrency"><option value="GBP">GBP</option><option value="EUR">EUR</option><option value="USD">USD</option><option value="CAD">CAD</option><option value="AUD">AUD</option><option value="NZD">NZD</option><option value="CHF">CHF</option></select></label><label>Business timezone<input id="setupTimezone" value="Europe/London"></label><label>Price in selected currency<input id="setupPrice" type="number" min="0" step="0.01" value="45.00"></label><button class="primary" id="setupCreate">Create business & start trial</button><span id="setupStatus"></span></div>';
 const previousFocus=document.activeElement;document.body.appendChild(wrap);
 const close=()=>{wrap.remove();if(previousFocus?.isConnected)previousFocus.focus();};wrap.querySelector(".modal-close").onclick=close;
 wrap.onkeydown=e=>{if(e.key==="Escape"){e.preventDefault();close();}if(e.key==="Tab"){const a=[...wrap.querySelectorAll("button,input,select")].filter(x=>!x.disabled),first=a[0],last=a[a.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};wrap.querySelector("#setupIndustry").focus();
 wrap.querySelector("#setupIndustry").onchange=()=>{
  const kind=window.KavelyqProduct?.industryConfig(wrap.querySelector("#setupIndustry").value);
  if(!kind)return;
  wrap.querySelector("#setupService").placeholder=kind.examples[0];
  wrap.querySelector("#setupStaff").placeholder=kind.professional+" name";
 };
 wrap.querySelector("#setupIndustry").dispatchEvent(new Event("change"));
 wrap.querySelector("#setupCreate").onclick=async()=>{
  const st=wrap.querySelector("#setupStatus"),button=wrap.querySelector("#setupCreate");if(button.disabled)return;
  const name=wrap.querySelector("#setupBusiness").value.trim(),slug=wrap.querySelector("#setupSlug").value.trim(),staff=wrap.querySelector("#setupStaff").value.trim(),service=wrap.querySelector("#setupService").value.trim(),duration=Number(wrap.querySelector("#setupDuration").value),price=eurosToCents(wrap.querySelector("#setupPrice").value);
  if([name,staff,service].some(x=>x.length<2||x.length>120)||!/^[-a-z0-9]{3,80}$/.test(slug)||!Number.isInteger(duration)||duration<5||duration>480||price===null){st.textContent="Check names, booking link, duration (5–480 minutes) and price.";return;}
  try{new Intl.DateTimeFormat("en",{timeZone:wrap.querySelector("#setupTimezone").value}).format();}catch{st.textContent="Enter a valid business timezone, such as Europe/London.";return;}
  button.disabled=true;st.textContent="Creating your NELAVUDARI workspace…";
  try{
   const out=await ownerRpc("create_owner_business_industry_v2",{p_business_type:wrap.querySelector("#setupIndustry").value,p_timezone:wrap.querySelector("#setupTimezone").value,p_currency:wrap.querySelector("#setupCurrency").value,p_name:wrap.querySelector("#setupBusiness").value,p_public_slug:wrap.querySelector("#setupSlug").value,p_staff_name:wrap.querySelector("#setupStaff").value,p_service_name:wrap.querySelector("#setupService").value,p_duration_minutes:Number(wrap.querySelector("#setupDuration").value),p_price_cents:eurosToCents(wrap.querySelector("#setupPrice").value)});
   if(!out?.business_id||!out.public_slug)throw new Error("INVALID_SETUP_RESPONSE");close();history.replaceState(null,"",location.pathname+"?view=hq");$("#salesEntry")?.classList.add("hidden");setView("hq");await showOwnerApp(false);toast("NELAVUDARI workspace created","Access until "+new Date(out.trial_ends_at).toLocaleDateString());
  }catch(e){st.textContent=e.message.includes("SLUG_TAKEN")?"That booking link is already taken.":e.message.includes("BUSINESS_ALREADY_EXISTS")?"This account already has a business.":"Check the fields and try again.";}finally{button.disabled=false;}
 };
}
async function sendOwnerMagicLink(){
 const email=$("#ownerEmail")?.value?.trim();if(!email||!/^\S+@\S+\.\S+$/.test(email))return showOwnerGate("Enter a valid owner email.");
 const btn=$("#ownerLoginBtn");if(btn)btn.disabled=true;
 try{
  const res=await fetch(SUPABASE_URL+"/auth/v1/otp?redirect_to="+encodeURIComponent(location.origin+location.pathname+"?view=hq"),{method:"POST",headers:{"apikey":SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify({email,create_user:false})});
  if(!res.ok)throw new Error(await res.text());showOwnerGate("Secure sign-in link sent. Open the link in Safari.");
 }catch(e){showOwnerGate("Could not send the sign-in link. Only provisioned owner accounts can sign in.");}
 finally{if(btn)btn.disabled=false;}
}
async function refreshOwnerLive(){liveCalendarCache.key=null;livePerformanceCache.key=null;ownerDashboardData=await loadOwnerDashboard();if(!ownerDashboardData){showOwnerGate("Session unavailable. Sign in again.");return;}try{[ownerMetrics,ownerCrm,ownerRebooking,ownerOnboarding]=await Promise.all([ownerRpc("owner_business_metrics",{}),ownerRpc("owner_customer_crm",{}),ownerRpc("owner_rebooking_opportunities",{}),ownerRpc("owner_onboarding_snapshot",{})])}catch(e){ownerMetrics=null}renderModule(state.module||"home")}
function localDateTimeValue(iso){const d=new Date(iso);if(Number.isNaN(d.getTime()))return "";const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());}
function ownerBookingModal(mode,b=null){
 if(ownerDemoMode||!ownerDashboardData)return toast("Live owner account required","Use secure owner sign-in to change live bookings.");
 if(ownerSubscription && !["active","trialing"].includes(ownerSubscription.status))return toast("Subscription required","Your data is safe, but live changes are paused until NELAVUDARI Pro is active.");
 const staff=(ownerDashboardData.staff||[]).map(x=>'<option value="'+x.id+'" '+(b&&x.display_name===b.staff?"selected":"")+'>'+escLive(x.display_name)+'</option>').join("");
 const services=(ownerDashboardData.services||[]).map(x=>'<option value="'+x.id+'" '+(b&&x.name===b.service?"selected":"")+'>'+escLive(x.name)+' · '+escLive(money(x.price_cents/100))+'</option>').join("");
 const ownerTz=ownerDashboardData?.business?.timezone||"Europe/Vienna";const start=b?formatDateTimeLocalInZone(b.starts_at,ownerTz):"";
 const wrap=document.createElement("div");wrap.className="live-booking-modal";
 wrap.innerHTML='<div class="live-booking-card" role="dialog" aria-modal="true" aria-label="Appointment editor"><button class="modal-close" type="button" aria-label="Close appointment editor">×</button><small>LIVE DATABASE</small><h2>'+(mode==="create"?"New booking":"Manage booking")+'</h2>'+(b?'<p style="overflow-wrap:anywhere">Booking reference: '+escLive(b.id)+'</p>':'')+
 (mode==="create"?'<label>Customer<input id="liveCustomer" required minlength="2" maxlength="120" placeholder="Customer name"></label><label>Professional<select id="liveStaff">'+staff+'</select></label><label>Service<select id="liveService">'+services+'</select></label>':'<p><b>'+escLive(b.customer)+'</b><br>'+escLive(b.service)+' · '+escLive(b.staff)+'</p>')+
 '<label>Date & time<input id="liveStart" required type="datetime-local" value="'+start+'"></label><div class="modal-actions">'+
 (mode==="create"?'<button class="primary" id="liveSave">Create booking</button>':'<button class="primary" id="liveMove">Reschedule</button><button class="secondary" id="liveComplete">Complete</button><button class="secondary" id="liveNoShow">No-show</button><button class="secondary" id="liveCancel">Cancel booking</button>')+'</div><span id="liveBookingStatus"></span></div>';
 const previousFocus=document.activeElement;const close=()=>{wrap.remove();if(previousFocus?.isConnected)previousFocus.focus();};document.body.appendChild(wrap);wrap.querySelector(".modal-close").onclick=close;
 wrap.onkeydown=e=>{if(e.key==="Escape"){e.preventDefault();close();}if(e.key==="Tab"){const a=[...wrap.querySelectorAll("button,input,select")].filter(x=>!x.disabled),first=a[0],last=a[a.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};(wrap.querySelector('#liveCustomer')||wrap.querySelector('#liveStart')).focus();
 const status=t=>{const s=wrap.querySelector("#liveBookingStatus");if(s)s.textContent=t};
 if(mode==="create")wrap.querySelector("#liveSave").onclick=async()=>{if(!wrap.querySelector("#liveCustomer").checkValidity()||!wrap.querySelector("#liveStart").checkValidity()){status("Enter a customer name (2–120 characters) and appointment time.");return;}try{status("Saving…");await (()=>{const v=splitLocalDateTime(wrap.querySelector("#liveStart").value);return ownerRpc("owner_create_booking_local",{p_business_id:ownerDashboardData.business.id,p_staff_id:wrap.querySelector("#liveStaff").value,p_service_id:wrap.querySelector("#liveService").value,p_date:v.date,p_time:v.time,p_customer_name:wrap.querySelector("#liveCustomer").value})})();close();await refreshOwnerLive();toast("Booking created","Saved to live database");}catch(e){status(e.message.includes("SLOT_ALREADY_BOOKED")?"That time is already booked.":"Could not create booking.");}};
 else{
  wrap.querySelector("#liveMove").onclick=async()=>{try{status("Saving…");await (()=>{const v=splitLocalDateTime(wrap.querySelector("#liveStart").value);return ownerRpc("owner_reschedule_booking_local",{p_booking_id:b.id,p_date:v.date,p_time:v.time})})();close();await refreshOwnerLive();toast("Booking rescheduled","Live database updated");}catch(e){status(e.message.includes("SLOT_ALREADY_BOOKED")?"That time is already booked.":"Could not reschedule booking.");}};
  wrap.querySelector("#liveComplete").onclick=async()=>{try{status("Saving…");await ownerRpc("owner_update_booking_status",{p_booking_id:b.id,p_status:"completed"});close();await refreshOwnerLive();toast("Appointment completed","Revenue is now verified in live metrics");}catch(e){status("Could not update booking.");}};
  wrap.querySelector("#liveNoShow").onclick=async()=>{try{status("Saving…");await ownerRpc("owner_update_booking_status",{p_booking_id:b.id,p_status:"no_show"});close();await refreshOwnerLive();toast("Marked as no-show","Live metrics updated");}catch(e){status("Could not update booking.");}};
  wrap.querySelector("#liveCancel").onclick=async()=>{try{status("Cancelling…");await ownerRpc("owner_cancel_booking",{p_booking_id:b.id});close();await refreshOwnerLive();toast("Booking cancelled","Live database updated");}catch(e){status("Could not cancel booking.");}};
 }
}
function bindLiveOwnerRows(){
 $$("[data-live-booking-id]").forEach(el=>el.onclick=()=>{const b=[...(ownerDashboardData?.bookings||[]),...(liveCalendarCache.rows||[])].find(x=>x.id===el.dataset.liveBookingId);if(b)ownerBookingModal("manage",b)});
}
function escLive(v){return String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}
function liveCrmPanel(){
 if(ownerDemoMode||!ownerAccessToken)return "";
 const due=(ownerRebooking||[]).slice(0,6);
 const customers=(ownerCrm||[]).slice(0,8);
 return '<section class="live-crm"><div class="live-crm-head"><div><small>LIVE CRM</small><h3>Customer Intelligence</h3></div><span>'+(ownerCrm||[]).length+' customers</span></div>'+
 '<div class="crm-columns"><div><h4>Rebooking opportunities</h4>'+(due.length?due.map(x=>'<button class="crm-row" data-crm-customer="'+x.customer_id+'"><b>'+escLive(x.display_name)+'</b><span>'+escLive(x.service||"Service")+' · '+escLive(x.status)+'</span><em>'+escLive(x.reason)+'</em></button>').join(""):'<p class="muted">No due customers yet. Complete appointments to build rebooking intelligence.</p>')+'</div>'+
 '<div><h4>Customer memory</h4>'+(customers.length?customers.map(x=>'<button class="crm-row" data-crm-customer="'+x.id+'"><b>'+escLive(x.display_name)+'</b><span>'+(x.visit_count||0)+' visits · '+escLive(money((x.lifetime_value_cents||0)/100))+' LTV</span><em>'+escLive(x.cut_memory||x.preferred_service||"No Cut Memory yet")+'</em></button>').join(""):'<p class="muted">No live customer history yet.</p>')+'</div></div></section>';
}
function downloadJson(name,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
function openLiveCustomer(c){
 openDrawer('<span class="drawer-kicker">NELAVUDARI · CUSTOMER</span><h2>'+escLive(c.display_name)+'</h2><div class="detail-grid"><div><small>VISITS</small><b>'+(c.visit_count||0)+'</b></div><div><small>LTV</small><b>'+escLive(money((c.lifetime_value_cents||0)/100))+'</b></div><div><small>MARKETING</small><b>'+(c.marketing_consent?'Allowed':'Not allowed')+'</b></div><div><small>REBOOK CYCLE</small><b>'+(c.rebook_interval_days||28)+' days</b></div></div><section id="customerHistory"><h3>Appointment history</h3><p>Loading…</p></section><label>Cut / customer memory<textarea id="crmMemory">'+escLive(c.cut_memory||'')+'</textarea></label><label>Expected rebooking cycle (days)<input id="crmDays" type="number" min="1" max="365" value="'+(c.rebook_interval_days||28)+'"></label><button class="primary" data-action="crm-save-memory" data-customer-id="'+c.id+'">Save memory</button><div class="drawer-section"><h3>Privacy & consent</h3><label><input id="crmConsent" type="checkbox" '+(c.marketing_consent?'checked':'')+'> Customer has marketing consent</label><button class="secondary" data-action="crm-save-consent" data-customer-id="'+c.id+'">Save consent</button><button class="secondary" data-action="crm-export" data-customer-id="'+c.id+'">Export customer data</button><p class="muted">Anonymization permanently removes personal customer data from the CRM while preserving non-personal business records.</p><button class="danger" data-action="crm-anonymize-confirm" data-customer-id="'+c.id+'">Anonymize customer…</button></div>');
}
async function loadCustomerHistory(id){
 const box=$('#customerHistory'),epoch=ownerSessionEpoch,revision=drawerRevision;
 const current=()=>box?.isConnected&&epoch===ownerSessionEpoch&&revision===drawerRevision;
 if(!box)return;
 try{const data=await ownerRpc('owner_export_customer',{p_customer_id:id});if(!current())return;const rows=data?.bookings;if(!Array.isArray(rows))throw new Error('Unavailable');box.innerHTML='<h3>Appointment history</h3>'+(rows.length?rows.map(b=>'<p>'+escLive(formatDateTimeLocalInZone(b.starts_at,ownerDashboardData.business.timezone||'Europe/Vienna').replace('T',' · '))+' · '+escLive(b.status)+' · '+escLive((ownerDashboardData.services||[]).find(s=>s.id===b.service_id)?.name||b.service||'Historical service')+'</p>').join(''):'<p>No appointments.</p>');}catch{if(current())box.textContent='Appointment history could not be loaded.';}}
function bindLiveCrm(){
 $$("#moduleContent [data-crm-customer]").forEach(btn=>btn.onclick=()=>{const c=(ownerCrm||[]).find(x=>x.id===btn.dataset.crmCustomer);if(c){openLiveCustomer(c);loadCustomerHistory(c.id);}});
}
function liveSetupPanel(){
 if(ownerDemoMode||!ownerSetup)return "";
 const st=ownerSetup.staff||[], sv=ownerSetup.services||[], wh=ownerSetup.working_hours||[], off=ownerSetup.time_off||[];
 const names=Object.fromEntries(st.map(x=>[x.id,x.name]));
 return '<section class="pilot-ready"><small>NELAVUDARI · LIVE SETUP</small><h3>Staff, services & availability</h3><div class="detail-grid"><div><small>STAFF</small><b>'+st.length+'</b></div><div><small>SERVICES</small><b>'+sv.length+'</b></div><div><small>WORKING DAYS</small><b>'+wh.length+'</b></div><div><small>UPCOMING TIME OFF</small><b>'+off.length+'</b></div></div><p>'+st.map(x=>escLive(x.name)).join(' · ')+'</p><button class="primary small" data-action="manage-live-setup">Manage live setup</button></section>';
}
function openLiveSetup(){
 const st=ownerSetup?.staff||[], sv=ownerSetup?.services||[], links=ownerSetup?.staff_services||[], wh=ownerSetup?.working_hours||[], off=ownerSetup?.time_off||[];
 const enabled=(sid,vid)=>links.some(x=>x.staff_id===sid&&x.service_id===vid);
 const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 openDrawer('<span class="drawer-kicker">NELAVUDARI · LIVE SETUP</span><h2>Staff & services</h2><div class="drawer-section"><h3>Add service</h3><label>Name<input id="newSvcName" placeholder="Haircut"></label><label>Duration<input id="newSvcDur" type="number" value="45"></label><label>Price in business currency<input id="newSvcPrice" type="number" value="45"></label><button class="secondary" data-action="add-live-service">Add service</button></div><div class="drawer-section"><h3>Add staff</h3><label>Name<input id="newStaffName" placeholder="Professional name"></label><button class="secondary" data-action="add-live-staff">Add staff</button></div>'+
 st.map(x=>'<div class="drawer-section"><h3><input aria-label="Staff name" data-edit-staff-name="'+x.id+'" value="'+escLive(x.name)+'"> <label><input type="checkbox" data-edit-staff-active="'+x.id+'" '+(x.active?'checked':'')+'> Active</label></h3><button class="secondary" data-action="save-live-staff" data-staff-id="'+x.id+'">Save staff</button><p>'+sv.filter(v=>v.active).map(v=>'<label><input type="checkbox" data-live-staff-service="'+x.id+'|'+v.id+'" '+(enabled(x.id,v.id)?'checked':'')+'> '+escLive(v.name)+'</label>').join('')+'</p><h4>Working hours</h4>'+dayNames.map((d,i)=>{const h=wh.find(q=>q.staff_id===x.id&&q.weekday===i);return '<div class="live-hours"><label><input type="checkbox" data-live-day="'+x.id+'|'+i+'" '+(h?'checked':'')+'> '+d+'</label><input aria-label="Opening time" data-live-start="'+x.id+'|'+i+'" type="time" value="'+(h?String(h.start_time).slice(0,5):'09:00')+'"><input aria-label="Closing time" data-live-end="'+x.id+'|'+i+'" type="time" value="'+(h?String(h.end_time).slice(0,5):'18:00')+'"></div>'}).join('')+'<button class="secondary" data-action="save-live-hours" data-staff-id="'+x.id+'">Save hours</button><h4>Time off · '+escLive(ownerDashboardData?.business?.timezone||"Europe/London")+'</h4><input aria-label="Time off starts in business timezone" data-off-start="'+x.id+'" type="datetime-local"><input aria-label="Time off ends in business timezone" data-off-end="'+x.id+'" type="datetime-local"><input aria-label="Reason for time off" data-off-reason="'+x.id+'" placeholder="Holiday / unavailable"><button class="secondary" data-action="add-live-timeoff" data-staff-id="'+x.id+'">Block time</button></div>').join('')+
 '<div class="drawer-section"><h3>Services</h3>'+sv.map(v=>'<div class="live-hours"><input aria-label="Service name" data-edit-svc-name="'+v.id+'" value="'+escLive(v.name)+'"><input aria-label="Duration in minutes" data-edit-svc-dur="'+v.id+'" type="number" min="5" value="'+v.duration_minutes+'"><input aria-label="Price in business currency" data-edit-svc-price="'+v.id+'" type="number" min="0" step="0.01" value="'+(v.price_cents/100).toFixed(2)+'"><label><input data-edit-svc-active="'+v.id+'" type="checkbox" '+(v.active?'checked':'')+'> Active</label><button class="secondary" data-action="save-live-service" data-service-id="'+v.id+'">Save</button></div>').join('')+'</div><div class="drawer-section"><h3>Upcoming time off</h3>'+(off.length?off.map(o=>'<p><b>'+escLive(st.find(x=>x.id===o.staff_id)?.name||'Staff')+'</b> · '+escLive(formatDateTimeLocalInZone(o.starts_at,ownerDashboardData.business.timezone).replace('T',' · '))+' → '+escLive(formatDateTimeLocalInZone(o.ends_at,ownerDashboardData.business.timezone).replace('T',' · '))+'<br>'+escLive(o.reason||'Unavailable')+' <button class="ghost" data-action="remove-live-timeoff" data-timeoff-id="'+o.id+'">Remove</button></p>').join(''):'<p class="muted">No upcoming blocked time.</p>')+'</div>');
 $$("[data-live-staff-service]").forEach(c=>c.onchange=async()=>{const [sid,vid]=c.dataset.liveStaffService.split("|");try{await withLiveSetupSave(()=>ownerRpc("owner_set_staff_service",{p_staff_id:sid,p_service_id:vid,p_enabled:c.checked}));toast("Service assignment saved");}catch(e){c.checked=!c.checked;toast("Could not save");}});
}
async function withLiveSetupSave(operation){
 const box=$('#drawerContent');if(box.dataset.saving==='1')return;box.dataset.saving='1';box.setAttribute('aria-busy','true');
 const controls=[...box.querySelectorAll('button,input,select,textarea')].map(node=>({node,disabled:node.disabled}));controls.forEach(x=>x.node.disabled=true);
 const progress=document.createElement('p');progress.setAttribute('role','status');progress.textContent='Saving setup…';box.appendChild(progress);
 try{const result=await operation();if(result===false)throw new Error('UPDATE_NOT_APPLIED');await reloadLiveSetup();return result;}
 finally{delete box.dataset.saving;box.removeAttribute('aria-busy');controls.forEach(x=>{if(x.node.isConnected)x.node.disabled=x.disabled});progress.remove();}
}
async function reloadLiveSetup(){const epoch=ownerSessionEpoch;const [setup,dashboard]=await Promise.all([ownerRpc("owner_setup_snapshot",{}),ownerRpc("owner_dashboard",{})]);if(epoch!==ownerSessionEpoch)return;ownerSetup=setup;ownerDashboardData=dashboard;liveCalendarCache.key=null;livePerformanceCache.key=null;renderModule(state.module||"settings");if(!$("#drawer").classList.contains("hidden"))openLiveSetup();}
let ownerIndustryProfile=null;
function liveIndustryPanel(){
 if(ownerDemoMode||!ownerDashboardData)return '';
 const kind=window.KavelyqProduct?.industryConfig(ownerIndustryProfile?.business_type||'barber');
 return '<section class="pilot-ready"><small>BUSINESS PROFILE</small><h3>'+escLive(kind?.label||'Barber & Hair')+'</h3><p>Industry-specific workspace · '+escLive(kind?.professional||'Professional')+' · Booking and client records stay in your existing workspace.</p></section>';
}
function liveSettingsPanel(){
 if(ownerDemoMode||!ownerBusinessSettings)return "";
 const x=ownerBusinessSettings;
 return '<section class="pilot-ready"><small>LIVE BUSINESS SETTINGS</small><h3>Booking protection & compliance</h3><div class="detail-grid"><div><small>CANCELLATION WINDOW</small><b>'+x.cancellation_window_hours+' h</b></div><div><small>DEPOSIT</small><b>'+x.deposit_percent+'%</b></div><div><small>PRIVACY</small><b>'+(x.privacy_url?'Configured':'Needs URL')+'</b></div><div><small>TERMS</small><b>'+(x.terms_url?'Configured':'Needs URL')+'</b></div></div><p>'+escLive(x.no_show_policy)+'</p><button class="primary small" data-action="edit-live-settings">Edit live settings</button></section>';
}
function openLiveSettings(){
 const x=ownerBusinessSettings||{};
 openDrawer('<span class="drawer-kicker">NELAVUDARI · LIVE SETTINGS</span><h2>Booking policy</h2><label>Contact email<input id="lsEmail" value="'+escLive(x.contact_email||'')+'"></label><label>Contact phone<input id="lsPhone" value="'+escLive(x.contact_phone||'')+'"></label><label>Business address<input id="lsAddress" value="'+escLive(x.address||'')+'"></label><label>Cancellation window (hours)<input id="lsCancel" type="number" min="0" max="336" value="'+(x.cancellation_window_hours??24)+'"></label><label>Deposit (%)<input id="lsDeposit" type="number" min="0" max="100" value="'+(x.deposit_percent??20)+'"></label><label>No-show policy<textarea id="lsPolicy">'+escLive(x.no_show_policy||'')+'</textarea></label><label>Privacy policy URL<input id="lsPrivacy" value="'+escLive(x.privacy_url||'')+'"></label><label>Terms URL<input id="lsTerms" value="'+escLive(x.terms_url||'')+'"></label><button class="primary" data-action="save-live-settings">Save live settings</button>');
}
function liveSubscriptionPanel(){
 if(ownerDemoMode||!ownerSubscription)return "";
 const x=ownerSubscription, days=Math.max(0,Number(x.days_left??x.trial_days_remaining??0)), trial=x.status==="trialing";
 const label=trial?(days>0?days+" DAYS LEFT":"Check trial status"):(String(x.status||"").toUpperCase());
 return '<section class="pilot-ready"><small>NELAVUDARI PRO · SUBSCRIPTION</small><h3>'+escLive(label)+'</h3><p>'+(trial?(days>0?'Your trial is active. No card is required during the trial.':'Confirm the trial expiry with your administrator.'):'Subscription status: '+escLive(x.status))+
 '</p><div class="detail-grid"><div><small>PLAN</small><b>NELAVUDARI Pro</b></div><div><small>PRICE</small><b>Proposed £19 / £39 · billing disabled</b></div><div><small>BOOKING COMMISSION</small><b>€0</b></div><div><small>SETUP</small><b>€0</b></div></div>'+
 (x.status==='expired'?'<p><b>Trial ended.</b> Contact the pilot administrator. No payment is collected.</p>':'')+'</section>';
}
function liveOnboardingPanel(){
 if(ownerDemoMode||!ownerOnboarding||ownerOnboarding.ready)return "";
 const o=ownerOnboarding;
 return '<section class="pilot-ready"><small>PILOT SETUP</small><h3>Business setup</h3><p>Staff '+o.staff_count+' · Services '+o.service_count+' · Working-hour rules '+o.working_hours_count+'</p><button class="primary" id="completeOnboarding">Mark setup complete</button></section>';
}
function bindOnboarding(){
 const b=$("#completeOnboarding");if(!b)return;b.onclick=async()=>{try{await ownerRpc("owner_complete_onboarding",{});ownerOnboarding.ready=true;b.closest(".pilot-ready").remove();toast("Business setup complete","Pilot workspace is ready");}catch(e){toast("Setup incomplete","Add staff, services and working hours first")}}
}
function liveMetricsPanel(){
 if(ownerDemoMode||!ownerMetrics)return "";
 const m=ownerMetrics;
 return '<section class="live-metric-grid"><div><small>TODAY</small><b>'+m.today_bookings+'</b><span>bookings</span></div><div><small>NEXT 7 DAYS</small><b>'+m.next_7_days+'</b><span>confirmed</span></div><div><small>BOOKED REVENUE</small><b>'+escLive(money((m.booked_revenue_cents||0)/100))+'</b><span>this month</span></div><div><small>COMPLETED REVENUE</small><b>'+escLive(money((m.completed_revenue_cents||0)/100))+'</b><span>verified</span></div><div><small>NO-SHOWS</small><b>'+m.no_shows_month+'</b><span>this month</span></div></section>';
}
function liveOwnerPanel(){
 const d=ownerDashboardData;if(!d)return "";
 const rows=(d.bookings||[]).slice(0,8).map(b=>'<button type="button" class="guest-event" data-live-booking-id="'+b.id+'"><b>'+escLive(formatDateTimeLocalInZone(b.starts_at,d.business.timezone||'Europe/Vienna').replace('T',' · '))+'</b><span>'+escLive(b.customer)+' · '+escLive(b.service)+' · '+escLive(b.staff)+'</span><strong>'+escLive(b.status.toUpperCase())+'</strong></button>').join("");
 return '<section class="synced-booking"><div><span>LIVE BUSINESS DATA · SUPABASE</span><h3>'+escLive(d.business.name)+'</h3><p>'+(d.counts?.bookings||0)+' bookings · '+(d.counts?.customers||0)+' customers · '+(d.counts?.staff||0)+' staff · '+(d.counts?.services||0)+' services</p></div><b>LIVE</b></section>'+(rows?'<section class="guest-audit-trail"><div class="panel-head"><h2>Live bookings</h2><span class="demo-chip">DATABASE</span></div>'+rows+'</section>':'');
}
parseAuthHash();
ownerAccessToken=ownerAccessToken||sessionStorage.getItem("kavelyq-owner-token")||sessionStorage.getItem("operator-owner-token");
document.addEventListener("DOMContentLoaded",()=>{
 // A verified magic-link session must enter Owner OS even when the provider drops redirect query parameters.
 // Never show the public sales page over an authenticated owner session.
 const ownerCallback=new URLSearchParams(location.search);
 if(ownerAccessToken||ownerCallback.get("view")==="hq"||ownerCallback.get("new_business")==="1"||ownerAuthCallbackError){$("#salesEntry")?.classList.add("hidden");setView("hq");}
 const manageFromUrl=loadManageTokenFromUrl(); if(manageFromUrl){$("#salesEntry")?.classList.add("hidden");setView("booking");}
 $("#ownerLoginBtn")?.addEventListener("click",sendOwnerMagicLink);
 $("#ownerDemoBtn")?.addEventListener("click",()=>showOwnerApp(true));
 $("#ownerTrialBtn")?.addEventListener("click",startOwnerTrial);
 $("#ownerSignOut")?.addEventListener("click",ownerSignOut);
 $("#ownerAuthCancel")?.addEventListener("click",ownerSignOut);
 $("#ownerSignOutMobile")?.addEventListener("click",ownerSignOut);
 if(ownerAccessToken){ resumeOwnerSignIn(); }else if(sessionStorage.getItem("kavelyq-owner-demo"))showOwnerApp(true);else showOwnerGate(ownerAuthCallbackError); if(manageFromUrl)setTimeout(openGuestBookingManager,0);
});

function bookingChoiceConfirm(label) {
  let el = $("#bookingChoiceConfirm");
  if (!el) { el = document.createElement("div"); el.id="bookingChoiceConfirm"; el.className="choice-confirm"; $("#booking")?.appendChild(el); }
  el.textContent = "✓ " + label;
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  clearTimeout(window.__bookingChoiceTimer); window.__bookingChoiceTimer=setTimeout(()=>el.classList.remove("show"),700);
}
function bookRefresh() {
  if(!$("#bookingSuccess")?.classList.contains("hidden")){ $$(".book-step").forEach(s=>s.classList.add("hidden"));return; }
  $$(".book-step").forEach((s, i) =>
    s.classList.toggle("hidden", i !== state.bookStep - 1),
  );
  $$(".stepper span").forEach((s, i) =>
    s.classList.toggle("active", i < state.bookStep),
  );
  const back=$("#bookBack"); if(back) back.disabled = state.bookStep === 1;
  const progress=$("#bookProgress"); if(progress) progress.textContent=String(state.bookStep).padStart(2,"0")+" / 04";
  let ok = [
    state.service,
    state.barber,
    state.time,
    ($("#guestName")?.value||"").trim() && ((($("#guestPhone")?.value||"").trim()) || (($("#guestEmail")?.value||"").trim())) && $("#bookingPolicyConsent")?.checked,
  ][state.bookStep - 1];
  const success=$("#bookingSuccess");if(success&&!success.classList.contains("hidden"))return;
  if(document.readyState!=="loading")saveRoute();
  const next=$("#bookNext"); if(next){ next.disabled=guestBookingBusy||!bookingCatalogReady||!ok; next.textContent=state.bookStep===4?(state.guestLang==='DE'?'Buchung bestätigen':'Confirm booking'):(state.guestLang==='DE'?'Weiter':'Continue'); }
}
function bindBookingChoices(){
$$("[data-service]").forEach(b => b.onclick = () => {
  $$("[data-service]").forEach(x => x.classList.remove("selected"));
  availabilitySequence++;selectedSiteSlot=null;selectedBookingStaffSlug=null;
  b.classList.add("selected"); state.service=b.dataset.service; state.price=+b.dataset.price; state.barber=""; state.time=""; $("#sumBarber").textContent=$("#sumTime").textContent="—";
  const ss=$("#sumService"),sp=$("#sumPrice");if(ss)ss.textContent=state.service;if(sp)sp.textContent=money(state.price);
  bookingChoiceConfirm(state.service+" selected"); state.bookStep=2; bookRefresh();
  requestAnimationFrame(()=>{const el=document.querySelector("#bookStep2");if(el){const y=el.getBoundingClientRect().top+window.scrollY-110;window.scrollTo({top:Math.max(0,y),behavior:"smooth"});}});
});
$$("[data-barber]").forEach(b => b.onclick = () => {
  $$("[data-barber]").forEach(x => x.classList.remove("selected"));
  b.classList.add("selected"); state.barber=b.dataset.barber; $("#sumBarber").textContent=state.barber;
  state.time=""; const st=$("#sumTime");if(st)st.textContent="—";
  bookingChoiceConfirm(state.barber+" selected"); state.bookStep=3; bookRefresh(); refreshLiveAvailability();
  requestAnimationFrame(()=>{const el=document.querySelector("#bookStep3");if(el){const y=el.getBoundingClientRect().top+window.scrollY-110;window.scrollTo({top:Math.max(0,y),behavior:"smooth"});}});
});
}
bindBookingChoices();
$$("[data-time]").forEach(b => b.onclick = () => {
  $$("[data-time]").forEach(x => x.classList.remove("selected"));
  b.classList.add("selected"); state.time=b.dataset.time; $("#sumTime").textContent="Demo date · "+state.time;
  bookingChoiceConfirm(state.time+" selected"); state.bookStep=4; bookRefresh();
});
// The ISO date already belongs to the business calendar. Format its fields without a second zone conversion.
function displayBookingDay(button,date,locale){
 const day=new Date(date+'T12:00:00Z');
 if(!Number.isFinite(day.getTime()))return;
 button.dataset.date=date;
 const label=button.querySelector('small'),number=button.querySelector('b');
 if(label)label.textContent=new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(day).toUpperCase();
 if(number)number.textContent=date.slice(-2);
}
$$(".date-strip button").forEach((b,i)=>{displayBookingDay(b,viennaISODate(i),state.guestLang==="EN"?"en-GB":"de-AT");b.onclick=async()=>{if(b.disabled)return;$$(".date-strip button").forEach(x=>x.classList.remove("active"));b.classList.add("active");bookingDate=b.dataset.date;state.time=null;const st=$("#sumTime");if(st)st.textContent="—";await refreshLiveAvailability();bookRefresh();};});
if($("#bookBack")) $("#bookBack").onclick = () => {
  if (state.bookStep > 1) {
    state.bookStep--;
    bookRefresh();
  }
};
if($("#bookNext")) $("#bookNext").onclick = async () => {
  if (state.bookStep < 4) { state.bookStep++; bookRefresh(); return; }
  confirmLiveBooking();

};
["guestName", "guestPhone", "guestEmail"].forEach((id)=>{const el=$("#"+id);if(el)el.oninput=bookRefresh;});const policy=$("#bookingPolicyConsent");if(policy){policy.setAttribute('aria-label','Accept the booking policy');policy.onchange=bookRefresh;}
$$(`[data-action="repeat-cut"]`).forEach(btn=>btn.onclick = () => {
  state.service = state.cutMemory.service;
  state.price = 42;
  state.barber = state.cutMemory.barber;
  state.time = state.cutMemory.time;
  $("#sumService").textContent = "Skin Fade";
  $("#sumBarber").textContent = "Demo Barber A";
  $("#sumTime").textContent = "—";
  $("#sumPrice").textContent = "€42";
  state.bookStep = 4;
  bookRefresh();
  toast(state.guestLang==="EN"?"Cut Memory loaded":"Cut Memory geladen", state.guestLang==="EN"?"Your usual service, professional and time are ready":"Dein üblicher Service, Professional und Termin sind bereit");
});
{const el=$('[data-action="waitlist"]'); if(el) el.onclick=openPublicWaitlist;}
{const el=$('[data-action="new-booking"]'); if(el) el.onclick = () => {
  state.bookStep=1; state.service=""; state.price=0; state.barber=""; state.time="";
  $("#bookingSuccess").classList.add("hidden"); $("#bookActions").classList.remove("hidden");
  $("#sumService").textContent=$("#sumBarber").textContent=$("#sumTime").textContent=$("#sumPrice").textContent="—";
  $$(".selected").forEach(x=>x.classList.remove("selected")); bookRefresh();
};}
function bindGuestActions(){
  $$("[data-guest-action]").forEach(b=>b.onclick=()=>guestAction(b.dataset.guestAction));
}
function guestAction(a){
  saveDemoState();
  if(!state.guestBooking) return toast("No active demo booking");
  const b=state.guestBooking;
  if(b.backend==="supabase" && a==="rebook"){const name=b.service;$('[data-action="new-booking"]')?.click();$$("[data-service]").find(x=>x.dataset.service===name)?.click();return;}
  if(a==="reschedule"){b.time=b.time==="16:15"?"17:45":"16:15"; state.guestEvents.unshift({type:"RESCHEDULE",result:"Moved to "+b.time,detail:"Owner Calendar synced"}); $("#sumTime").textContent="Demo date · "+b.time; saveDemoState();return toast("Booking rescheduled",b.time+" · Owner Calendar synced");}
  if(a==="cancel"){if(b.status==="Cancelled")return toast("Already cancelled");b.status="Cancelled";state.forecast=Math.max(0,state.forecast-b.price);if(state.guestPaymentStatus==="simulated_paid"&&state.guestDeposit>0){state.current=Math.max(0,state.current-state.guestDeposit);state.guestPaymentStatus="simulated_refunded";b.deposit=0;state.guestDeposit=0;}state.guestEvents.unshift({type:"CANCEL",result:"Slot released",detail:"€10 simulated refund"});saveDemoState();return toast("Booking cancelled","DEMO: calendar released · €10 refund simulated");}
  if(a==="manage-guest-booking")return openGuestBookingManager();
  if(a==="rebook"){if(state.futureBooking)return toast("Next visit already reserved",state.futureBooking.time+" · duplicate prevented");state.futureBooking={service:b.service,price:b.price,barber:b.barber,time:"Demo future visit · 16:15",status:"Confirmed"};state.appointments++;state.forecast+=b.price;syncRevenueMath();state.guestEvents.unshift({type:"REBOOK",result:"+€"+b.price+" forecast",detail:"Future visit reserved"});saveDemoState();return toast("Next visit reserved","DEMO: +1 future appointment · €"+b.price+" forecast");}
  if(a==="pay-tip"){if(b.remaining===0)return toast("Balance already paid");const paid=b.remaining+5;state.current+=paid;b.remaining=0;state.guestEvents.unshift({type:"PAYMENT",result:"€"+paid+" recorded",detail:"Includes €5 demo tip"});saveDemoState();return toast("Demo payment complete","Remaining balance + €5 tip recorded");}
  if(a==="review"){state.guestReview=true;state.guestEvents.unshift({type:"REVIEW",result:"5★ recorded",detail:"Linked to customer timeline"});saveDemoState();return toast("5★ demo review recorded","Review linked to customer timeline");}
  if(a==="loyalty"){state.loyaltyPoints+=50; saveDemoState();return toast("Loyalty updated","+50 demo points");}
  if(a==="membership"){state.guestMembership=true; saveDemoState();return toast("Membership activated","DEMO membership · no real charge");}
  if(a==="gift"){state.guestGift=true; saveDemoState();return toast("Gift card created","DEMO €50 gift card · no real charge");}
}
bindGuestActions();
let guestBookingBusy=false;
async function confirmLiveBooking(){
 if(guestBookingBusy)return;
 if(!bookingCatalogReady||!state.service||!state.barber||!state.time)return toast("Choose service, professional and time");
 const guestName=(($("#guestName")?.value)||"").trim(),guestPhone=(($("#guestPhone")?.value)||"").trim(),guestEmail=(($("#guestEmail")?.value)||"").trim();
 if(guestName.length<2||guestName.length>120)return toast("Name required","Enter the guest name.");
 if(!guestPhone&&!guestEmail)return toast("Contact required","Enter an email address or phone number.");
 if(guestEmail&&(guestEmail.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)))return toast("Check email","Enter a valid email address.");
 if(guestPhone&&(guestPhone.length>40||!/^\+?[0-9 ()-]{6,40}$/.test(guestPhone)))return toast("Check phone","Enter a valid phone number.");
 if(!$("#bookingPolicyConsent")?.checked)return toast("Policy agreement required","Accept the booking and cancellation policy first.");
 guestBookingBusy=true; const next=$("#bookNext");if(next)next.disabled=true;
 try{
  const bookingResult=await createLiveBooking(guestName,guestPhone,guestEmail),bookingId=bookingResult?.booking_id,manageToken=bookingResult?.manage_token;
  if(!bookingId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(manageToken||""))throw new Error("INVALID_BOOKING_RESPONSE");
  state.guestManageToken=manageToken;state.guestManageUrl=guestManageUrl(manageToken);state.guestDeposit=0;state.guestPaymentStatus="not_collected";
  state.guestBooking={id:bookingId,manageToken,date:bookingDate,customer:guestName,service:state.service,price:state.price,barber:state.barber,time:state.time,deposit:0,remaining:state.price,status:"Confirmed",backend:"supabase"};
  state.guestEvents.unshift({type:"BOOKING",result:"Confirmed",detail:"Live Supabase booking · online payment not collected"});
  state.appointments++;state.forecast+=state.price;syncRevenueMath();saveDemoState();
  $$(".book-step").forEach(x=>x.classList.add("hidden"));$("#bookActions")?.classList.add("hidden");$("#bookingSuccess")?.classList.remove("hidden");
  const p=$("#bookingSuccess p");if(p)p.innerHTML=(state.guestLang==="EN"?"<b>BOOKING CONFIRMED</b><br>No online payment was charged.":"<b>BUCHUNG BESTÄTIGT</b><br>Es wurde keine Online-Zahlung abgebucht.")+'<br><button class="secondary small" data-action="manage-guest-booking">Manage booking</button>';
  bindGuestActions();applyGuestLanguage();renderPrivateLink();saveRoute();toast(state.guestLang==="EN"?"Booking confirmed":"Buchung bestätigt",state.guestLang==="EN"?"No online payment was charged":"Keine Online-Zahlung wurde abgebucht");
 }catch(e){console.error(e);state.bookStep=3;bookRefresh();await refreshLiveAvailability();toast(state.guestLang==="EN"?"Could not confirm booking":"Buchung konnte nicht bestätigt werden",state.guestLang==="EN"?"The time may no longer be available.":"Der Termin ist möglicherweise nicht mehr verfügbar.");}
 finally{guestBookingBusy=false;bookRefresh();}
}
function guestManageUrl(token){
 const u=new URL(location.pathname,location.origin);
 u.searchParams.set('salon',BOOKING_BUSINESS);
 if(state.guestLang==='DE')u.searchParams.set('lang','de');
 u.hash=new URLSearchParams({manage:token}).toString();
 return u.href;
}
function renderPrivateLink(){
 const box=$('#bookingSuccess'),b=state.guestBooking;
 box?.querySelector('#saveGuestLink')?.remove();
 if(!box||!b?.manageToken||String(b.status).toLowerCase()==='cancelled')return;
 const link=document.createElement('a');
 link.id='saveGuestLink';link.href=guestManageUrl(b.manageToken);
 link.textContent=state.guestLang==='EN'?'Save private booking link · Anyone with it can change or cancel':'Privaten Buchungslink sichern · Jeder mit Link kann ändern oder stornieren';
 link.target='_blank';link.rel='noopener noreferrer';box.append(link);
}
function loadManageTokenFromUrl(){
 const u=new URL(location.href),fragment=new URLSearchParams(u.hash.slice(1));
 const token=fragment.get('manage')||u.searchParams.get('manage');
 if(!token)return false;
 u.searchParams.delete('manage');u.hash='';history.replaceState(null,'',u.pathname+u.search);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token))return false;
 state.guestManageToken=token;return true;
}
function guestText(en,de){return state.guestLang==='DE'?de:en}
let managerRequest=0;
const pendingGuestChanges=new Set();
async function openGuestBookingManager(){
 const request=++managerRequest, revision=drawerRevision;
 const current=()=>request===managerRequest&&revision===drawerRevision&&token===(state.guestManageToken||state.guestBooking?.manageToken);
 const token=state.guestManageToken||state.guestBooking?.manageToken;
 if(!token)return toast(state.guestLang==="EN"?"Management link unavailable":"Buchungslink nicht verfügbar");
 try{
  const x=await supabaseRpc("get_public_booking_manage",{p_token:token});
  if(!current())return;
  if(!x)return toast(guestText("Booking not found","Buchung nicht gefunden"));
  state.guestManageToken=token;syncGuestBookingSummary(x);
  const d=new Date(x.starts_at),locale=state.guestLang==="EN"?"en-GB":"de-AT";const date=d.toLocaleDateString(locale,{timeZone:x.timezone});const time=d.toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",timeZone:x.timezone});
  openDrawer('<span class="drawer-kicker">NELAVUDARI · '+guestText('BOOKING','BUCHUNG')+'</span><h2>'+escLive(x.service_name)+'</h2><p>'+escLive(x.business_name)+' · '+escLive(x.staff_name)+'</p><div class="drawer-section"><div class="detail-grid"><div><small>'+guestText('DATE','DATUM')+'</small><b>'+date+'</b></div><div><small>'+guestText('TIME','UHRZEIT')+'</small><b>'+time+'</b></div><div><small>STATUS</small><b>'+escLive(state.guestLang==='DE'?new Map([['confirmed','Bestätigt'],['cancelled','Storniert'],['completed','Abgeschlossen']]).get(x.status)||x.status:x.status)+'</b></div><div><small>'+guestText('POLICY','STORNOFRIST')+'</small><b>'+escLive(String(x.cancellation_window_hours))+'h</b></div></div></div><label>'+guestText('New date','Neues Datum')+'<input id="guestManageDate" type="date"></label><button class="secondary" data-action="guest-load-slots">'+guestText('Find times','Zeiten suchen')+'</button><div id="guestManageSlots" class="slot-grid"></div><button class="danger" data-action="guest-self-cancel">'+guestText('Cancel booking','Buchung stornieren')+'</button>');
  $('[data-action="guest-self-cancel"]').disabled=!x.can_cancel;
  $('[data-action="guest-load-slots"]').disabled=!x.can_cancel;
  void groupControls(token);void guestRights(token,x);const field=$('#guestManageDate');field.value=formatDateTimeLocalInZone(x.starts_at,x.timezone).slice(0,10);field.min=formatDateTimeLocalInZone(new Date().toISOString(),x.timezone).slice(0,10);
 }catch{if(current())toast(guestText("Could not open booking","Buchung konnte nicht geöffnet werden"),guestText("The management link may no longer be valid.","Der Buchungslink ist möglicherweise abgelaufen."));}
}
let slotRequest=0;
async function loadGuestManageSlots(){
 const token=state.guestManageToken||state.guestBooking?.manageToken;
 const field=$("#guestManageDate"),box=$("#guestManageSlots"),date=field?.value;
 if(!token||!date||!box)return toast(guestText('Choose a date','Datum wählen'));
 if(field.disabled||field.hidden)return;
 const revision=drawerRevision,request=++slotRequest;
 const current=()=>request===slotRequest&&revision===drawerRevision&&field.isConnected&&!field.hidden&&field.value===date&&token===(state.guestManageToken||state.guestBooking?.manageToken);
 field.oninput=()=>{slotRequest++;box.replaceChildren();};
 box.setAttribute('role','status');box.textContent=guestText('Checking…','Wird geprüft …');
 try{
  const slots=await supabaseRpc("get_public_manage_availability",{p_token:token,p_date:date});
  if(!current())return;
  box.replaceChildren();
  for(const time of slots||[]){
   if(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))continue;
   const button=document.createElement('button');
   button.type='button';button.textContent=time;button.dataset.manageTime=time;box.append(button);
   button.onclick=async()=>{
    if(!current()||field.disabled||pendingGuestChanges.has(token))return;
    pendingGuestChanges.add(token);
    const controls=[field,...box.querySelectorAll('button'),...document.querySelectorAll('[data-action="guest-self-cancel"],[data-action="guest-load-slots"]')].filter(el=>!el.disabled);
    controls.forEach(el=>el.disabled=true);
    try{
     await supabaseRpc("reschedule_public_booking_local",{p_token:token,p_date:date,p_time:time+":00"});
     if(state.guestBooking?.manageToken===token){state.guestBooking.time=time;state.guestBooking.date=date;}
     if(!current())return;
     saveDemoState();syncGuestBookingSummary();closeDrawer();toast(guestText('Booking rescheduled','Buchung verschoben'),guestText('Your appointment was updated.','Dein Termin wurde aktualisiert.'));
    }catch{
     if(current()){box.textContent=guestText('Change not confirmed. Refresh the booking before retrying.','Änderung nicht bestätigt. Bitte zuerst die Buchung neu laden.');toast(guestText('Could not reschedule','Termin konnte nicht verschoben werden'),guestText('That time may no longer be available.','Dieser Termin ist möglicherweise bereits vergeben.'));}
    }finally{pendingGuestChanges.delete(token);controls.forEach(el=>el.disabled=el.dataset.policyLocked==='true');}
   };
  }
  if(!box.childElementCount)box.textContent=guestText('No available times','Keine freien Termine');
 }catch{if(current())box.textContent=guestText('Could not load times','Zeiten konnten nicht geladen werden');}
}
async function cancelGuestBooking(){
 const token=state.guestManageToken||state.guestBooking?.manageToken;if(!token)return;
 const revision=drawerRevision,button=$('[data-action="guest-self-cancel"]');
 const current=()=>revision===drawerRevision&&token===(state.guestManageToken||state.guestBooking?.manageToken);
 if(pendingGuestChanges.has(token)||button?.disabled||button?.hidden||!confirm(guestText("Cancel this booking?","Diese Buchung stornieren?")))return;
 pendingGuestChanges.add(token);
 const controls=$$('#drawerContent [data-action="guest-load-slots"],#drawerContent [data-action="guest-self-cancel"],#guestManageDate,#guestManageSlots button').filter(el=>!el.disabled);
 controls.forEach(el=>el.disabled=true);
 try{
  const r=await supabaseRpc("cancel_public_booking",{p_token:token});
  if(state.guestBooking?.manageToken===token){state.guestBooking.status="Cancelled";saveDemoState();syncGuestBookingSummary();}
  if(!current())return;
  closeDrawer();
  toast(guestText("Booking cancelled","Buchung storniert"),r?.within_policy?guestText("Cancelled within policy.","Fristgerecht storniert."):guestText("Cancelled after the policy deadline.","Nach Ablauf der Stornofrist storniert."));
 }catch{
  if(current())toast(guestText("Could not cancel booking","Stornierung nicht bestätigt"),guestText("Check the booking before retrying.","Prüfe die Buchung vor einem neuen Versuch."));
 }finally{
  pendingGuestChanges.delete(token);
  controls.forEach(el=>el.disabled=el.dataset.policyLocked==='true');
 }
}
function applyGuestLanguage(lang=state.guestLang){
 state.guestLang=lang==='DE'?'DE':'EN';saveDemoState();
 const de=state.guestLang==='DE';
 $('#booking').lang=de?'de-AT':'en-GB';
 const set=(sel,html)=>{const n=$(sel);if(n)n.innerHTML=html};
 set(".booking-kicker","ONLINE BOOKING · POWERED BY NELAVUDARI");
 set(".booking-main>h1",escLive(KavelyqProduct.industryConfig(bookingBusinessType).bookingTitle));
 set(".booking-lead",escLive(KavelyqProduct.industryConfig(bookingBusinessType).bookingLead));
 const heads=$$(".section-title h2"),labels=["Choose service","Choose professional","Choose time","Almost done"];heads.forEach((n,i)=>{if(labels[i])n.textContent=labels[i]});
 if($("#bookBack"))$("#bookBack").textContent="Back";
 if($("#bookNext"))$("#bookNext").textContent=state.bookStep===4?"Confirm booking":"Continue";
 set(".booking-summary>h3","Your booking");
 const sl=["Service","Professional","Appointment","Total"];$$(".booking-summary .sum-row>span").forEach((n,i)=>{if(sl[i])n.textContent=sl[i]});
 const success=$("#bookingSuccess");if(success&&!success.classList.contains("hidden")){const sm=success.querySelector("small"),hh=success.querySelector("h2"),nb=success.querySelector('[data-action="new-booking"]');if(sm)sm.textContent="CONFIRMED";if(hh)hh.textContent="Booking confirmed.";if(nb)nb.textContent="New booking";}
 $$('.book-step .section-title small').forEach((n,i)=>n.textContent='STEP '+(i+1));
 set('.or span','or book without an account');
 const phone=$('#guestPhone')?.parentElement;if(phone&&phone.firstChild?.nodeType===3)phone.firstChild.textContent='Phone';
 const policyText=$('.policy span');if(policyText)policyText.textContent=bookingIsDemo?'I understand this is a demo booking. Use fictional contact details. No real appointment, payment or cancellation fee.':bookingCancellationPolicy||'Please review and accept this business’s cancellation policy before confirming.';
 set('.waitlist-card span','No suitable appointment?');set('.waitlist-card strong','Join the smart waitlist →');
 set('.deposit-card b','Online payment coming soon');set('.deposit-card small','Confirm your appointment without an online charge.');set('.deposit-card strong',money(0)+' now');
 const descriptions=['Consultation, cut & styling · 45 min','Precise fade & finish · 50 min','Complete grooming · 60 min','Contour, hot towel & care · 30 min'];
 if(BOOKING_BUSINESS==='demo-studio')$$('.service-card small').forEach((n,i)=>{if(descriptions[i])n.textContent=descriptions[i]});
 $$('[data-action="repeat-cut"]').forEach((b,i)=>b.textContent=i===0?'↻ Repeat your last cut':'Book again');
 $$('.date-strip button').forEach(b=>displayBookingDay(b,b.dataset.date,'en-GB'));
 $$(".lang [data-lang]").forEach(x=>{
  const active=x.dataset.lang===state.guestLang;x.classList.toggle("active",active);x.setAttribute('aria-pressed',String(active));
 });
 const local=(selector,en,german)=>{const el=$(selector);if(el)el.textContent=de?german:en;};
 local('#customerAccount','Customer account','Kundenkonto');
 local('#buildVisit','Book multiple services','Mehrere Leistungen buchen');
 local('label[for="siteDate"]','Date in each location’s local time','Datum je Standort (Ortszeit)');
 local('#siteDate + button','Business calendar','Geschäftskalender');
 local('#bookingSuccess [data-action="manage-guest-booking"]','Manage booking','Buchung verwalten');
 local('#bookingSuccess [data-guest-action="rebook"]','Book again','Erneut buchen');
 local('.safe','SECURE BOOKING','SICHERE BUCHUNG');
 if($('#guestName'))$('#guestName').placeholder=de?'Dein Name':'Your name';
 if(de){
  set('.booking-kicker','ONLINE-BUCHUNG · MIT NELAVUDARI');
  set('.booking-main>h1','Termin buchen');
  set('.booking-lead','Wähle die Leistung, die Fachkraft und deinen Termin.');
  heads.forEach((n,i)=>{if(i<4)n.textContent=['Leistung wählen','Fachkraft wählen','Uhrzeit wählen','Fast geschafft'][i];});
  $$('.book-step .section-title small').forEach((n,i)=>n.textContent='SCHRITT '+(i+1));
  set('#bookBack','Zurück');set('#bookNext',state.bookStep===4?'Buchung bestätigen':'Weiter');
  set('.booking-summary>h3','Deine Buchung');
  $$('.booking-summary .sum-row>span').forEach((n,i)=>{if(i<4)n.textContent=['Leistung','Fachkraft','Termin','Gesamt'][i];});
  set('.or span','oder ohne Konto buchen');
  if(phone?.firstChild?.nodeType===3)phone.firstChild.textContent='Telefon';
  set('.waitlist-card span','Kein passender Termin?');set('.waitlist-card strong','Auf die Warteliste setzen →');
  set('.deposit-card b','Keine Onlinezahlung');set('.deposit-card small','Du kannst deinen Termin ohne Onlinezahlung bestätigen.');set('.deposit-card strong',money(0)+' jetzt');
  if(policyText)policyText.textContent=bookingIsDemo?'Dies ist eine Demo. Bitte nur erfundene Kontaktdaten verwenden. Kein echter Termin, keine Zahlung und keine Stornogebühr.':bookingCancellationPolicy.replace('Cancellation window: ','Stornofrist: ').replace(' hours. ',' Stunden. ').replace('Contact the business for its policy.','Frage den Salon nach den Bedingungen.');
  if(success&&!success.classList.contains('hidden')){
   set('#bookingSuccess small','BESTÄTIGT');set('#bookingSuccess h2','Buchung bestätigt.');set('#bookingSuccess [data-action="new-booking"]','Neue Buchung');
  }
  $$('.date-strip button').forEach(b=>displayBookingDay(b,b.dataset.date,'de-AT'));
 }
 syncGuestBookingSummary();
}
window.applyGuestLanguage=applyGuestLanguage;
$$(".lang [data-lang]").forEach(b=>b.onclick=()=>{applyGuestLanguage(b.dataset.lang);const url=new URL(location.href);url.searchParams.set('lang',b.dataset.lang.toLowerCase());history.replaceState(null,'',url.pathname+url.search+url.hash);});
bind();
renderModule(window.__pendingModule || "home");
applyGuestLanguage(state.guestLang);
bookRefresh();

routeRestoring=false;
function saveRoute(){
 if(routeRestoring)return;
 const u=new URL(location.href),view=$('.view:not(.hidden)')?.id||'hq';
 u.searchParams.set('view',view);
 if(view==='hq')u.searchParams.set('module',state.module);else u.searchParams.delete('module');
 if(view==='booking')u.searchParams.set('step',state.bookStep);else u.searchParams.delete('step');
 if(view==='booking'&&!$('#bookingSuccess').classList.contains('hidden'))u.searchParams.set('completed','1');else u.searchParams.delete('completed');
 const url=u.pathname+u.search+u.hash;
 if(url!==location.pathname+location.search+location.hash)history.pushState(null,'',url);
 try{sessionStorage.setItem('kavelyq-booking-draft',JSON.stringify({service:state.service,price:state.price,barber:state.barber,time:state.time,date:bookingDate,selectedSiteSlot,staffSlug:selectedBookingStaffSlug,lang:state.guestLang,business:BOOKING_BUSINESS}))}catch(e){}
}
function restoreRoute(){
 routeRestoring=true;
 try{
  const q=new URLSearchParams(location.search),view=q.get('view');
  if(['booking','hq'].includes(view)){$('#salesEntry')?.classList.add('hidden');setView(view);}
  const module=q.get('module');if(module&&titles[module])renderModule(module);
  if(view==='booking'){
    const d=JSON.parse(sessionStorage.getItem('kavelyq-booking-draft')||'null');
    if(d&&d.business===BOOKING_BUSINESS){selectedSiteSlot=d.selectedSiteSlot||null;selectedBookingStaffSlug=d.staffSlug||STAFF_SLUGS[d.barber]||null;state.service=d.service||'';state.price=Number(d.price)||0;state.barber=d.barber||'';state.time=d.time||'';bookingDate=d.date>=viennaISODate()?d.date:viennaISODate();if(d.date<viennaISODate()){state.time="";selectedBookingStaffSlug=null;}}
    state.bookStep=Math.min(Math.max(1,Number(q.get('step'))||1),state.time?4:state.barber?3:state.service?2:1);
    $('#sumService').textContent=state.service||'—';$('#sumBarber').textContent=state.barber||'—';$('#sumPrice').textContent=state.service?money(state.price):'—';$('#sumTime').textContent=state.time?slotSummary():'—';
    if(q.get('completed')==='1'&&state.guestBooking?.id){$('#bookingSuccess').classList.remove('hidden');$('#bookActions').classList.add('hidden');}
    bookRefresh();if(state.bookStep===3)refreshLiveAvailability();
  }
 }catch(e){}finally{routeRestoring=false;}
}
window.addEventListener('popstate',restoreRoute);
document.addEventListener('DOMContentLoaded',restoreRoute);

// Show only the business's configured HTTPS policy links, never draft platform policies.
function renderBookingLegalLinks(business){
 let nav=document.getElementById('bookingLegalLinks');
 if(!nav){nav=document.createElement('nav');nav.id='bookingLegalLinks';nav.setAttribute('aria-label','Business policies');document.querySelector('#bookingPolicyConsent')?.closest('.policy')?.after(nav);}
 nav.replaceChildren();
 for(const [field,label] of [['privacy_url','Privacy policy'],['terms_url','Terms and conditions']]){
  const value=business?.[field];if(typeof value!=='string'||value.length>2048)continue;
  let url;try{url=new URL(value);if(url.protocol!=='https:'||url.username||url.password)continue;}catch{continue;}
  const link=document.createElement('a');link.href=url.href;link.textContent=label;link.target='_blank';link.rel='noopener noreferrer';
  if(nav.childNodes.length)nav.append(document.createTextNode(' · '));nav.append(link);
 }
 nav.hidden=!nav.childNodes.length;
}

async function loadBookingCatalog(){
 try{
  const c=await supabaseRpc('get_public_booking_catalog',{p_business_slug:BOOKING_BUSINESS});
  if(!c || !c.business || !Array.isArray(c.services) || !Array.isArray(c.staff))throw new Error("CATALOG_UNAVAILABLE");
  siteBooking=c.business.site_booking===true;calendarWindow=siteBooking&&c.business.calendar_window===true;if(calendarWindow)attachSiteDay();renderBookingLegalLinks(c.business);
  bookingCatalogReady=true;bookingBusinessType=c.business.business_type||"barber";bookingIsDemo=!!c.business.is_demo||BOOKING_BUSINESS==="demo-studio";supabaseRpc('get_public_branding',{p_business_slug:BOOKING_BUSINESS}).then(c=>{if(c)applyBookingBranding(c)}).catch(()=>{});
  bookingCurrency=c.business.currency||'EUR';bookingCancellationPolicy='Cancellation window: '+(c.business.cancellation_window_hours??24)+' hours. '+(c.business.no_show_policy||'Contact the business for its policy.');bookingTimeZone=c.business?.timezone||"Europe/Vienna";if(bookingDate<viennaISODate())bookingDate=viennaISODate();
  $$(".date-strip button").forEach((b,i)=>displayBookingDay(b,viennaISODate(i),state.guestLang==='EN'?'en-GB':'de-AT'));
  $("#bookStep3 .section-title .muted").textContent=bookingTimeZone;
  if(state.guestBooking?.manageToken){try{const saved=await supabaseRpc("get_public_booking_manage",{p_token:state.guestBooking.manageToken});if(saved)syncGuestBookingSummary(saved);else throw new Error("BOOKING_NOT_FOUND");}catch{$("#bookingSuccess")?.classList.add("hidden");state.bookStep=1;toast("Booking status unavailable","Open your private management link or retry.");}}
  c.services.forEach(x=>SERVICE_SLUGS[x.name]=x.public_slug);c.staff.forEach(x=>STAFF_SLUGS[x.display_name]=x.public_slug);
  if(BOOKING_BUSINESS==='demo-studio'){
   const locations=$('.location-select select');if(locations){[...locations.options].forEach((o,i)=>{if(i){o.disabled=true;o.textContent+=' · Preview';}});}
   $$('[data-service]').forEach(b=>{const x=c.services.find(x=>x.name===b.dataset.service);if(x){b.dataset.price=x.price_cents/100;b.querySelector('strong').textContent=money(x.price_cents/100)}else b.disabled=true;});
   $$('.next-slot strong').forEach(n=>n.textContent='Check availability →');syncGuestBookingSummary();bookRefresh();return;
  }
  Object.keys(SERVICE_SLUGS).forEach(k=>{if(!c.services.some(x=>x.name===k))delete SERVICE_SLUGS[k]});
  Object.keys(STAFF_SLUGS).forEach(k=>{if(!c.staff.some(x=>x.display_name===k))delete STAFF_SLUGS[k]});
  $('#salesEntry')?.classList.add('hidden');setView('booking');
  $('.shop-mark').textContent=c.business.name.slice(0,1);$('.shop-brand strong').textContent=c.business.name;$('.shop-brand small').textContent=c.business.timezone;
  $('.service-list').innerHTML=c.services.map(x=>'<button class="service-card" data-service="'+escLive(x.name)+'" data-price="'+x.price_cents/100+'"><span><b>'+escLive(x.name)+'</b><small>'+x.duration_minutes+' min</small></span><strong>'+money(x.price_cents/100)+'</strong></button>').join('');
  $('.barber-grid').innerHTML=c.staff.map(x=>'<button class="barber-card barber-pro" data-barber="'+escLive(x.display_name)+'"><span class="barber-portrait"><span>'+escLive(x.display_name.slice(0,2))+'</span></span><span class="barber-copy"><b>'+escLive(x.display_name)+'</b></span><span class="next-slot"><small>AVAILABILITY</small><strong>Choose a date →</strong></span></button>').join('')+'<button class="barber-card barber-pro" data-barber="First available"><span class="barber-copy"><b>First available</b><small>Any available professional</small></span></button>';
  $$('.usual-card,[data-action="repeat-cut"],.location-select').forEach(n=>n.classList.add('hidden'));
  $('.ai-tag').textContent='AVAILABLE PROFESSIONALS';$('.map-label.l1').textContent='Illustrative map';$('.map-label.l2').textContent='Not a business location';
  $('.guest-map-head b').textContent=c.business.name;
  $('.guest-map-foot span').textContent=c.business.address||'Address unavailable';
  const directions=$('[data-action="demo-directions"]');directions.onclick=()=>{if(c.business.address)window.open('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.business.address),'_blank','noopener');else toast('Address unavailable');};directions.removeAttribute('data-action');
  if(siteBooking&&!$('#buildVisit')){
   const btn=document.createElement('button');btn.id='buildVisit';btn.className='secondary';btn.type='button';
   btn.textContent=state.guestLang==='EN'?'Book multiple services':'Mehrere Leistungen buchen';
   btn.onclick=()=>buildVisit(c);$('.service-list').after(btn);
  }
  if(new URLSearchParams(location.search).get('account')==='1'&&!$('#customerAccount')){
   const entry=document.createElement('button');entry.type='button';entry.className='secondary';entry.id='customerAccount';
   entry.onclick=openCustomerAccount;$('.service-list').before(entry);
  }
  $$('.social-login,.or').forEach(n=>n.classList.add('hidden'));
  bindBookingChoices();restoreRoute();syncGuestBookingSummary();applyGuestLanguage();
 }catch(e){bookingCatalogReady=false;$$('[data-service],[data-barber],[data-time]').forEach(b=>b.disabled=true);bookRefresh();let n=$('#bookingBackendStatus');if(!n){n=document.createElement('p');n.id='bookingBackendStatus';n.setAttribute('role','alert');$('.booking-main').prepend(n);}n.textContent='Online booking is temporarily unavailable. No booking can be confirmed. Please contact the business or reload to retry.';toast('Booking data unavailable','No appointment has been saved.');}
}
document.addEventListener('DOMContentLoaded',loadBookingCatalog);

function bindOwnerControls(){
 $$('#moduleContent .setting-card .toggle').forEach((node,i)=>{
  const title=node.parentElement.querySelector('h3').textContent;
  const button=document.createElement('button');button.className='toggle';button.type='button';
  button.setAttribute('aria-label',title+' settings');
  node.replaceWith(button);
  const values=state.demoSettings||(state.demoSettings={});
  const update=()=>{button.setAttribute('role',ownerDemoMode?'switch':'button');button.setAttribute('aria-checked',String(values[i]!==false));button.classList.toggle('is-off',values[i]===false);};update();
  button.onclick=()=>{if(ownerDemoMode){values[i]=values[i]===false;saveDemoState();update();toast(title,values[i]?'Demo preference enabled — no live service activated':'Demo preference disabled');}else{openDrawer('<h2>'+escLive(title)+'</h2><p>These cards describe available capabilities. Live service, staff and booking policy settings are configured in the setup panels. External payment and communication providers require a connected integration.</p><button class="secondary" data-action="close-drawer">Close</button>');}};
  const note=document.createElement('small');note.className='setting-mode';note.textContent=ownerDemoMode?'Demo preference · saved on this device':'Open configuration details';button.after(note);
 });

 const search=$('.head-actions .search');if(search)search.onclick=()=>{
  openDrawer('<span class="drawer-kicker">SEARCH NELAVUDARI</span><h2>Find a workspace</h2><input id="workspaceSearch" placeholder="Search pages…"><div id="workspaceResults"></div>');
  const input=$('#workspaceSearch'),box=$('#workspaceResults');
  const update=()=>{box.innerHTML=Object.entries(titles).filter(([id,t])=>t[0].toLowerCase().includes(input.value.toLowerCase())).map(([id,t])=>'<p><button class="secondary" data-go="'+id+'">'+escLive(t[0])+'</button></p>').join('')||'<p>No results.</p>';};input.oninput=update;update();input.focus();
 };
 const notification=$('.head-actions [aria-label="Notifications"]');if(notification)notification.onclick=()=>openDrawer('<span class="drawer-kicker">'+(ownerDemoMode?'DEMO':'NELAVUDARI')+' · NOTIFICATIONS</span><h2>Business updates</h2><p>'+(ownerDemoMode?'Demo: review the prepared AI plan and empty capacity in Live Business.':'Live customer notifications are managed by the delivery integration.')+'</p><button class="secondary" data-go="live">Open Live Business</button>');
 $$('#moduleContent .filters button:not([data-action]):not([data-calendar-view])').forEach(b=>{
  const text=b.textContent.trim();
  if(state.module==='calendar'&&text==='Day')b.onclick=()=>{closeDrawer();renderModule('calendar');};
  else if(state.module==='calendar'&&text==='Week')b.onclick=()=>{
   const live=!ownerDemoMode&&ownerDashboardData;
   const rows=live?(ownerDashboardData.bookings||[]).map(x=>'<p>'+escLive(formatDateTimeLocalInZone(x.starts_at,ownerDashboardData.business.timezone))+' · '+escLive(x.customer)+' · '+escLive(x.staff)+' · '+escLive(x.status)+'</p>').join(''):calendar();
   openDrawer('<span class="drawer-kicker">'+(live?'LIVE BOOKING LIST':'DEMO WEEK · 21–27 SEPTEMBER')+'</span><h2>Week overview</h2>'+rows);
  };
  else if(state.module==='calendar'&&text==='Locations')b.onclick=()=>renderModule('locations');
  else{b.disabled=true;b.title='Preview — not enabled in this release';}
 });
 $$('#moduleContent button').filter(b=>!b.disabled&&!b.onclick&&!Object.keys(b.dataset).some(k=>['action','go','module','coreTab','sim','tip'].includes(k))).forEach(b=>{if(b.textContent.trim()==='All')b.onclick=()=>{$$('#moduleContent .campaign').forEach(n=>n.classList.remove('hidden'));toast('All campaigns displayed','Demo campaigns only');};else if(b.textContent.trim()==='Details')b.onclick=()=>openDrawer('<span class="drawer-kicker">DEMO INVENTORY</span><h2>Stock details</h2><p>'+escLive(b.parentElement.textContent)+'</p>');else{b.disabled=true;b.title='Preview — not enabled in this release';}});
 const customerSearch=$('#moduleContent .list-search input');if(customerSearch)customerSearch.oninput=()=>{
  const query=customerSearch.value.toLowerCase().trim();$$('#moduleContent .client-row').forEach(r=>r.classList.toggle('hidden',!r.textContent.toLowerCase().includes(query)));
 };
 $$('#moduleContent .client-row').forEach(r=>{
  r.setAttribute('role','button');r.tabIndex=0;
  r.onclick=()=>{const name=r.querySelector('b')?.textContent,detail=r.querySelector('small')?.textContent;openDrawer('<span class="drawer-kicker">DEMO CUSTOMER PROFILE</span><h2>'+escLive(name)+'</h2><p>'+escLive(detail)+'</p><p>This profile contains simulated demo data.</p><button class="secondary" data-action="close-drawer">Close</button>');};r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();r.click();}};
 });
 $$('#moduleContent .customer-tabs span').forEach(n=>{n.setAttribute('role','button');n.tabIndex=0;n.onclick=()=>openDrawer('<span class="drawer-kicker">DEMO CUSTOMER</span><h2>'+escLive(n.textContent)+'</h2><p>'+({ 'Booking history':'Demo: Skin Fade + Beard · 28 August · €64.00', 'Payment history':'Demo payments are simulated. No real charge was made.', 'Notes & preferences':'0 → 1.5 low–mid fade · 5 cm textured top.', 'Photos':'No customer photos are available in this demo.', 'Communication':'No real messages are sent from the demo.'}[n.textContent]||'Preview feature.')+'</p>');n.onkeydown=e=>{if(e.key==='Enter')n.click()};});
 $$('#moduleContent .core-links span').forEach(n=>{n.setAttribute('role','button');n.tabIndex=0;n.onclick=()=>{if(n.textContent==='Customers')renderModule('customers');else if(!ownerDemoMode&&ownerSetup)openLiveSetup();else openDrawer('<span class="drawer-kicker">PREVIEW</span><h2>'+escLive(n.textContent)+'</h2><p>Live staff, services and working hours are available under Settings after owner sign-in.</p><button class="secondary" data-go="settings">Open settings</button>');};n.onkeydown=e=>{if(e.key==='Enter')n.click()};});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('.head-actions .search')?.click();}});

document.addEventListener("keydown",e=>{const d=$("#drawer");if(!d||d.classList.contains("hidden")||e.key!=="Tab")return;const a=[...d.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]')];const first=a[0],last=a[a.length-1];if(!first)return;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});

// Real owner views never fall back to simulated business metrics or actions.
let liveCalendarCache={key:null,rows:null,error:null},liveCalendarSequence=0;
let liveCalendarView='day',liveCalendarDate=null,liveCalendarStaff='';
function ownerGerman(){return new URLSearchParams(location.search).get('lang')==='de';}
function exactOwnerMoney(cents){
 if(typeof cents!=='bigint'){
  if(!Number.isSafeInteger(cents))return '—';
  cents=BigInt(cents);
 }
 if(cents<0n)return '—';
 const fmt=new Intl.NumberFormat(ownerGerman()?'de-AT':'en-GB',{style:'currency',currency:ownerDashboardData?.business?.currency||'EUR',minimumFractionDigits:2,maximumFractionDigits:2});
 return fmt.formatToParts(cents/100n).map(p=>p.type==='fraction'?String(cents%100n).padStart(2,'0'):p.value).join('');
}
function purchaseReview(materials){
 const de=ownerGerman(),t=(en,german)=>de?german:en;
 const groups=new Map(),items=new Set();
 let total=0n,stock=0n,missing=0;
 for(const m of materials){
  if(!m.id||items.has(m.id)||!Number.isSafeInteger(m.cost)||m.cost<0||!Number.isSafeInteger(m.value)||m.value<0||
     !Number.isFinite(m.suggested)||m.suggested<0||!/^\d+(?:\.\d{1,3})?$/.test(String(m.suggested))||
     !Number.isSafeInteger(m.days)||m.days<0||typeof m.supplier!=='string'){
    return '<p role="status">'+t('Check stock and cost data before estimating.','Prüfe Bestand und Kosten vor der Schätzung.')+'</p>';
  }
  items.add(m.id);stock+=BigInt(m.value);
  if(!m.suggested)continue;
  const [whole,fraction='']=String(m.suggested).split('.');
  const units=BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'));
  const line=(units*BigInt(m.cost)+500n)/1000n;
  const g=groups.get(m.supplier)||{count:0,days:0,cents:0n,pending:0};
  g.count++;g.days=Math.max(g.days,m.days);g.cents+=line;total+=line;
  if(!m.cost)missing++;
  if(m.order)g.pending++;
  groups.set(m.supplier,g);
 }
 const price=n=>escLive(exactOwnerMoney(n));
 const rows=[...groups].sort((a,b)=>b[1].days-a[1].days||a[0].localeCompare(b[0]));
 return '<h3>'+t('Purchasing outlook','Einkaufsvorschau')+'</h3><p>'+
  t('Standard stock value','Bestandswert zu Standardkosten')+' · '+price(stock)+' · '+
  t('Additional estimated cost','Geschätzter Zusatzbedarf')+' '+price(total)+' · '+t('Zero-cost lines to check','Positionen ohne Kosten prüfen')+' '+missing+'</p><p>'+
  t('Grouped by supplier name. Based on 30-day usage, target and lead time, after open orders. Rounded per item. No purchase placed.',
    'Nach Lieferantenname gruppiert. Grundlage sind 30 Tage Verbrauch, Zielbestand und Lieferzeit abzüglich offener Bestellungen. Je Artikel gerundet. Keine Bestellung ausgelöst.')+'</p>'+
  rows.map(([name,g])=>'<p>'+escLive(name)+' · '+g.count+t(' items',' Artikel')+' · '+t('up to ','bis zu ')+g.days+t(' days',' Tage')+' · '+price(g.cents)+' · '+g.pending+t(' with an open order',' mit offener Bestellung')+'</p>').join('');
}
function planningPanel(id,d){
 const de=ownerGerman();
 const metrics=KavelyqProduct.insights(d.bookings||[],ownerCrm||[]);
 const service=(d.services||[]).find(s=>Number(s.price_cents)>0);
 const value=metrics.bookedCents/100;
 const label=service?escLive(service.name):'Enter a service price';
 const price=service?Number(service.price_cents)/100:0;
 const fields=de?{
  goals:['Ziel für kommende Buchungen','Zielbetrag','Durchschnittlicher Preis pro Zusatztermin',0,price],
  simulator:['Buchungsszenario','Zusätzliche Termine','Preis pro Termin',1,price],
  inventory:['Bestand auffüllen','Aktueller Bestand','Zielbestand',0,0]
 }[id]:{
  goals:['Target for upcoming bookings','Target value','Average additional service price',0,price],
  simulator:['Booking scenario','Additional appointments','Price per appointment',1,price],
  inventory:['Stock replenishment','Units on hand','Target units',0,0]
 }[id];
 const field=(title,n,index)=>'<label>'+title+'<input required type="number" min="0" max="10000000" step="'+(id==='inventory'?0.001:(id==='simulator'&&!index)?1:0.01)+'" value="'+n+'"></label>';
 if(de)return '<section class="panel pilot-tool" lang="de-AT"><h2>'+fields[0]+'</h2><p>Speichere deine Eingaben unten. Beim Seitenwechsel gehen ungespeicherte Eingaben verloren.</p>'+
 (id==='inventory'?'<p>Ein Artikel pro Berechnung. Es wird nichts bestellt.</p>':'<p>Kommende Buchungen mit Preis · '+escLive(exactOwnerMoney(metrics.bookedCents))+' · Fehlende Preise · '+Number(metrics.missingPrices)+'. Vor Kosten und bei vollständiger Teilnahme.</p>')+
 field(fields[1],fields[3],0)+field(fields[2],fields[4],1)+'<output aria-live="polite"></output></section>';
 return '<section class="panel pilot-tool"><h2>'+fields[0]+'</h2><p>Save below to keep your inputs. Unsaved changes clear on navigation.</p>'+
 (id==='inventory'?'<p>Calculate one item at a time. No purchase will be placed.</p>':'<p>Known upcoming value: '+escLive(money(value))+'. Missing prices: '+Number(metrics.missingPrices)+'. Starting price: '+label+'. Assumes attendance, before costs.</p>')+
 field(fields[1],fields[3],0)+field(fields[2],fields[4],1)+'<output aria-live="polite"></output></section>';
}
function bindPlanningPanel(){
 const panel=$('.pilot-tool');if(!panel)return;
 const [a,b]=Array.from(panel.querySelectorAll('input'));
 const id=state.module;
 const value=KavelyqProduct.insights(ownerDashboardData.bookings||[],ownerCrm||[]).bookedCents;
 const update=()=>{
  const x=a.valueAsNumber,y=b.valueAsNumber;
  const amount=Math.round(x*100),price=Math.round(y*100);
  const out=panel.querySelector('output'),de=ownerGerman(),t=(en,german)=>de?german:en;
  if(!a.validity.valid||!b.validity.valid||!Number.isSafeInteger(price)||!Number.isSafeInteger(amount)){
   out.textContent=t('Enter valid non-negative values.','Gib gültige, nicht negative Werte ein.');return;
  }
  if(id==='inventory'){
   const needed=Math.max(0,Math.round(y*1000)-Math.round(x*1000))/1000;
   out.textContent=t('Units to replenish: ','Nachzubestellende Menge · ')+(de?needed.toLocaleString('de-AT'):needed);return;
  }
  if(!price){out.textContent=t('Enter a positive service price.','Gib einen positiven Preis ein.');return;}
  if(!Number.isSafeInteger(value)||value<0){out.textContent=t('Review booking totals.','Buchungssummen prüfen.');return;}
  if(id==='goals'){
   out.textContent=t('Additional appointments needed: ','Benötigte Zusatztermine · ')+Math.ceil(Math.max(0,amount-value)/price);return;
  }
  if(!Number.isSafeInteger(x)){out.textContent=t('Enter a whole number.','Gib eine ganze Zahl ein.');return;}
  const extra=BigInt(x)*BigInt(price);
  out.textContent=t('Additional value: ','Zusätzlicher Wert · ')+exactOwnerMoney(extra)+t(' · Scenario total: ',' · Gesamtwert · ')+exactOwnerMoney(BigInt(value)+extra);
 };
 panel.oninput=update;update();
}
async function renderOperations(host,kind,items,active,reload){
 const status=host.querySelector('[role=status]');
 let data;
 try{data=await ownerRpc('owner_operations',{p:{}});if(data.business!==ownerDashboardData?.business.id)throw Error();}
 catch{if(active()&&host.isConnected)status.textContent='Operations unavailable. Check access and database version.';return;}
 if(!active()||!host.isConnected)return;
 const opts=rows=>rows.map(r=>'<option value="'+escLive(r.id)+'">'+escLive(r.name||r.label)+'</option>').join('');
 const local=(d,site)=>escLive(new Date(d).toLocaleString('en-GB',{timeZone:data.clocks?.[site]||data.zone}));
 const send=(op,label)=>'<button type="submit" class="secondary" value="'+op+'">'+label+'</button>';
 const select=(label,key,rows)=>'<label>'+label+'<select required name="'+key+'">'+opts(rows)+'</select></label>';
 const sites=items.filter(x=>x.kind==='locations').map(x=>({...x,label:x.label+(data.clocks?.[x.id]?' · '+data.clocks[x.id]:'')})),stock=items.filter(x=>x.kind==='inventory');
 let html='';
 if(kind==='locations'){
  html='<h3>Site calendar · '+escLive(data.zone)+'</h3><p>Shifts assign whole appointments. Unassigned hours remain at the main salon.</p>';
  if(data.owner&&data.clocks&&sites.length)html+='<p>Enter shifts and repeats in the selected site’s local time. Repeated or skipped clock times are rejected. Remove future shifts before changing a zone.</p>'+sites.map(x=>'<form><input type="hidden" name="id" value="'+escLive(x.id)+'"><label>'+escLive(x.label)+' · IANA time zone<input required name="zone" maxlength="64" value="'+escLive(data.clocks[x.id]||data.zone)+'" placeholder="Europe/Vienna"></label>'+send('site_zone','Save time zone')+'</form>').join('');
  if(data.owner&&sites.length&&data.staff.length)html+='<form>'+select('Location','id',sites)+select('Team member','staff',data.staff)+'<label>Starts<input name="start" type="datetime-local" required></label><label>Ends<input name="end" type="datetime-local" required></label>'+send('shift','Schedule shift')+'</form>';
  if(data.owner&&sites.length&&data.members?.length){
   html+='<h4>Read-only staff access</h4><p>Staff can see team shifts at assigned sites. Verify the account reference before granting access.</p>'+
    data.members.map(member=>'<form><p>'+escLive(member.id)+'</p><input type="hidden" name="staff" value="'+escLive(member.id)+'">'+select('Site access','id',sites.map(x=>({...x,label:x.label+(member.sites.includes(x.id)?' · allowed':' · hidden')})))+send('allow','Grant schedule access')+send('deny','Revoke schedule access')+'</form>').join('');
  }
  html+='<label>Show location<select id="calendarSite"><option value="">All sites</option>'+opts(sites)+'</select></label>'+
   data.shifts.map(h=>'<div data-shift-site="'+escLive(h.site)+'"><h4>'+escLive(h.label)+' · '+escLive(h.display_name)+' · '+escLive(data.clocks?.[h.site]||data.zone)+'</h4><p>'+local(h.begins,h.site)+' – '+local(h.finishes,h.site)+'</p>'+
   h.slots.map(x=>'<p>'+local(x.start,h.site)+' – '+local(x.end,h.site)+' · '+escLive(x.status)+'</p>').join('')+
   (data.owner&&!h.slots.length&&new Date(h.begins)>new Date()?'<form><input type="hidden" name="id" value="'+escLive(h.id)+'">'+send('remove','Remove shift')+'</form>':'')+'</div>').join('');
 }else{
  html='<h3>Suppliers and materials</h3>'+(data.owner?'<form><label>Supplier name<input name="name" maxlength="80" required></label>'+send('supplier','Add supplier')+'</form>':'');
  if(stock.length){
   const fields=select('Material','id',stock.map(r=>({...r,label:r.label+' · '+(sites.find(s=>s.id===r.location)?.label||'Main salon')})))+'<label>Units<input required type="number" step="0.001" min="0.001" max="1000000000" name="quantity"></label>';
   if(data.owner&&stock.length>1)html+='<form>'+fields+select('Destination · same material at a different site','destination',stock.map(r=>({...r,label:r.label+' · '+(sites.find(s=>s.id===r.location)?.label||'Main salon')})))+send('transfer','Transfer stock')+'</form>';
   if(data.vendors.length)html+='<form>'+fields+select('Supplier','vendor',data.vendors)+send('receive','Receive stock')+'</form>';
   html+='<form>'+fields+'<label>Completed booking reference<input required name="booking" maxlength="36"></label>'+send('consume','Record consumption')+'</form>';
  }
  html+='<h3>Latest movements</h3>'+data.movements.map(x=>'<p>'+local(x.created)+' · '+escLive(x.label)+' · '+escLive(x.kind)+' '+escLive(x.vendor||'')+' · '+Number(x.delta)+' → '+Number(x.balance)+'</p>').join('');
 }
 if(data.owner){
  try{
   const plus=await ownerRpc('owner_supply',{p:{}});
   if(!active()||!host.isConnected||plus.business!==data.business)return;
   const field=(title,key,type='text',attrs='')=>'<label>'+title+'<input required name="'+key+'" type="'+type+'" '+attrs+'></label>';
   const qty=field('Units','quantity','number','min="0.001" step="0.001" max="1000000000"');
   const option=(id,name)=>({id,name});
   if(kind==='locations'&&sites.length){
    html+='<h3>Capacity · last 30 days</h3>'+plus.sites.map(s=>'<p>'+escLive(s.label)+' · '+(s.seats??'Uncapped')+' chairs · '+s.report.completed+' completions / '+s.report.total+' records · '+escLive(money(s.report.cents/100))+'</p>').join('')+
    '<form>'+select('Location','id',sites)+field('Concurrent shifts (chairs)','seats','number','min="1" max="500"')+send('seats','Save capacity')+'</form>';
    if(data.staff.length)html+='<form>'+select('Location','id',sites)+select('Team member','staff',data.staff)+field('First start','start','datetime-local')+field('First end','end','datetime-local')+field('Weeks including first','weeks','number','min="1" max="26"')+send('weekly','Schedule weekly')+'</form>';
   }
   if(kind==='inventory'&&data.vendors.length){
    const vendors=select('Supplier','vendor',data.vendors);
    html+='<h3>Procurement · internal records only</h3><form>'+vendors+field('Business contact','contact','text','maxlength="160"')+field('Lead time in days','days','number','min="0" max="365"')+send('details','Update supplier')+'</form>';
    const inventory=stock.map(r=>option(r.id,r.label+' · '+(sites.find(s=>s.id===r.location)?.label||'Main salon')));
    if(stock.length)html+='<form>'+select('Material','id',inventory)+vendors+field('Permanent SKU','sku','text','maxlength="48"')+select('Unit','unit',['pcs','ml','g','kg','l'].map(u=>option(u,u)))+field('Standard cost per unit in cents','cost','number','min="0" max="100000000"')+send('material','Save material details')+'</form>';
    html+=purchaseReview(plus.materials);
    for(const m of plus.materials){
     const hidden='<input type="hidden" name="id" value="'+escLive(m.id)+'">';
     html+='<h4>'+escLive(inventory.find(i=>i.id===m.id)?.name||m.label)+' · '+escLive(m.sku)+'</h4><p>'+escLive(m.supplier)+' · '+escLive(m.contact||'')+' · '+m.days+' days · '+escLive(exactOwnerMoney(m.value))+' · suggested order based on 30-day usage and target: '+m.suggested+' '+escLive(m.unit)+'</p>'+
      (m.order?'<form>'+hidden+'<input type="hidden" name="order" value="'+escLive(m.order)+'"><p>Open order · '+m.ordered+' '+escLive(m.unit)+'</p>'+send('accept','Receive order')+send('void','Void order')+'</form>':'<form>'+hidden+qty+send('order','Record purchase order')+'</form>')+
      m.recipes.map(r=>'<p>'+escLive(r.service)+' · '+r.units+' '+escLive(m.unit)+'</p>').join('')+
      (plus.services.length?'<form>'+hidden+select('Service','service',plus.services)+field('Units on completion · zero removes recipe','quantity','number','min="0" step="0.001"')+send('recipe','Save recipe')+'</form>':'');
    }
   }
  }catch{html+='<p>Advanced settings unavailable. Existing records remain accessible.</p>';}
 }
 host.insertAdjacentHTML('beforeend',html);status.textContent='';
 const filter=host.querySelector('#calendarSite');
 if(filter)filter.onchange=()=>host.querySelectorAll('[data-shift-site]').forEach(el=>el.hidden=!!filter.value&&el.dataset.shiftSite!==filter.value);
 let saving=false;
 host.onsubmit=async e=>{
  e.preventDefault();if(!active()||saving)return;
  const p=Object.fromEntries(new FormData(e.target));p.op=e.submitter?.value||e.target.querySelector('button').value;
  p.targetVersion=stock.find(r=>r.id===p.destination)?.version;p.version=(p.op==='site_zone'?sites:stock).find(r=>r.id===p.id)?.version;
  saving=true;status.textContent='Saving…';
  try{await ownerRpc(['weekly','seats','details','material','order','accept','void','recipe'].includes(p.op)?'owner_supply':'owner_operations',{p});if(active()&&host.isConnected)await reload();}
  catch{status.textContent='Not confirmed. Check availability, permissions, stock and booking reference. Reload before retrying.';}
  finally{saving=false;}
 };
}
function withdrawalText(r){
 return ['Eingangsbestätigung / Withdrawal receipt','Hiermit widerrufe ich den Vertrag. / I withdraw from the contract.', 'Name: '+r.name,'Vertrag / Contract: '+r.booking,'Bestätigung an / Send receipt to: '+r.email,'Eingang / Received: '+r.received].join('\n');
}
function openCustomerAccount(){
 const de=state.guestLang==='DE',t=(en,german)=>de?german:en;
 openDrawer('<h2>'+t('Customer account','Kundenkonto')+'</h2><p>'+
  t('Enter the one-time code after identity verification. Codes expire in five minutes.','Gib nach der Identitätsprüfung den Einmalcode ein. Er gilt fünf Minuten.')+
  '</p><form id="accountLogin" data-private-balances><label>'+t('Single-use code','Einmalcode')+
  '<input required name="code" type="password" maxlength="36" minlength="36" autocomplete="one-time-code" spellcheck="false"></label>'+
  '<button class="primary" value="login">'+t('Sign in','Anmelden')+'</button>'+
  '<p>'+t('Recovery closes all account sessions. It does not cancel appointments.','Die Wiederherstellung beendet alle Kontositzungen. Termine bleiben bestehen.')+
  '</p><button class="secondary" value="recover">'+t('Use recovery code','Wiederherstellungscode verwenden')+'</button><output role="status"></output></form>');
 const form=$('#accountLogin'),out=form.querySelector('output'),revision=drawerRevision;
 let generation=0;
 form.clearBalances=()=>{generation++;form.reset();out.textContent='';};
 form.onsubmit=async e=>{
  e.preventDefault();
  if(document.hidden||revision!==drawerRevision||form.hasAttribute('aria-busy'))return;
  const op=e.submitter?.value==='recover'?'recover':'login',code=form.elements.code.value.trim();
  form.reset();
  const failure=t('Access not confirmed. Check the code or contact the salon.','Zugang nicht bestätigt. Prüfe den Code oder kontaktiere den Salon.');
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(code)){out.textContent=failure;return;}
  if(op==='recover'&&!confirm(t('End all other account sessions?','Alle anderen Kontositzungen beenden?')))return;
  const request=++generation,started=Date.now();
  const current=()=>request===generation&&revision===drawerRevision&&form.isConnected&&!document.hidden;
  form.setAttribute('aria-busy','true');out.textContent=t('Checking…','Prüfung läuft…');
  try{
   const key=await supabaseRpc('customer_access',{p:{op,code,salon:BOOKING_BUSINESS}});
   if(typeof key!=='string'||!key)throw Error();
   if(current())await customerHistory(key,started,true);
   else void supabaseRpc('customer_access',{p:{op:'logout',key}}).catch(()=>{});
  }catch{if(current())out.textContent=failure;}finally{form.removeAttribute('aria-busy');}
 };
}
function sessionControls(call,current,end,t,de){
 const devices=$('#accountDevices'),list=devices.querySelector('section'),message=devices.querySelector('output');
 let request=0;
 const show=async(action)=>{
  if(!current())return;
  const seq=++request;
  list.replaceChildren();message.textContent=t('Checking…','Prüfung läuft…');
  try{
   if(action&&await call(action)!==true)throw Error();
   if(!current()||seq!==request)return;
   if(action?.op==='logout_all'){end();return;}
   const rows=await call({op:'devices'});
   if(!current()||seq!==request)return;
   if(!Array.isArray(rows)||rows.length>5||!rows.some(r=>r.current===true))throw Error();
   message.textContent='';
   for(const r of rows){
    const row=document.createElement('p');
    row.textContent=new Date(r.created).toLocaleString(de?'de-AT':'en-GB')+' · ';
    if(r.current)row.append(t('Current session','Aktuelle Sitzung'));
    else{
     const remove=document.createElement('button');remove.className='secondary';
     remove.textContent=t('End session','Sitzung beenden');
     remove.onclick=()=>show({op:'revoke_device',id:r.id});row.append(remove);
    }
    list.append(row);
   }
  }catch{if(current()&&seq===request)message.textContent=t('Not confirmed. Check active sessions again.','Nicht bestätigt. Prüfe die Sitzungen erneut.');}
 };
 devices.querySelector('[data-list]').onclick=()=>show();
 devices.querySelector('[data-end]').onclick=()=>{
  if(confirm(t('Sign out all account sessions?','Alle Kontositzungen beenden?')))void show({op:'logout_all'});
 };
}
async function customerHistory(key,started=Date.now(),account=false){
 const de=state.guestLang==='DE',t=(en,german)=>de?german:en;
 const label=v=>de?({completed:'Abgeschlossen',cancelled:'Storniert',confirmed:'Bestätigt',no_show:'Nicht erschienen',gift:'Gutschein',membership:'Mitgliedschaft',package:'Paket',points:'Punkte'})[v]||v:v;
 openDrawer('<h2>'+t('My appointments','Meine Termine')+'</h2><p>'+t('Private session · up to ten minutes. Switching away signs you out. Gift amounts use cents. A request requires salon approval.','Private Sitzung · bis zu zehn Minuten. Beim Wechsel der App wirst du abgemeldet. Gutscheine in Cent. Der Salon muss Anfragen bestätigen.')+'</p><button class="secondary" id="endHistory">'+t('Sign out','Abmelden')+'</button>'+
 (account?'<div id="accountDevices"><button data-list class="secondary">'+t('Active sessions','Aktive Sitzungen')+'</button><button data-end class="secondary">'+t('Sign out everywhere','Überall abmelden')+'</button><output role="status"></output><section></section></div>':'')+
 '<p role="status" id="historyState"></p><section id="historyRows"></section>');
 const revision=drawerRevision,box=$('#historyRows'),status=$('#historyState');
 const expires=started+600000;
 const current=()=>{
  if(!key||revision!==drawerRevision)return false;
  if(Date.now()>=expires||document.hidden){end();return false;}
  return true;
 };
 const call=p=>supabaseRpc('customer_access',{p:{...p,key}});
 const end=()=>{
  if(!key)return;
  void call({op:'logout'}).catch(()=>{});
  window.removeEventListener('pagehide',end);
  document.removeEventListener('visibilitychange',current);
  key=null;$('#accountDevices')?.replaceChildren();box.replaceChildren();status.textContent=t('Session closed.','Sitzung beendet.');clearTimeout(timer);
  if(revision===drawerRevision)closeDrawer();
 };
 const timer=setTimeout(end,Math.max(0,expires-Date.now()));
 document.addEventListener('visibilitychange',current);
 window.addEventListener('pagehide',end,{once:true});
 $('#endHistory').onclick=end;
 box.endSession=end;
 $('#endHistory').focus();
 if(account)sessionControls(call,current,end,t,de);
 let historyPage=0;
 async function page(cursor={}){
  if(!current())return;
  const request=++historyPage;
  status.textContent=t('Loading…','Wird geladen…');
  try{
   const {rows,credits}=await call({op:'history',...cursor});
   if(!current()||request!==historyPage)return;
   box.replaceChildren();status.textContent=rows.length?'':t('No appointments.','Keine Termine.');
   const wallet=document.createElement('section'),title=document.createElement('h3');
   title.textContent=t('Active benefits','Aktive Guthaben');wallet.append(title);
   const summary=document.createElement('p');
   summary.textContent=credits.length?t('Up to 100 active balances, earliest expiry first.','Bis zu 100 aktive Guthaben nach Ablaufdatum.'):t('No active benefits.','Keine aktiven Guthaben.');
   wallet.append(summary);
   for(const credit of credits){
    const entry=document.createElement('p');
    entry.textContent=label(credit.kind)+' · '+(credit.kind==='gift'?credit.balance+t(' cents',' Cent'):credit.balance)+' · '+credit.expires;
    wallet.append(entry);
   }
   box.append(wallet);
   for(const row of rows.slice(0,20)){
    const article=document.createElement('article');
    const date=new Date(row.starts_at).toLocaleString(de?'de-AT':'en-GB',{timeZone:row.zone});
    article.textContent=date+' · '+row.zone+' · '+row.name+' · '+label(row.status);
    box.append(article);
    if(row.status!=='completed'||!credits.length)continue;
    const f=document.createElement('form');
    f.innerHTML='<label>'+t('Benefit','Guthaben')+'<select name="credit"></select></label><label>'+t('Units or gift cents','Einheiten oder Cent')+'<input type="number" name="units" required min="1" value="1"></label><button class="secondary">'+t('Request redemption','Einlösung anfragen')+'</button><output></output>';
    const sel=f.elements.credit,button=f.querySelector('button'),out=f.querySelector('output');
    credits.forEach((c,i)=>sel.add(new Option(label(c.kind)+' · '+c.balance+' · '+c.expires,String(i))));
    sel.onchange=()=>{const c=credits[sel.selectedIndex];f.elements.units.max=['package','membership'].includes(c.kind)?1:c.balance;};
    sel.onchange();
    f.onsubmit=async e=>{
     e.preventDefault();if(!current()||button.disabled)return;
     const c=credits[sel.selectedIndex];button.disabled=true;
     try{
      if(await call({op:'request',booking:row.id,benefit:c.id,version:c.version,units:Number(f.elements.units.value)})!==true)throw Error();
      out.textContent=t('Awaiting salon approval. No balance deducted.','Bestätigung ausstehend. Kein Guthaben abgezogen.');
     }catch{out.textContent=t('Not confirmed. Check eligibility or a pending request.','Nicht bestätigt. Prüfe die Bedingungen und offene Anfragen.');button.disabled=false;}
    };
    article.append(f);
   }
   if(rows.length>20){
    const more=document.createElement('button');more.className='secondary';more.textContent=t('Older appointments','Ältere Termine');
    more.onclick=()=>{more.disabled=true;void page({before:rows[19].starts_at,last:rows[19].id});};box.append(more);
   }
   if(cursor.last){
    const latest=document.createElement('button');latest.textContent=t('Latest appointments','Neueste Termine');latest.onclick=()=>page();box.append(latest);
   }
  }catch{if(current()&&request===historyPage){box.replaceChildren();status.textContent=t('History unavailable. Verify access again.','Verlauf nicht verfügbar. Bitte erneut anmelden.');}}
 }
 await page();
}
function clearPrivateBalances(){
 document.querySelectorAll('form[data-private-balances]').forEach(form=>form.clearBalances?.());
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPrivateBalances();});
window.addEventListener('pagehide',clearPrivateBalances);
function benefitPortal(parent,token,completed){
 const form=document.createElement('form');
 form.innerHTML='<label>Private code from your salon<input required autocomplete="off" name="code" maxlength="36" minlength="36"></label><button class="secondary" value="balances">View balances</button><button class="secondary" value="open">History and redemption requests</button><button class="secondary" value="unsubscribe">Stop marketing and view balances</button>'+(completed?'<button class="secondary" value="appeal" formnovalidate>Request another review of a hidden rating</button>':'')+'<p role="status"></p>';
 form.dataset.privateBalances='true';
 parent.append(form);
 let generation=0,timer;
 form.clearBalances=()=>{
  generation++;clearTimeout(timer);form.reset();status.textContent='';
 };
 const status=form.querySelector('p');
 form.onsubmit=async e=>{
  e.preventDefault();if(form.hasAttribute('aria-busy'))return;
  if(document.hidden||!form.isConnected)return;
  clearTimeout(timer);
  const request=++generation,revision=drawerRevision;
  const current=()=>request===generation&&revision===drawerRevision&&form.isConnected&&!document.hidden;
  timer=setTimeout(form.clearBalances,600000);
  const op=e.submitter?.value||'balances',code=form.elements.code.value.trim();
  form.setAttribute('aria-busy','true');status.textContent='Checking…';form.reset();
  try{
   if(op==='open'){
    const started=Date.now(),key=await supabaseRpc('customer_access',{p:{op,token,code}});
    if(typeof key!=='string'||!key)throw Error();
    if(current())await customerHistory(key,started);
    else void supabaseRpc('customer_access',{p:{op:'logout',key}}).catch(()=>{});
    return;
   }
   const result=await supabaseRpc('portal_guest',{p_token:token,p:op==='appeal'?{op}:{op,code}});
   if(!current())return;
   status.textContent=op==='appeal'?(result?'Appeal submitted.':'No eligible rating.'):(op==='unsubscribe'?'Marketing stopped. ':'')+(result.map(r=>r.kind+' · '+(r.kind==='gift'?money(r.balance/100):r.balance)+' · '+r.expires).join(' / ')||'No active benefits.');
  }catch{if(current())status.textContent='Not confirmed. Check your link and request a fresh code from the salon.';}
  finally{form.removeAttribute('aria-busy');}
 };
}
async function guestRights(token,booking){
 const parent=$('#guestManageDate')?.parentElement?.parentElement;
 if(!parent)return;
 benefitPortal(parent,token,booking.status==='completed');
 if(booking.status==='completed'){
  const f=document.createElement('form');
  f.innerHTML='<label>Stars (1–5)<input type="number" min="1" max="5" required name="stars"></label><label>Public review after moderation. Omit personal information.<textarea name="note" maxlength="400" required></textarea></label><button class="secondary">Submit review</button><p role="status"></p>';
  parent.append(f);
  f.onsubmit=async e=>{e.preventDefault();const button=f.querySelector('button'),msg=f.querySelector('p');button.disabled=true;
   try{msg.textContent=await supabaseRpc('submit_review',{p_token:token,p_stars:Number(f.elements.stars.value),p_note:f.elements.note.value})?'Awaiting moderation.':'Unavailable or already reviewed.';}
   catch{msg.textContent='Review not confirmed.';button.disabled=false;}};
 }
 let rights;
 try{rights=await supabaseRpc('booking_rights',{p_token:token});}catch{return;}
 if(!parent.isConnected||state.guestManageToken!==token)return;
 if(rights?.strict&&!booking.within_policy){
  const cancel=parent.querySelector('[data-action="guest-self-cancel"]');if(cancel){cancel.dataset.policyLocked='true';cancel.disabled=true;cancel.textContent=guestText('Cancellation window closed · Contact salon','Stornofrist abgelaufen · Salon kontaktieren');}
 }
 if(!rights?.withdrawal&&!rights?.received)return;
 const box=document.createElement('section');parent.append(box);
 const receipt=x=>{const body=x.name?withdrawalText(x):'Vertrag widerrufen / Withdrawal submitted · '+booking.booking_id+' · Eingang / Received · '+x.received;
 box.textContent=body+' · Electronic acknowledgement pending. Contact the salon if missing. ';
 const link=document.createElement('a');link.textContent='Beleg speichern / Save receipt';link.download='withdrawal.txt';link.href='data:text/plain;charset=utf-8,'+encodeURIComponent(body);box.append(link);};
 if(rights.received)return receipt(rights);
 box.innerHTML='<button class="secondary" type="button">Vertrag widerrufen / Withdraw from contract</button>';
 box.querySelector('button').onclick=()=>{
  box.innerHTML='<form><h3>Vertrag widerrufen</h3><p>'+escLive(booking.booking_id)+'</p><label>Name<input name="name" required minlength="2" maxlength="120"></label><label>E-Mail für Bestätigung<input type="email" name="email" required maxlength="254"></label><button class="primary" type="submit">Widerruf bestätigen</button><p role="status"></p></form>';
  box.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const f=e.target,b=f.querySelector('button');if(b.disabled)return;b.disabled=true;
   try{const x=await supabaseRpc('booking_rights',{p_token:token,p_name:f.elements.namedItem('name').value,p_email:f.elements.namedItem('email').value,p_confirm:true});if(!x?.received)throw Error();receipt({...x,name:f.elements.namedItem("name").value,email:f.elements.namedItem("email").value,booking:booking.booking_id});}
   catch{b.disabled=false;f.querySelector('[role=status]').textContent='Eingang nicht bestätigt. Bitte Salon kontaktieren.';}
  };
 };
}
function savedPanel(){
 return '<section class="panel saved-plans"><h2>Workspace records</h2><p role="status">Loading…</p><div class="saved-body"></div></section>';
}
async function bindSavedPanel(){
 const panel=$('.saved-plans');if(!panel)return;
 const body=panel.querySelector('.saved-body'),notice=panel.querySelector('[role=status]');
 const kind=state.module,epoch=ownerSessionEpoch,business=ownerDashboardData.business.id;
 const active=()=>panel.isConnected&&epoch===ownerSessionEpoch&&!ownerDemoMode&&ownerDashboardData?.business.id===business;
 let busy=false;
 const button=(action,label)=>'<button type="button" class="secondary" data-record="'+action+'">'+label+'</button>';
 async function request(p={}){
  if(!active()||busy)return;
  busy=true;panel.setAttribute('aria-busy','true');
  try{
   if(p.op){
    notice.textContent='Saving…';
    await ownerRpc('owner_workspace',{p});
    if(!active())return;
   }
   const data=await ownerRpc('owner_workspace',{p:{}});
   if(!active())return;
   if(data.business!==business||!Array.isArray(data.items)||!Array.isArray(data.decisions))throw Error('Invalid response');
   notice.textContent=p.op?'Saved.':'';
   render(data);
  }catch{
   if(!active())return;
   notice.textContent='Could not verify the current record. Reload before retrying. Check permissions, duplicates and linked items.';
   body.innerHTML=button('reload','Reload workspace');
   body.querySelector('button').onclick=()=>request();
  }finally{busy=false;panel.removeAttribute('aria-busy');}
 }
 function render({items,decisions}){
  const sites=items.filter(i=>i.kind==='locations');
  if(['decisions','impact','grow','autopilot'].includes(kind)){
   const breakdown=kind!=='impact'?'':[...new Set(decisions.map(d=>d.kind))].map(k=>{
    const group=decisions.filter(d=>d.kind===k);
    const approved=group.filter(d=>d.status==='approved').length;
    const ran=group.filter(d=>d.executed).length;
    const linked=group.filter(d=>d.value!=null);
    return '<article><h3>'+escLive(k)+'</h3><p>'+group.length+' decisions · '+approved+' approved · '+ran+' executed · '+linked.length+' completed · '+escLive(money(linked.reduce((sum,d)=>sum+Number(d.value),0)/100))+'</p></article>';
   }).join('');
   const measured=decisions.filter(d=>d.value!=null);
   const completed=decisions.filter(d=>d.executed).length;
   const rate=completed?(100*measured.length/completed).toFixed(1)+'%':'No executions';
   body.innerHTML=breakdown+'<p>Execution to completion · '+rate+'</p><p>'+decisions.filter(d=>d.executed).length+' manually executed · '+measured.length+' linked completions · '+escLive(money(measured.reduce((sum,d)=>sum+Number(d.value),0)/100))+' recorded service value. This does not establish incremental revenue or payment.</p>'+
    decisions.map((d,i)=>'<article data-index="'+i+'"><h3>'+escLive(d.kind)+' · '+escLive(d.subject||'Unavailable')+' · '+escLive(d.id.slice(0,8))+'</h3><p>'+escLive(d.status)+(d.executed?' · executed '+escLive(new Date(d.executed).toLocaleString()):'')+'</p>'+
    (kind==='impact'||d.status==='cancelled'?'':d.linked?'<p>Outcome recorded</p>':d.executed?
    '<label>Completed booking reference<input placeholder="Booking UUID"></label>'+button('link','Link completed booking'):
    (d.status==='prepared'?button('approve','Approve internal decision'):button('execute','Record manual execution'))+button('cancel','Cancel decision'))+'</article>').join('');
   body.onclick=e=>{
    const b=e.target.closest('[data-record]');if(!b||busy||!active())return;
    const row=b.closest('article'),d=decisions[row.dataset.index],op=b.dataset.record;
    if(op==='approve'){
     busy=true;b.disabled=true;
     ownerRpc('owner_approve_business_action',{p_id:d.id}).then(()=>{busy=false;return request();}).catch(()=>{busy=false;b.disabled=false;notice.textContent='Approval failed. Check permission and consent.';});
     return;
    }
    const booking=row.querySelector('input')?.value.trim();
    if(op==='link'&&!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(booking||'')){notice.textContent='Enter a valid booking reference.';return;}
    if(confirm(op==='execute'?'Confirm you already performed this action manually with permission. No message will be sent.':op==='cancel'?'Cancel this decision?':'Confirm this related booking. Each completion can be counted once.'))request({op,id:d.id,booking});
   };
   return;
  }
  const rows=items.filter(i=>i.kind===kind);
  const inputs=[...document.querySelectorAll('.pilot-tool input')];
  const unitA=kind==='goals'?100:1,unitB=kind==='inventory'?1:100;
  const siteName=r=>sites.find(s=>s.id===r.location)?.label||'Current salon';
  const known=KavelyqProduct.insights(ownerDashboardData.bookings||[],ownerCrm||[]).bookedCents;
  const describe=r=>kind==='locations'?'Salon location':kind==='inventory'?r.amount+' on hand · target '+r.target+' · order '+Number(Math.max(0,r.target-r.amount).toFixed(3)):
   kind==='goals'?'Target '+money(r.amount/100)+' · remaining '+money(Math.max(0,r.amount-known)/100)+' · appointments needed '+Math.ceil(Math.max(0,r.amount-known)/r.target):r.amount+' appointments · '+(Number.isSafeInteger(r.amount)&&Number.isSafeInteger(r.target)?exactOwnerMoney(BigInt(r.amount)*BigInt(r.target)):'—');
  body.innerHTML='<p>'+(kind==='locations'?'Assign staff shifts below. Owner and manager access remains salon-wide.':'Set the values above, then save a named record. Goals use salon-wide bookings.')+'</p>'+
   '<label>Record name<input id="recordName" maxlength="80" autocomplete="off"></label>'+
   (['inventory','simulator'].includes(kind)?'<label>Location<select id="recordSite"><option value="">Current salon</option>'+sites.map(s=>'<option value="'+escLive(s.id)+'">'+escLive(s.label)+'</option>').join('')+'</select></label>':'')+
   button('save','Save record')+button('new','New record')+
   rows.map((r,i)=>'<article data-index="'+i+'"><h3>'+escLive(r.label)+'</h3><p>'+escLive(describe(r))+(kind==='locations'?'':' · '+escLive(siteName(r)))+'</p>'+button('edit','Edit')+button('archive','Archive')+'</article>').join('');
  if(['locations','inventory'].includes(kind)){
   const host=document.createElement('section');host.className='panel site-operations';host.innerHTML='<p role="status">Loading operations…</p>';
   body.append(host);void renderOperations(host,kind,items,active,request);
  }
  let editing=null;
  const name=body.querySelector('#recordName'),site=body.querySelector('#recordSite');
  body.onclick=e=>{
   const b=e.target.closest('[data-record]');if(!b||busy||!active())return;
   const op=b.dataset.record,row=rows[b.closest('article')?.dataset.index];
   if(op==='edit'||op==='new'){
    editing=row||null;name.value=row?.label||'';if(site)site.value=row?.location||'';
    if(row&&inputs.length){inputs[0].value=row.amount/unitA;inputs[1].value=row.target/unitB;inputs[0].dispatchEvent(new Event('input',{bubbles:true}));}
    name.focus();notice.textContent=row?'Editing saved record.':'Creating a new record.';return;
   }
   if(op==='archive'){if(confirm('Archive this record? Move linked records first.'))request({op,id:row.id,version:row.version});return;}
   if(!name.value.trim()||inputs.some(i=>!i.validity.valid)||(['goals','simulator'].includes(kind)&&!Number(inputs[1].value))){notice.textContent='Enter a name and valid amounts. Service price must be positive.';return;}
   request({op:'save',kind,label:name.value.trim(),location:site?.value||null,id:editing?.id,version:editing?.version,
    amount:kind==='inventory'?Number(inputs[0].value):Math.round(Number(inputs[0]?.value||0)*unitA),target:kind==='inventory'?Number(inputs[1].value):Math.round(Number(inputs[1]?.value||0)*unitB)});
  };
 }
 await request();
}
function sandboxPanel(){
 return '<section class="panel"><h2>Subscription sandbox</h2><p>Simulated EUR amounts. No tax invoice, payment or change to salon access.</p><button id="openSandbox" class="secondary">Review test subscription</button></section>';
}
async function inspectSandbox(){
 const epoch=ownerSessionEpoch,business=ownerDashboardData?.business.id;
 openDrawer('<h2>Subscription sandbox</h2><section id="testLedger"></section><p role="status" id="ledgerStatus"></p>');
 const revision=drawerRevision,box=$('#testLedger'),status=$('#ledgerStatus');
 const active=()=>epoch===ownerSessionEpoch&&revision===drawerRevision&&box.isConnected&&business===ownerDashboardData?.business.id;
 let busy=false;
 async function load(p={}){
  if(busy||!active())return;
  busy=true;status.textContent='Checking…';
  try{
   if(p.op)await ownerRpc('owner_sandbox',{p});
   if(!active())return;
   const d=await ownerRpc('owner_sandbox',{p:{}});
   if(!active()||d.business!==business||!d.sandbox)throw Error();
   const action=(op,title)=>'<button type="button" class="secondary" data-sim="'+op+'">'+title+'</button>';
   const latest=d.documents[0],expired=latest&&Date.parse(latest.through_date)<=Date.now();
   const plans=d.plans.filter(x=>x.code!==latest?.code||d.state!=='active');
   const choices='<label>Test plan<select id="simPlan">'+plans.map(x=>'<option value="'+escLive(x.code)+'">'+escLive(x.code)+' · EUR '+(x.monthly_cents/100).toFixed(2)+' · '+x.sites+' sites · '+x.seats+' seats</option>').join('')+'</select></label>';
   box.innerHTML='<p>Simulation only · '+escLive(d.state)+' · Test access '+(d.entitled?'yes':'no')+'</p>'+
    (['none','closed'].includes(d.state)?choices+action('start','Create test subscription'):
     d.state==='active'?(expired?action('renew','Prepare renewal'):choices+action('change','Replace plan now'))+action('cancel','End at period close'):
     d.state==='ending'?(expired?action('close','Record expiry'):action('resume','Resume subscription')):
     action('settle','Simulate settlement')+(d.state==='pending'?action('fail','Simulate payment failure'):'')+action('close','Close unpaid test'))+
    '<h3>Simulation records · not invoices</h3>'+d.documents.map((x,i)=>'<p>'+escLive(x.code)+' · '+escLive(x.event)+' · EUR '+(x.cents/100).toFixed(2)+' · '+escLive(x.effective)+' <a download="simulation-'+i+'.json" href="data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({simulation:true,currency:'EUR',record:x},null,2))+'">Save test record '+x.revision+'</a></p>').join('');
   box.onclick=e=>{const op=e.target.dataset.sim;if(op)void load({op,revision:d.revision,code:box.querySelector('select')?.value});};
   status.textContent='No live transaction.';
  }catch{if(active())status.textContent='Unavailable. Check account permissions and reload before retrying.';}
  finally{busy=false;}
 }
 await load();
}
function simulationPanel(){
 return '<section class="panel" id="simQueue"><h2>Automation preview</h2><p>Rebooking, waitlist, reminders and withdrawal receipt checks. Simulated only, no messages sent.</p><button class="secondary" data-task="read">Check queue</button><button class="secondary" data-task="due">Simulate due jobs</button><button class="secondary" data-task="retry">Simulate temporary failure</button><p role="status"></p></section>';
}
function bindSimulation(){
 const ledger=$('#openSandbox');if(ledger)ledger.onclick=inspectSandbox;
 const box=$('#simQueue');if(!box)return;
 let busy=false;const epoch=ownerSessionEpoch;
 for(const action of box.querySelectorAll('[data-task]'))action.onclick=async e=>{
  const task=e.currentTarget.dataset.task;if(!task||busy||epoch!==ownerSessionEpoch)return;
  busy=true;const status=box.querySelector('[role=status]');status.textContent='Checking…';
  try{
   const d=await ownerRpc('owner_simulation',{p_run:task!=='read',p_failure:task==='retry'});
   if(epoch!==ownerSessionEpoch||!box.isConnected||!d.simulation||d.business!==ownerDashboardData?.business.id)throw Error();
   status.textContent=d.rows.map(r=>r.kind+' · '+r.state+' × '+r.jobs+(r.next_run?' · '+r.next_run:'')).join(' / ')||'No scheduled simulations.';
  }catch{status.textContent='Simulation unavailable.';}finally{busy=false;}
 };
}
function liveWorkspace(id){
 const d=ownerDashboardData,zone=d.business.timezone||'Europe/Vienna';
 const head='<p class="demo-chip" role="status">LIVE WORKSPACE · Database records only · No payments or customer messages sent</p>';
 if(['goals','simulator','inventory'].includes(id))return head+planningPanel(id,d)+savedPanel();
 if(id==='live')return head+liveOwnerPanel()+'<button type="button" class="secondary" id="withdrawalInbox">Review statutory notices</button>'+'<button class="secondary" data-go="calendar">Full calendar</button><button class="secondary" id="deliveryStatus">Check delivery status</button>';
 if(id==='locations')return head+savedPanel()+'<section class="panel"><h2>'+escLive(d.business.name)+'</h2><p>Current salon · '+escLive(zone)+' · '+escLive(d.business.currency||'EUR')+'</p><button class="secondary" data-go="settings">Manage salon settings</button></section>'+liveIndustryPanel();
 if(id==='impact')return head+savedPanel()+livePerformancePanel()+'<p>Recorded outcomes only. No revenue is attributed to automated actions.</p>';
 if(['decisions','grow','autopilot','memory'].includes(id)){
  const copy={decisions:'Review prepared and approved decisions.',grow:'Review overdue visits and potential waitlist matches. Check consent before any outreach.',autopilot:'Manual review only. Approval records a decision without sending messages.',memory:'Open a customer record to review or edit service notes and return intervals.'};
  return head+(id==='autopilot'?simulationPanel():'')+(id==='memory'?liveCrmPanel():savedPanel())+'<section class="panel"><h2>'+escLive(titles[id][0])+'</h2><p>'+copy[id]+'</p>'+(id==='memory'?'':'<button class="secondary" id="intelligenceReview">Review queue and saved decisions</button>')+'<button class="secondary" data-go="customers">Customer records</button></section>';
 }
 if(id==='home'||id==='money')return head+liveSubscriptionPanel()+(id==='home'?liveIndustryPanel():sandboxPanel())+liveMetricsPanel()+liveOwnerPanel()+livePerformancePanel()+'<p>Completed appointment value is not proof of payment collection. Reports cover the records returned by the backend.</p>';
 if(id==='calendar'){
  liveCalendarDate=liveCalendarDate||KavelyqProduct.dateInZone(new Date(),zone);
  const key=calendarRequestKey();if(liveCalendarCache.key!==key){liveCalendarCache={key,rows:null,error:null};queueMicrotask(loadLiveCalendar);}
  const rows=KavelyqProduct.calendarRows(liveCalendarCache.rows||[],liveCalendarDate,liveCalendarView,liveCalendarStaff,zone);
  return head+'<section class="panel"><h2>Appointment calendar</h2><p>'+escLive(zone)+' · '+rows.length+' appointments in loaded records</p><div class="filters">'+['day','week','month'].map(v=>'<button type="button" data-calendar-view="'+v+'" aria-pressed="'+(v===liveCalendarView)+'">'+v[0].toUpperCase()+v.slice(1)+'</button>').join('')+'</div><label>Date<input id="liveCalendarDate" type="date" value="'+liveCalendarDate+'"></label><label>Professional<select id="liveCalendarStaff"><option value="">All professionals</option>'+(d.staff||[]).map(s=>'<option '+(liveCalendarStaff===s.display_name?'selected':'')+' value="'+escLive(s.display_name)+'">'+escLive(s.display_name)+'</option>').join('')+'</select></label><button class="primary" data-action="new-appointment">New appointment</button><div>'+rows.map(b=>'<button class="crm-row" data-live-booking-id="'+escLive(b.id)+'"><b>'+escLive(formatDateTimeLocalInZone(b.starts_at,zone).replace('T',' · '))+'</b><span>'+escLive(b.customer)+' · '+escLive(b.service)+' · '+escLive(b.staff)+'</span><em>'+escLive(b.status)+'</em></button>').join('')+(liveCalendarCache.error?'<p role="alert">Calendar could not be loaded. Choose another date or retry.</p>':liveCalendarCache.rows===null?'<p role="status">Loading calendar…</p>':rows.length?'':'<p>No appointments in this period.</p>')+'</div></section>';
 }
 if(id==='customers')return head+'<section class="panel"><h2>Customers</h2><label>Search customers<input id="liveCustomerSearch" placeholder="Name or contact"></label><label>Segment<select id="liveCustomerSegment"><option value="all">All</option><option value="returning">Returning (2+ visits)</option><option value="inactive">Inactive (overdue)</option></select></label><div id="liveCustomerResults"></div></section>';
 if(id==='staff'||id==='core'||id==='settings')return head+(id==='staff'?livePerformancePanel():'')+liveSetupPanel()+liveSettingsPanel()+'<section class="panel"><h2>Migration preview</h2><p>Import authorised customer, staff or service CSV files. Preview and validate before committing. Consent is never inferred from imported data.</p><button class="secondary" id="migrationPreview">Import CSV</button><button class="secondary" id="brandingEditor">Customise booking website</button></section><section class="panel"><h2>Notification delivery</h2><p>Queued jobs are not delivery confirmations. A verified provider and explicit activation are required.</p><button class="secondary" id="deliveryStatus">Check delivery status</button></section>';
 if(id==='operator'){
 const x=KavelyqProduct.insights(d.bookings||[],ownerCrm||[]);
 return head+'<section class="panel"><h2>Business intelligence · rules-based foundation</h2><p>The priority review uses rules unless a verified model response is available. These calculations use loaded booking and CRM records. They do not predict guaranteed revenue or record completed business actions.</p><div class="detail-grid"><div><small>UPCOMING BOOKINGS</small><b>'+x.upcoming+'</b></div><div><small>KNOWN BOOKED VALUE</small><b>'+escLive(money(x.bookedCents/100))+'</b></div><div><small>OVERDUE CUSTOMERS</small><b>'+x.overdue+'</b></div><div><small>CANCELLATIONS</small><b>'+x.cancelled+'</b></div></div><p>Revenue outlook: known confirmed service value only. '+x.missingPrices+' upcoming records lack price snapshots and are excluded. Assumes attended appointments at the recorded price; cancellations, discounts and refunds can reduce revenue. Confidence cannot be calibrated without complete history.</p><button class="secondary" id="intelligenceReview">Review forecast and approval queue</button><h3>Suggested actions</h3><p>Review overdue customers for rebooking, inspect cancelled times for waitlist opportunities, and verify marketing consent. Expected uplift and messaging cost are unknown; no uplift is attributed until a resulting booking is measured. Risk includes unwanted contact and discount costs.</p><button class="secondary" data-go="customers">Review customers</button><p>Customer communications remain disabled. Provider setup, applicable consent checks and explicit owner approval are required.</p></section>';
 }
 return head+'<section class="panel"><h2>'+escLive(titles[id]?.[0]||'Workspace')+'</h2><p>This capability is not connected to live data. Use the demo workspace to explore simulated examples.</p></section>';
}
function bindLiveWorkspace(){
 const desk=$('#deskOpen');if(desk)desk.onclick=openDesk;
 bindSimulation();
 if(state.module==='memory')bindLiveCrm();
 bindSavedPanel();
 bindPlanningPanel();
 $$('#sideNav [data-module]').forEach(b=>b.classList.toggle('active',b.dataset.module===state.module));
 const delivery=$("#deliveryStatus");if(delivery)delivery.onclick=async()=>{openDrawer("<h2>Notification delivery</h2><p id=\"deliveryStatusResult\" role=\"status\">Loading…</p>");const output=$("#deliveryStatusResult"),revision=drawerRevision;try{const r=await ownerRpc("owner_communication_status");if(revision!==drawerRevision)return;output.textContent=(r.delivery_enabled?"Provider enabled. Verify actual delivery in provider logs.":"Delivery disabled. No verified provider is enabled.")+" Pending: "+Number(r.pending)+". Failed: "+Number(r.failed)+". Processing: "+Number(r.processing)+". "+r.monitoring_note;}catch{if(revision!==drawerRevision)return;const out=$("#deliveryStatusResult");if(out)out.textContent="Delivery status could not be loaded. No message was sent.";}};
 const inbox=$('#withdrawalInbox');
 if(inbox)inbox.onclick=async()=>{
  const epoch=ownerSessionEpoch;
  async function review(id=null){
   try{
    const rows=await ownerRpc('owner_withdrawals',{p_booking:id});
    if(epoch!==ownerSessionEpoch||!inbox.isConnected)return;
    openDrawer('<h2>Withdrawal notices</h2><p>Send the receipt separately. Recording acknowledgement does not cancel an appointment or send email.</p>'+
      (rows.map((r,i)=>'<section><p>'+escLive(r.name)+' · '+escLive(r.email)+'</p><p>'+escLive(r.booking)+' · '+escLive(r.received)+'</p><a download="withdrawal-receipt.txt" href="data:text/plain;charset=utf-8,'+encodeURIComponent(withdrawalText(r))+'">Save acknowledgement</a><button class="secondary" data-ack="'+i+'">Record manual acknowledgement</button></section>').join('')||'<p>No pending notices.</p>'));
    $('[data-ack]').forEach(x=>x.onclick=()=>{if(confirm('Confirm you sent the durable receipt and verified the booking.'))review(rows[x.dataset.ack].booking);});
   }catch{if(epoch===ownerSessionEpoch)toast('Notice inbox unavailable','Check owner permissions and product migration.');}
  }
  await review();
 };
 const intelligence=$("#intelligenceReview");if(intelligence)intelligence.onclick=openIntelligenceReview;
 $$('[data-calendar-view]').forEach(b=>b.onclick=()=>{liveCalendarView=b.dataset.calendarView;renderModule('calendar')});
 const date=$('#liveCalendarDate');if(date)date.onchange=()=>{if(date.value){liveCalendarDate=date.value;renderModule('calendar')}};
 const staff=$('#liveCalendarStaff');if(staff)staff.onchange=()=>{liveCalendarStaff=staff.value;renderModule('calendar')};
 const search=$('#liveCustomerSearch'),segment=$('#liveCustomerSegment');
 if(search){const update=()=>{const q=search.value.trim().toLowerCase(),now=new Date();const customers=(ownerCrm||[]).filter(c=>[c.display_name,c.email,c.phone].join(' ').toLowerCase().includes(q)&&(segment.value!=='returning'||c.visit_count>=2)&&(segment.value!=='inactive'||((c.last_visit||c.last_visit_at)&&(now-new Date(c.last_visit||c.last_visit_at))/86400000>(c.rebook_interval_days||28)*1.25)));$('#liveCustomerResults').innerHTML=customers.map(c=>'<button class="crm-row" data-crm-customer="'+escLive(c.id)+'"><b>'+escLive(c.display_name)+'</b><span>'+(Number(c.visit_count)||0)+' visits · Last visit: '+escLive(c.last_visit||c.last_visit_at||'No completed visits')+'</span></button>').join('')||'<p>No matching customers.</p>';bindLiveCrm()};search.oninput=update;segment.onchange=update;update();}
 const preview=$('#migrationPreview');if(preview)preview.onclick=openMigrationPreview;const branding=$('#brandingEditor');if(branding)branding.onclick=openBrandingEditor;
}

function calendarRequestKey(){return [ownerDashboardData?.business.id,liveCalendarDate,liveCalendarView,liveCalendarStaff].join('|')}
async function loadLiveCalendar(){const seq=++liveCalendarSequence,key=calendarRequestKey(),r=KavelyqProduct.range(liveCalendarDate,liveCalendarView);try{const staff=(ownerDashboardData.staff||[]).find(x=>x.display_name===liveCalendarStaff);const rows=await ownerRpc('owner_calendar_range',{p_start:r.start,p_end:r.end,p_staff_id:staff?.id||null});if(!Array.isArray(rows))throw new Error('Calendar unavailable');if(seq===liveCalendarSequence&&key===calendarRequestKey())liveCalendarCache={key,rows,error:null};}catch(e){if(seq===liveCalendarSequence)liveCalendarCache={key,rows:[],error:true};}if(state.module==='calendar'&&seq===liveCalendarSequence)renderModule('calendar');}
function openMigrationPreview(){
 openDrawer('<h2>Import authorised records</h2><p>CSV requires name. Customers may include email and phone; services require duration_minutes and price_cents in the business currency. Staff receive default weekday hours from the existing setup workflow. Maximum 2 MB / 1,000 rows per import. Marketing consent stays off.</p><label>Record type<select id="migrationKind"><option value="customers">Customers</option><option value="staff">Staff</option><option value="services">Services</option></select></label><label>CSV file<input id="migrationFile" type="file" accept=".csv,text/csv"></label><div id="migrationResults" role="status"></div><button id="migrationValidate" class="secondary" disabled>Validate against business records</button><button id="migrationCommit" class="primary" disabled>Import previewed records</button>');
 let records=null,validated=false;const out=$('#migrationResults'),validate=$('#migrationValidate'),commit=$('#migrationCommit'),kind=$('#migrationKind');
 const reset=()=>{records=null;validated=false;validate.disabled=true;commit.disabled=true;out.textContent='Choose a CSV file to preview.'};kind.onchange=reset;
 $('#migrationFile').onchange=async e=>{reset();const file=e.target.files?.[0];if(!file)return;try{if(file.size>2000000)throw new Error('File must be under 2 MB');const result=KavelyqProduct.parseCSV(await file.text());if(result.total>1000)throw new Error('Maximum 1,000 rows per import');out.innerHTML='<p>'+result.total+' rows · '+result.records.length+' valid · '+result.errors.length+' errors</p>'+result.errors.slice(0,30).map(x=>'<p>Row '+x.row+': '+escLive(x.issues.join('; '))+'</p>').join('')+'<h3>First 10 valid rows</h3>'+result.records.slice(0,10).map(x=>'<p>'+escLive(x.name)+' · '+escLive(x.email||x.phone||'')+'</p>').join('');if(!result.errors.length){records=result.records;validate.disabled=false;}}catch(err){out.textContent=err.message;}};
 validate.onclick=async()=>{validate.disabled=true;try{const r=await ownerRpc('owner_import_records',{p_kind:kind.value,p_records:records,p_preview:true});if(!r||!Array.isArray(r.errors))throw new Error('Validation unavailable');out.innerHTML+='<h3>Database validation</h3>'+(r.errors.length?r.errors.slice(0,30).map(x=>'<p>Data row '+x.row+': '+escLive(x.error)+'</p>').join(''):'<p>No errors or existing duplicates. Review the preview before importing.</p>');validated=r.errors.length===0;commit.disabled=!validated;}catch(e){out.textContent='Could not validate with the business database. No records imported.';}finally{validate.disabled=false;}};
 commit.onclick=async()=>{if(!validated||!records)return;commit.disabled=true;validate.disabled=true;kind.disabled=true;$('#migrationFile').disabled=true;try{const r=await ownerRpc('owner_import_records',{p_kind:kind.value,p_records:records,p_preview:false});if(!r||r.preview||r.inserted!==records.length)throw new Error('Import rejected');out.textContent=r.inserted+' records imported. Marketing consent was not enabled.';records=null;validated=false;await refreshOwnerLive();}catch(e){out.textContent='Import was not completed. Validate again to check for concurrent duplicates.';validated=false;validate.disabled=false;}finally{kind.disabled=false;$('#migrationFile').disabled=false;}};
}
function applyBookingBranding(raw){let c;try{c=KavelyqProduct.brandingConfig(raw)}catch{return}const page=$('.booking-page');page.dataset.branded='true';page.style.setProperty('--brand-accent',c.accent);page.style.setProperty('--brand-foreground',c.foreground);page.style.fontFamily={system:'system-ui, sans-serif',georgia:'Georgia, serif',arial:'Arial, sans-serif'}[c.font];if(c.description)$('.booking-lead').textContent=c.description;for(const [key,selector] of [['logo_url','.shop-mark'],['hero_url','.summary-visual']]){if(c[key]){let img=$(selector+' img[data-brand-image]');if(!img){img=document.createElement('img');img.dataset.brandImage='true';img.alt=key==='logo_url'?'Business logo':'Business imagery';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';$(selector).prepend(img);}img.src=c[key];}}}
async function openBrandingEditor(){let c={};try{c=await ownerRpc('owner_branding_snapshot',{})||{};}catch{toast('Branding could not be loaded');return;}
 openDrawer('<h2>Customise booking website</h2><label>Brand colour<input id="brandAccent" type="color" value="'+escLive(c.accent||'#c8e986')+'"></label><label>Typography<select id="brandFont"><option value="system">System sans serif</option><option value="georgia">Georgia</option><option value="arial">Arial</option></select></label><label>Logo HTTPS URL<input id="brandLogo" value="'+escLive(c.logo_url||'')+'"></label><label>Business image HTTPS URL<input id="brandHero" value="'+escLive(c.hero_url||'')+'"></label><label>Business description<textarea id="brandDescription" maxlength="1000">'+escLive(c.description||'')+'</textarea></label><p>Button text automatically uses black or white for readable contrast. Use images you are authorised to publish.</p><button id="brandSave" class="primary">Save branding</button><p id="brandStatus" role="status"></p>');$('#brandFont').value=c.font||'system';$('#brandSave').onclick=async()=>{const b=$('#brandSave'),status=$('#brandStatus');b.disabled=true;try{const config=KavelyqProduct.brandingConfig({accent:$('#brandAccent').value,font:$('#brandFont').value,logo_url:$('#brandLogo').value.trim(),hero_url:$('#brandHero').value.trim(),description:$('#brandDescription').value});const saved=await ownerRpc('owner_save_branding',{p_config:config});if(!saved)throw new Error('Not saved');status.textContent='Branding saved to your business booking website.';toast('Branding saved');}catch(e){status.textContent='Could not save. Check the colour, approved font and HTTPS image URLs.';}finally{b.disabled=false;}};
}

let ownerRefreshPending=null;
async function refreshOwnerSession(){
 if(ownerRefreshPending)return ownerRefreshPending;const refresh=sessionStorage.getItem('kavelyq-owner-refresh');if(!refresh)return false;
 const epoch=ownerSessionEpoch;
 const pending=(async()=>{try{
  const r=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:refresh})});
  const data=JSON.parse(await r.text());if(epoch!==ownerSessionEpoch)return false;
  if(!r.ok||!data.access_token||!data.refresh_token)throw new Error('Expired');
  ownerAccessToken=data.access_token;sessionStorage.setItem('kavelyq-owner-token',data.access_token);sessionStorage.setItem('kavelyq-owner-refresh',data.refresh_token);return true;
 }catch{if(epoch===ownerSessionEpoch)expireOwnerSession('Session expired. Request a new secure link.');return false;}
 finally{if(epoch===ownerSessionEpoch)ownerRefreshPending=null;}})();ownerRefreshPending=pending;return pending;
}

let livePerformanceCache={key:null,data:null,error:false};
function livePerformancePanel(){const zone=ownerDashboardData.business.timezone||'Europe/Vienna',date=KavelyqProduct.dateInZone(new Date(),zone),r=KavelyqProduct.range(date,'month'),key=ownerDashboardData.business.id+'|'+r.start;
 if(livePerformanceCache.key!==key){livePerformanceCache={key,data:null,error:false};queueMicrotask(async()=>{try{const data=await ownerRpc('owner_performance_report',{p_start:r.start,p_end:r.end});if(!data||!Array.isArray(data.staff)||!Array.isArray(data.services))throw new Error('Invalid report');if(livePerformanceCache.key===key)livePerformanceCache={key,data,error:false};}catch{if(livePerformanceCache.key===key)livePerformanceCache={key,data:null,error:true};}if(['home','money','staff','impact'].includes(state.module)&&livePerformanceCache.key===key)renderModule(state.module);});}
 const data=livePerformanceCache.data;if(!data)return '<section class="panel"><h2>Staff and service performance</h2><p role="status">'+(livePerformanceCache.error?'Report could not be loaded.':'Loading recorded performance…')+'</p></section>';
 const table=(items,staff)=>'<table><thead><tr><th>Name</th><th>Bookings</th><th>Completed</th><th>Completed value</th>'+(staff?'<th>Cancelled</th><th>No-shows</th>':'')+'</tr></thead><tbody>'+items.map(x=>'<tr><td>'+escLive(x.name)+'</td><td>'+x.total+'</td><td>'+x.completed+'</td><td>'+escLive(new Intl.NumberFormat('en-GB',{style:'currency',currency:ownerDashboardData.business.currency||'EUR'}).format(x.completed_value_cents/100))+'</td>'+(staff?'<td>'+x.cancelled+'</td><td>'+x.no_shows+'</td>':'')+'</tr>').join('')+'</tbody></table>';
 return '<section class="panel" tabindex="0" role="region" aria-label="Performance report"><h2>Performance · '+escLive(r.start.slice(0,7))+'</h2><p>Recorded completed service value; payment collection is not connected.</p><h3>Staff</h3>'+(data.staff.length?table(data.staff,true):'<p>No appointment records this month.</p>')+'<h3>Services</h3>'+(data.services.length?table(data.services,false):'<p>No service records this month.</p>')+'<p>Returning customers in this period: '+data.repeat_customers+' of '+data.visiting_customers+'. A returning customer has two or more completed visits within the selected month.</p></section>';
}

function openPublicWaitlist(){
 if(!bookingCatalogReady||!selectedServiceSlug())return toast('Choose a service first');
 openDrawer('<h2>Join the waitlist</h2><p>A saved request does not reserve an appointment. No messages are sent by this platform yet.</p><label>Name<input id="waitName" autocomplete="name" maxlength="120"></label><label>Email<input id="waitEmail" type="email" autocomplete="email"></label><label>Phone<input id="waitPhone" type="tel" autocomplete="tel"></label><label>From<input id="waitFrom" type="date" value="'+escLive(bookingDate)+'"></label><label>Until<input id="waitTo" type="date" value="'+escLive(bookingDate)+'"></label><label><input id="waitConsent" type="checkbox"> I permit contact about this waitlist request.</label><p id="waitResult" role="status"></p><button id="waitSubmit" class="primary">Save request</button>');
 $('#waitSubmit').onclick=async()=>{const b=$('#waitSubmit'),out=$('#waitResult');b.disabled=true;try{const r=await supabaseRpc('join_public_waitlist',{p_business_slug:BOOKING_BUSINESS,p_service_slug:selectedServiceSlug(),p_staff_slug:state.barber==='First available'?null:selectedStaffSlug(),p_name:$('#waitName').value.trim(),p_email:$('#waitEmail').value.trim()||null,p_phone:$('#waitPhone').value.trim()||null,p_date_from:$('#waitFrom').value,p_date_to:$('#waitTo').value,p_contact_permission:$('#waitConsent').checked});if(!r?.id||!r.manage_token)throw new Error('Invalid response');const url=new URL(location.href);url.search='';url.searchParams.set('salon',BOOKING_BUSINESS);url.hash=new URLSearchParams({withdraw_waitlist:r.manage_token}).toString();out.textContent='Request saved. No message has been sent. Keep this private link to check offers or withdraw: ';const link=document.createElement('a');link.href=url.href;link.textContent='Withdraw this request';out.append(link);b.remove();}catch{out.textContent='Request was not saved. Check contact details, permission and a date range of up to 30 days.';b.disabled=false;}};
}
async function openIntelligenceReview(){
 openDrawer('<h2>Business intelligence</h2><p id="intelligenceResult" role="status">Loading recorded data…</p>');
 const revision=drawerRevision, epoch=ownerSessionEpoch;
 const current=()=>revision===drawerRevision && epoch===ownerSessionEpoch;
 try{
 const r=await ownerRpc('owner_intelligence_snapshot');
 if(!current())return;
 const f=r.forecast;
 const matches=(r.waitlist||[]).filter(w=>w.contact_permission===true).sort((a,b)=>b.cancelled_slot_matches-a.cancelled_slot_matches);
 const permitted=(r.overdue_customers||[]).filter(c=>c.consent).length;
 const priority=matches.some(w=>w.cancelled_slot_matches>0)?'First, check availability for the strongest waitlist match.':permitted?'Review overdue visits with current marketing consent.':'Review upcoming capacity. No permission-based outreach is suggested.';
 const summary=priority+' '+matches.filter(w=>w.cancelled_slot_matches>0).length+' waitlist requests with potential openings · '+permitted+' overdue customers with marketing permission';
 $('#drawerContent').innerHTML='<h2>Rules-based business intelligence</h2><p>'+escLive(summary)+'</p><p>'+escLive(f.method)+'</p><p>Monthly estimate: '+escLive(money(Number(f.estimate_cents)/100))+' · '+escLive(f.confidence)+' · '+Number(f.completed_samples)+' completed samples.</p><p>Expected uplift and delivery costs are unknown. Unwanted contact is a risk. Review consent before approving. Delivery remains disabled; approval only saves an internal decision.</p><h3>Overdue customers</h3>'+(r.overdue_customers||[]).map(c=>'<p>'+escLive(c.name)+' · '+(c.consent?'<button data-prepare-kind="rebooking" data-subject="'+escLive(c.id)+'">Prepare rebooking review</button>':'Marketing permission absent')+'</p>').join('')+'<h3>Waitlist</h3>'+matches.map(w=>'<p>'+escLive(w.name)+' · '+escLive(w.service)+' · '+Number(w.cancelled_slot_matches)+' cancelled appointment candidates (availability must be checked) <button data-prepare-kind="waitlist" data-subject="'+escLive(w.id)+'">Prepare review</button></p>').join('')+'<h3>Saved decisions</h3>'+(r.drafts||[]).map(d=>'<p>'+escLive(d.kind)+' · '+escLive(d.status)+(d.status==='prepared'?' <button data-approve-draft="'+escLive(d.id)+'">Approve internal decision</button>':'')+'</p>').join('')+'<p id="decisionResult" role="status"></p>';
 $$('[data-prepare-kind]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await ownerRpc('owner_prepare_business_action',{p_kind:b.dataset.prepareKind,p_subject_id:b.dataset.subject});if(current())await openIntelligenceReview();}catch{if(!current())return;$('#decisionResult').textContent='Decision could not be prepared. Check permission and current consent.';b.disabled=false;}});
 const panel=$('#drawerContent');
 panel.insertAdjacentHTML('beforeend','<button id="reviewPriority" type="button" class="secondary">Request operator priority</button><p role="status" id="priorityResult"></p>');
 $('#reviewPriority').onclick=async e=>{
  const button=e.currentTarget,output=$('#priorityResult');button.disabled=true;output.textContent='Checking…';
  try{
   const response=await fetch('/api/owner-priority',{method:'POST',headers:{Authorization:'Bearer '+ownerAccessToken},redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error();
   const {source,priority}=await response.json();
   const names={check_capacity:'Review capacity',review_rebooking:'Check rebooking consent',review_waitlist:'Review waitlist openings',verify_prices:'Verify service prices'};
   if(!Object.hasOwn(names,priority))throw Error();
   if(current())output.textContent=(source==='model'?'Model':'Rules')+' · '+names[priority]+'. Review required. No action taken.';
  }catch{if(current())output.textContent='Server unavailable. '+summary;}
  finally{button.disabled=false;}
 };
 $$('[data-approve-draft]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await ownerRpc('owner_approve_business_action',{p_id:b.dataset.approveDraft});if(current())await openIntelligenceReview();}catch{if(!current())return;$('#decisionResult').textContent='Approval was not saved. The request or consent may have changed.';b.disabled=false;}});
 }catch{if(!current())return;const out=$('#intelligenceResult');if(out)out.textContent='Intelligence data could not be loaded. No action was taken.';}
}
(async()=>{const token=withdrawalToken;if(!token)return;$('#salesEntry')?.classList.add('hidden');openDrawer('<h2>Withdraw waitlist request</h2><p>This removes contact permission for this request.</p><button id="withdrawWaitlist" class="primary">Withdraw request</button><p id="withdrawResult" role="status"></p>');void showWaitOffer(token);$('#withdrawWaitlist').onclick=async()=>{const b=$('#withdrawWaitlist'),out=$('#withdrawResult');b.disabled=true;out.textContent='Withdrawing…';try{const changed=await supabaseRpc('withdraw_public_waitlist',{p_token:token});out.textContent=changed?'Request withdrawn. Contact permission removed.':'Request is already withdrawn or the link is invalid.';}catch{out.textContent='Could not withdraw. Please retry.';b.disabled=false;}};})();

function syncGuestBookingSummary(server){
 const b=state.guestBooking;if(!b)return;
 if(server&&server.booking_id!==b.id)return;
 if(server){const local=formatDateTimeLocalInZone(server.starts_at,server.timezone);b.date=local.slice(0,10);b.time=local.slice(11,16);b.status=server.status;b.barber=server.staff_name||b.barber;saveDemoState();}
 if($('#bookingSuccess').classList.contains('hidden'))return;
 $('#sumService').textContent=b.service;$('#sumPrice').textContent=money(b.price);
 renderPrivateLink();const cancelled=String(b.status).toLowerCase()==='cancelled';
 $('#sumTime').textContent=b.date+' · '+b.time;$('#sumBarber').textContent=b.barber;
 $('#bookingSuccess h2').textContent=cancelled?guestText('Booking cancelled.','Buchung storniert.'):guestText('Booking confirmed.','Buchung bestätigt.');
 const label=$('#bookingSuccess h2').previousElementSibling;if(label)label.textContent=cancelled?guestText('CANCELLED','STORNIERT'):guestText('CONFIRMED','BESTÄTIGT');
 $('#bookingSuccess p').textContent=cancelled?guestText('Your booking is cancelled. No online payment was charged.','Deine Buchung wurde storniert. Es erfolgte keine Online-Zahlung.'):guestText('Your booking was saved. No online payment was charged.','Deine Buchung wurde gespeichert. Es erfolgte keine Online-Zahlung.');
}

async function showWaitOffer(token){
 const out=$('#withdrawResult'),revision=drawerRevision;
 try{
  const offer=await supabaseRpc('waitlist_offer',{p_token:token});
  if(!offer?.offer||revision!==drawerRevision||out.textContent)return;
  if(offer.slug&&offer.slug!==BOOKING_BUSINESS)return;
  if(offer.service){
   const info=document.createElement('p');
   info.textContent=[offer.business,offer.service,offer.site||'Main salon',offer.currency+' '+(offer.price/100).toFixed(2),new Date(offer.starts).toLocaleString('en-GB',{timeZone:offer.zone}),offer.zone].join(' · ');
   out.append(info);
   if($('#bookingLegalLinks'))out.append(...Array.from($('#bookingLegalLinks').children,a=>a.cloneNode(true)));
  }
  const accept=document.createElement('button');accept.className='secondary';
  const confirmation=document.createElement('label');
  confirmation.innerHTML='<input type="checkbox"> I confirm the salon booking and cancellation policy.';
  accept.disabled=true;
  confirmation.querySelector('input').onchange=e=>{accept.disabled=!e.target.checked;};
  out.append(confirmation);
  accept.textContent='Accept '+new Date(offer.starts).toLocaleString()+' · until '+new Date(offer.expires).toLocaleTimeString();
  out.append(accept);
  accept.onclick=async()=>{
   accept.disabled=true;confirmation.querySelector('input').disabled=true;$('#withdrawWaitlist').disabled=true;
   try{
    const r=await supabaseRpc('waitlist_offer',{p_token:token,p_accept:offer.offer});
    if(!r?.manage_token)throw Error();
    const a=document.createElement('a');a.textContent='Manage confirmed booking';a.href=guestManageUrl(r.manage_token);
    out.replaceChildren(a);
   }catch{if(revision===drawerRevision)$('#withdrawWaitlist').disabled=false;out.textContent='Offer expired or unavailable. Refresh to check.';}
  };
 }catch{/* Withdrawal must still work when no offers are installed. */}
}
if(stopKey&&!withdrawalToken){
 $('#salesEntry')?.classList.add('hidden');
 openDrawer('<h2>Stop marketing</h2><p>Appointment notices are unchanged.</p><button id="stopMarketing" class="primary">Stop marketing</button><p role="status" id="stopResult"></p>');
 const btn=$('#stopMarketing'),msg=$('#stopResult');
 btn.onclick=async()=>{
  btn.disabled=true;
  try{
   if(await supabaseRpc('customer_access',{p:{op:'stop',key:stopKey}})!==true)throw Error();
   msg.textContent='Marketing stopped.';
  }catch{msg.textContent='Not confirmed. This link may have expired or already been used. Contact the salon if needed.';btn.disabled=false;}
 };
}
if(!stopKey&&new URLSearchParams(location.search).get('view')==='directory'&&!withdrawalToken&&!state.guestManageToken){
 const cover=$('#salesEntry');
 if(cover&&!cover.classList.contains('hidden')){
  cover.dataset.directoryCover='true';cover.classList.add('hidden');
 }
 openDrawer('<h2>Find a salon</h2><form id="salonSearch"><label>City<input name="city" maxlength="64"></label><label>Salon or category<input name="term" maxlength="64"></label><label>Minimum rating<select name="stars"><option value="0">Any</option><option value="3">3+</option><option value="4">4+</option><option value="5">5</option></select></label><details><summary>Search by distance</summary><p>Enter a centre point and radius. By default your coordinates stay on this device and up to 100 matching profiles are checked.</p><label><input type="checkbox" name="sharePin" autocomplete="off"> Send this centre and radius to NELA to search all listed map pins</label><p>Use an approximate centre for privacy.</p><label>Latitude<input type="number" step="any" min="-90" max="90" name="lat"></label><label>Longitude<input type="number" step="any" min="-180" max="180" name="lon"></label><label>Radius (km)<input type="number" min="0.1" max="500" step="any" name="km"></label></details><button class="secondary">Search</button></form><section role="status" id="results"></section>');
 const search=$('#salonSearch'),results=$('#results'),searchRevision=drawerRevision;
 const pinned=s=>Number.isFinite(s.latitude)&&Math.abs(s.latitude)<=90&&Number.isFinite(s.longitude)&&Math.abs(s.longitude)<=180;
 function distanceKm(lat,lon,s){
  const rad=Math.PI/180;
  const h=Math.sin((s.latitude-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(s.latitude*rad)*Math.sin((s.longitude-lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
 }
 let pageIndex=0,query={},loading=false,nearby=null,truncated=false;
 search.onsubmit=e=>{
  e.preventDefault();if(loading)return;
  const {city,term,stars,lat,lon,km}=Object.fromEntries(new FormData(search));
  query={city,term,stars};nearby=null;truncated=false;
  if(lat||lon||km){
   if(!lat||!lon||!km||!pinned({latitude:+lat,longitude:+lon})||!(+km>=0.1&&+km<=500)){
    results.textContent='Enter both coordinates and a radius from 0.1 to 500 km.';return;
   }
   nearby={lat:+lat,lon:+lon,km:+km,shared:search.elements.sharePin.checked};
  }
  void renderPage(0);
 };
 async function directoryPage(page){
  const fetchPage=n=>supabaseRpc('find_salons',{p:{...query,page:n}});
  if(!nearby)return fetchPage(page);
  if(nearby.shared){
   if(!search.elements.sharePin.checked)throw Error();
   const {lat,lon,km}=nearby;
   return supabaseRpc('find_nearby',{p:{...query,page,lat,lon,km}});
  }
  if(!nearby.matches){
   const matches=new Map();
   for(let n=0;n<10;n++){
    if(!search.isConnected||drawerRevision!==searchRevision)throw Error();
    const batch=await fetchPage(n);
    for(const s of batch.slice(0,10)){
     if(!pinned(s))continue;
     const km=distanceKm(nearby.lat,nearby.lon,s);
     if(km<=nearby.km)matches.set(s.public_slug,{...s,km});
    }
    if(batch.length<=10)break;
    if(n===9)truncated=true;
   }
   nearby.matches=[...matches.values()].sort((a,b)=>a.km-b.km);
  }
  return nearby.matches.slice(page*10,page*10+11);
 }
 // Local north-up azimuthal plot. No external tile request or device location.
 function pinMap(rows){
  if(!nearby||!rows.length)return '';
  const rad=Math.PI/180,y=nearby.lat*rad;
  const marks=rows.map((r,i)=>{
   if(!pinned(r)||!Number.isFinite(r.km))return '';
   const lat=r.latitude*rad,delta=(r.longitude-nearby.lon)*rad;
   const bearing=Math.atan2(Math.sin(delta)*Math.cos(lat),Math.cos(y)*Math.sin(lat)-Math.sin(y)*Math.cos(lat)*Math.cos(delta));
   const range=110*Math.min(1,r.km/nearby.km);
   return '<g transform="translate('+(145+range*Math.sin(bearing))+' '+(145-range*Math.cos(bearing))+')"><circle r="10" fill="currentColor"/><text y="4" fill="white" stroke="black" stroke-width="0.5">'+(i+1)+'</text></g>';
  }).join('');
  return '<details class="pinMap"><summary>Pin map · '+nearby.km+' km</summary><svg role="img" aria-label="North up. Numbers correspond to results below." viewBox="0 0 290 290" text-anchor="middle" fill="currentColor"><text x="145" y="16">N</text><g stroke="currentColor" fill="none" opacity=".55"><circle cx="145" cy="145" r="110"/><circle cx="145" cy="145" r="55"/><path d="M25 145H265M145 35V255"/></g>'+marks+'</svg><p>Centre is your search point. Pins can overlap. Use the numbered results for details.</p></details>';
 }
 async function compareTimes(form,profiles){
  const button=form.querySelector('button'),status=form.querySelector('output'),day=form.elements.day.value;
  const jobs=Array.from(results.querySelectorAll('form[data-profile]'));
  if(button.disabled)return;
  let stale=false;
  const current=()=>!stale&&form.isConnected&&drawerRevision===searchRevision&&form.elements.day.value===day;
  const summary=Array(jobs.length),open=new Set(),only=form.elements.only;
  const cards=Array.from(results.querySelectorAll('article'));
  const showAll=()=>cards.forEach(card=>{card.hidden=false;});
  showAll();only.disabled=true;
  const display=()=>{
   if(!current())return;
   const filter=only.checked;
   cards.forEach(card=>{card.hidden=filter&&!open.has(card);});
   status.textContent=(filter?open.size+' of '+cards.length+' profiles on this page with openings returned. Map pins still show all profiles. '+(summary.filter(v=>v.endsWith(' · Unavailable')).length)+' unavailable.\n':'')+
    summary.filter((v,i)=>!filter||open.has(jobs[i].closest('article'))).join('\n');
  };
  button.disabled=true;status.textContent='Checking…';
  let cursor=0;
  async function worker(){
   while(current()&&cursor<jobs.length){
    const n=cursor++,job=jobs[n],salon=profiles[job.dataset.profile],service=job.elements.service;
    const label=salon.name+' · '+service.selectedOptions[0].textContent;
    try{
     const slots=await supabaseRpc('find_openings',{p_slug:salon.public_slug,p_day:day,p_service:service.value});
     if(!Array.isArray(slots))throw Error();
     if(slots.length)open.add(job.closest('article'));
     summary[n]=label+' · '+(slots.length?salon.timezone+' · '+slots[0].slot+' · '+slots[0].professional:'No openings');
    }catch{summary[n]=label+' · Unavailable';}
   }
  }
  results.oninput=e=>{
   if(e.target===only){display();return;}
   stale=true;status.textContent='';only.disabled=true;only.checked=false;showAll();
  };
  try{
   await Promise.all([worker(),worker()]);
   if(current()){only.disabled=false;display();}
  }finally{button.disabled=false;}
 }
 async function renderPage(page){
  if(loading)return;loading=true;search.querySelector('button').disabled=true;
  results.textContent='Searching…';results.setAttribute('aria-busy','true');
  try{
   const records=await directoryPage(page),rows=records.slice(0,10);
   pageIndex=page;
   const safe=escLive;
   const rating=s=>s.reviews.length?(s.reviews.reduce((n,r)=>n+Number(r.stars),0)/s.reviews.length).toFixed(1):'–';
   const compare=rows.filter(s=>s.services?.length).length>1?'<form id="compareTimes"><label>Compare selected services on this page · each salon’s local business day<input type="date" name="day" required></label><button class="secondary">Compare first openings</button><label><input type="checkbox" name="only" disabled>Show only profiles with openings on this page</label><output></output></form>':'';
   results.oninput=null;
   results.innerHTML=pinMap(rows)+compare+(truncated?'<p>Only the first 100 profiles checked. Narrow your search.</p>':'')+(rows.map((s,i)=>{
    const coords=pinned(s);
    const geo=coords?(nearby?s.km.toFixed(1)+' km · ':'')+'<a rel="noopener noreferrer" target="_blank" href="https://www.openstreetmap.org/?mlat='+s.latitude+'&amp;mlon='+s.longitude+'#map=17/'+s.latitude+'/'+s.longitude+'">Map · '+safe(s.name)+'</a>':'';
    return '<article>'+(nearby?'<small>Pin '+(i+1)+'</small>':'')+'<h3>'+safe(s.name)+'</h3><p>'+safe(s.city)+' · '+safe(s.business_type||'')+' · '+rating(s)+'/5</p><p>'+safe(s.bio||'')+'</p>'+geo+
    (s.services?.length?'<form data-profile="'+i+'"><label>Service<select name="service">'+s.services.map(v=>'<option value="'+safe(v.slug)+'">'+safe(v.name)+' · '+v.minutes+' min · '+safe(s.currency)+' '+(v.cents/100).toFixed(2)+'</option>').join('')+'</select></label><label>Day<input type="date" name="day" required></label><button class="secondary">Find times</button><output></output></form>':'')+
    s.reviews.map(r=>'<p>'+safe(r.stars)+'/5 · '+safe(r.note)+'</p>'+(r.reply?'<p>Salon · '+safe(r.reply)+'</p>':'')+(r.id?'<button class="secondary" data-report="'+safe(r.id)+'">Report review</button>':'')).join('')+
    '<p><a href="?view=booking&amp;salon='+encodeURIComponent(s.public_slug)+'">Book at '+safe(s.name)+'</a></p></article>';
   }).join('')||'No listed salons.')+(pageIndex?'<button data-page="-1">Previous page</button>':'')+(records.length>10?'<button data-page="1">Next page</button>':'');
   results.onsubmit=async e=>{
    e.preventDefault();if(e.target.id==='compareTimes')return compareTimes(e.target,rows);
    const f=e.target,s=rows[f.dataset.profile],button=f.querySelector('button'),out=f.querySelector('output');button.disabled=true;
    try{
     const day=f.elements.day.value,service=f.elements.service.value;out.textContent='Checking…';f.oninput=()=>{out.textContent='';};
     const slots=await supabaseRpc('find_openings',{p_slug:s.public_slug,p_day:day,p_service:service});
     if(day!==f.elements.day.value||service!==f.elements.service.value)return;
     out.textContent=slots.length?s.timezone+' · '+slots.map(t=>t.slot+' '+t.professional+' '+(t.site||'')+' '+s.currency+' '+(t.cents/100).toFixed(2)).join(' · '):'No openings';
    }catch{out.textContent='Unavailable';}finally{button.disabled=false;}
   };
   results.onclick=async e=>{
    const button=e.target;if(button.dataset.page)return renderPage(pageIndex+Number(button.dataset.page));
    if(!button.dataset.report)return;button.disabled=true;
    try{await supabaseRpc('report_review',{p_id:button.dataset.report});button.textContent='Reported';}catch{button.disabled=false;}
   };
  }catch{results.textContent='Search unavailable.';}finally{results.setAttribute('aria-busy','false');loading=false;search.querySelector('button').disabled=false;}
 }

}

// Visit builder uses a single guest capability per group. No identity lookup by email.
function buildVisit(c){
 const de=state.guestLang!=='EN',tr=(en,german)=>de?german:en;
 const list=rows=>rows.map(x=>'<option value="'+escLive(x.public_slug)+'">'+escLive(x.name||x.display_name)+'</option>').join('');
 openDrawer('<h2>'+tr('Plan a visit','Besuch planen')+'</h2><form id="visitSearch"><div id="visitParts"></div><button type="button" class="secondary" id="moreParts">'+tr('Add service','Leistung hinzufügen')+'</button><label>'+tr('Date','Datum')+' · '+escLive(bookingTimeZone)+'<input type="date" name="day" required></label><button class="primary">'+tr('Find consecutive times','Freie Zeiten suchen')+'</button></form><p role="status" id="visitStatus"></p><div id="visitChoices"></div>');
 const revision=drawerRevision,form=$('#visitSearch'),parts=$('#visitParts'),output=$('#visitChoices'),msg=$('#visitStatus');
 let seq=0,submitting=false;
 const clear=()=>{seq++;output.replaceChildren();msg.textContent='';};
 const add=()=>{
  if(parts.childElementCount>=8)return;
  clear();
  const field=document.createElement('fieldset');
  field.innerHTML='<legend>'+tr('Service','Leistung')+'</legend><label>'+tr('Service','Leistung')+'<select required name="service">'+list(c.services)+'</select></label><label>'+tr('Professional','Mitarbeiter')+'<select required name="staff">'+list(c.staff)+'</select></label>'+
   (parts.childElementCount>=2?'<button type="button" class="secondary">'+tr('Remove','Entfernen')+'</button>':'');
  if(field.querySelector('button'))field.querySelector('button').onclick=()=>{field.remove();clear();$('#moreParts').disabled=false;};
  parts.append(field);$('#moreParts').disabled=parts.childElementCount===8;
 };
 add();add();form.oninput=clear;$('#moreParts').onclick=add;
 form.onsubmit=async e=>{
  e.preventDefault();if(submitting)return;
  clear();const stamp=seq,data=new FormData(form),p={salon:BOOKING_BUSINESS,day:data.get('day'),parts:data.getAll('service').map((service,i)=>({service,staff:data.getAll('staff')[i]}))};
  msg.textContent='…';
  try{
   const slots=await supabaseRpc('visit_options',{p});
   if(stamp!==seq||revision!==drawerRevision)return;
   msg.textContent=slots.length?tr('Select a start time','Startzeit wählen'):tr('No shared time. Try other staff or dates.','Kein Termin. Bitte Auswahl ändern.');
   if(!slots.length)return;
   const f=document.createElement('form');
   f.innerHTML='<label>'+tr('Time and full price','Zeit und Gesamtpreis')+'<select name="slot">'+slots.map((s,i)=>'<option value="'+i+'">'+escLive(s.time+' · '+(s.siteLocal&&s.siteZone!==bookingTimeZone?s.siteLocal+' '+s.siteZone+' · ':'')+(s.label||c.business.name)+' · '+money(s.total/100))+'</option>').join('')+'</select></label><label>Name<input name="guest" minlength="2" maxlength="120" required></label><label>Email<input type="email" name="email" maxlength="254" required></label><label><input type="checkbox" required> '+tr('I accept the booking and cancellation policy','Ich akzeptiere die Buchungs- und Stornobedingungen')+'</label><button class="primary">'+tr('Book all services','Alle Leistungen buchen')+'</button>';
   if($('#bookingLegalLinks'))f.prepend(...Array.from($('#bookingLegalLinks').children,a=>a.cloneNode(true)));
   output.append(f);
   f.onsubmit=async ev=>{
    ev.preventDefault();if(submitting||stamp!==seq||revision!==drawerRevision)return;
    const values=new FormData(f),s=slots[Number(values.get('slot'))];submitting=true;
    for(const el of [...f.elements,...form.elements])el.disabled=true;
    try{
     const r=await supabaseRpc('reserve_visit',{p:{...p,time:s.time,prices:s.prices,site:s.site,accepted:true,name:values.get('guest'),email:values.get('email')}});
     if(!r?.manage_token)throw Error();
     if(revision!==drawerRevision)return;
     const link=document.createElement('a');link.href=guestManageUrl(r.manage_token);link.textContent=tr('Manage visit','Besuch verwalten');
     form.hidden=true;msg.textContent=tr('Booked. Save your private link.','Gebucht. Privaten Link speichern.');output.replaceChildren(link);
    }catch{if(revision===drawerRevision)msg.textContent=tr('Booking not confirmed. Check with the salon before retrying.','Buchung unbestätigt. Bitte vor erneutem Versuch beim Salon nachfragen.');}
   };
  }catch{if(stamp===seq&&revision===drawerRevision)msg.textContent=tr('Search unavailable','Suche nicht verfügbar');}
 };
}
async function groupControls(token){
 const revision=drawerRevision,panel=$('#drawerContent');
 const current=()=>revision===drawerRevision&&state.guestManageToken===token;
 let v;try{v=await supabaseRpc('manage_visit',{p_token:token,p:{}});}catch{return;}
 if(!current()||!v?.parts?.length)return;
 const de=state.guestLang!=='EN',tr=(a,b)=>de?b:a;
 for(const el of panel.querySelectorAll('[data-action="guest-self-cancel"],[data-action="guest-load-slots"],#guestManageDate,#guestManageSlots'))el.hidden=true;
 $('#guestManageDate')?.closest('label')?.setAttribute('hidden','');
 const block=document.createElement('section');block.id='visitManager';
 block.innerHTML='<h3>'+tr('Full visit','Gesamter Besuch')+' · '+escLive(money(v.total/100))+'</h3>'+v.parts.map(t=>'<p>'+escLive(new Date(t.starts_at).toLocaleString(de?'de-AT':'en-GB',{timeZone:v.zone})+' · '+t.staff_name+' · '+t.service_name+' · '+t.status)+'</p>').join('')+
 (v.editable?'<form><label>'+tr('New start','Neuer Beginn')+' · '+escLive(v.zone)+'<input type="datetime-local" required name="start"></label><button class="secondary">'+tr('Move entire visit','Gesamten Besuch verschieben')+'</button></form><button type="button" class="danger" id="cancelVisit">'+tr('Cancel entire visit','Gesamten Besuch stornieren')+'</button>':'')+'<p role="status"></p>';
 panel.prepend(block);
 if(!v.editable)return;
 let busy=false;
 async function apply(op,start){
  if(busy||!current()||!confirm(op==='cancel'?tr('Cancel all services?','Alle Leistungen stornieren?'):tr('Move all services?','Alle Leistungen verschieben?')))return;
  busy=true;
  try{
   const result=await supabaseRpc('manage_visit',{p_token:token,p:{op,start,version:v.version}});
   if(!result?.parts)throw Error();
   if(current())await openGuestBookingManager();
  }catch{if(current())block.querySelector('[role=status]').textContent=tr('Change not confirmed. Refresh the link or contact the salon.','Änderung unbestätigt. Link neu laden oder Salon kontaktieren.');}
 }
 block.querySelector('form').onsubmit=e=>{e.preventDefault();void apply('move',e.target.elements.start.value);};
 $('#cancelVisit').onclick=()=>apply('cancel');
}
async function delegatedCapacity(roster,epoch){
 const rows=await ownerRpc('team_time',{p:{op:'capacity'}});
 if(epoch!==ownerSessionEpoch||!roster.isConnected||!rows?.length)return;
 const s=document.createElement('section');
 s.innerHTML='<h3>Site supervision · next 30 days</h3>'+rows.map(r=>'<p>'+escLive(r.label+' · '+r.display_name+' · '+new Date(r.starts_at).toLocaleString()+' · '+r.status)+(r.status==='pending'?'<button class="secondary" data-confirm-slot="'+escLive(r.booking)+'">Confirm appointment</button>':'')+'</p>').join('');
 roster.append(s);
 s.onclick=async e=>{
  const id=e.target.dataset.confirmSlot;if(!id||epoch!==ownerSessionEpoch)return;
  e.target.disabled=true;
  try{await ownerRpc('team_time',{p:{op:'confirm',booking:id}});e.target.textContent='Confirmed';}
  catch{e.target.textContent='Not confirmed · refresh';}
 };
}
