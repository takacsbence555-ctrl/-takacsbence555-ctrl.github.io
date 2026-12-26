'use strict';
// Local witness record only, no identifiers or links in output.
const {assess}=require('../../audit/external-auth.cjs');
const required='existingUsersReviewed adminMfa recoveryDrill oldSessionDenied mailPreviewOff scannerSafe senderRecognized redirectNoWildcard passwordRouteReviewed publicWritesClosed tenantIsolation backupRestored pulseTested mobileAlarmReceived signedTerms providerContracts tradeConfirmed secondDeviceRecovery archiveRecipientVerified historicalArchivesReviewed alternateRestoreTested appPasswordPolicy adminSessionRevoked senderTrackingDisabled receiptTested branchPinned internalAlertsTested dailyBackupObserved retentionSigned exitDrill previewAccessDenied'.split(' ');
function missing({auth,ops,...extra}){
 if(Object.keys(extra).length||!ops||Object.keys(ops).some(k=>!required.includes(k)))throw Error();
 if(auth.origin.includes('replace-me')||!/^https:\/\/[a-z0-9-]+\.(?:netlify\.app|pages\.dev)\/$/.test(auth.origin))throw Error();
 return [...assess(auth),...required.filter(k=>ops[k]!==true)];
}
if(require.main===module){
 try{
 const issues=missing(JSON.parse(require('node:fs').readFileSync(0,'utf8')));
 console.log(JSON.stringify({issues})); process.exitCode=issues.length?1:0;
 }catch{console.error('Invalid evidence structure');process.exitCode=2}
}
module.exports={required,missing};
