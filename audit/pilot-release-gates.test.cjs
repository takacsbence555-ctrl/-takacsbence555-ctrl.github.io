const {test}=require('node:test'),assert=require('node:assert/strict'),{evaluate}=require('./pilot-release-gates.cjs');
test('no approval or a blanket approval never authorises consequential steps',()=>{for(const s of [{},{approved:true},{approved:{all:true}}])assert(evaluate(s).every(x=>!x.allowed))});
test('migration approval cannot bypass a verified backup',()=>{assert(!evaluate({approved:{migrations:true}}).find(x=>x.action==='migrations').allowed);assert(evaluate({approved:{migrations:true},verified:{backup:true,backupRecovery:true,isolatedMigrations:true}}).find(x=>x.action==='migrations').allowed)});
test('pilot approval cannot bypass hosting, privacy, support or recovery',()=>{const state={approved:{pilot:true},verified:{iphone:true,deployment:true,validation:true,candidateCI:true,monitoring:true,externalLogin:true,salonAcceptance:true,hosting:true,privacy:true,support:true,restrictedSignup:true,backupRecovery:true}};assert(evaluate(state).find(x=>x.action==='pilot').allowed);for(const key of Object.keys(state.verified)){const s=structuredClone(state);delete s.verified[key];assert(!evaluate(s).find(x=>x.action==='pilot').allowed,key)}});
test('deployment and notification permissions remain independent',()=>{const r=evaluate({approved:{deployment:true},verified:{validation:true,hosting:true,candidateCI:true,rollbackReady:true}});assert(r.find(x=>x.action==='deployment').allowed);assert(!r.find(x=>x.action==='notifications').allowed)});

test('unverified recovery or missing deployment evidence blocks release',()=>{
 const gates=evaluate({approved:{backup:true,migrations:true,deployment:true},verified:{backup:true,validation:true}});
 for(const stage of ['backup','migrations','deployment'])assert(!gates.find(g=>g.action===stage).allowed);
});
