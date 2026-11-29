'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./competition-model');
const L=require('./competition-lifecycle');
const base=()=>M.cleanConfig({name:'Community Photo Competition',type:'photography',method:'online-submission',description:'A community photo challenge.',instructions:'Submit one original photograph.',contactEmail:'admin@muhammadiwelfare.org.au',terms:'Entrants agree to the published rules.',stages:['draft','coming-soon','submission-open','submission-closed','eligibility-review','completed'],schedule:{submissionOpen:'2026-11-01T00:00:00.000Z',submissionClose:'2027-01-01T00:00:00.000Z'}});
const form=()=>({competitionPhase:'submission',published:true,expiresAt:'2027-01-01T00:00:00.000Z',fields:[{id:'photo',type:'image'}]});
const now=Date.parse('2026-11-30T00:00:00.000Z');
test('public publication starts only at the configured safe stage',()=>{
 assert.equal(L.publishReadiness(base(),[],now),'coming-soon');
 const direct=M.cleanConfig({...base(),stages:['draft','submission-open','submission-closed','completed']});
 assert.throws(()=>L.publishReadiness(direct,[],now),/linked Form Builder/);
 assert.equal(L.publishReadiness(direct,[form()],now),'submission-open');
 assert.throws(()=>L.publishReadiness({...base(),terms:''},[],now),/terms/);
});
test('entry readiness rejects paid, member-only, team and child entry before their workflows exist',()=>{
 assert.doesNotThrow(()=>L.entryReadiness(base(),'submission-open',[form()],now));
 assert.throws(()=>L.entryReadiness({...base(),fees:{...base().fees,entry:5}},'submission-open',[form()],now),/Paid/);
 assert.throws(()=>L.entryReadiness({...base(),eligibility:{...base().eligibility,audience:'members'}},'submission-open',[form()],now),/Membership/);
 assert.throws(()=>L.entryReadiness(base(),'submission-open',[],now),/linked Form Builder/);
 const minors={...base(),eligibility:{...base().eligibility,guardianConsent:true}};
 assert.throws(()=>L.entryReadiness(minors,'submission-open',[form()],now),/Age and guardian/);
 assert.throws(()=>L.entryReadiness({...base(),eligibility:{...base().eligibility,teamMode:'team'}},'submission-open',[form()],now),/Team registration/);
 assert.throws(()=>L.entryReadiness({...base(),eligibility:{...base().eligibility,minAge:18}},'submission-open',[form()],now),/Age and guardian/);
});
test('stage movement follows configured order and stops before unfinished assessment',()=>{
 assert.equal(L.advance(base(),'coming-soon','submission-open',[form()],{now}).to,'submission-open');
 assert.equal(L.advance(base(),'submission-open','submission-closed',[],{now}).to,'submission-closed');
 assert.equal(L.advance(base(),'submission-closed','eligibility-review',[],{now}).to,'eligibility-review');
 assert.throws(()=>L.advance(base(),'eligibility-review','initial-judging',[],{now}),/not enabled/);
 const cancellable={...base(),stages:[...base().stages,'cancelled']};
 assert.throws(()=>L.advance(cancellable,'coming-soon','cancelled',[],{now}),/cancellation reason/);
 assert.equal(L.advance(cancellable,'coming-soon','cancelled',[],{reason:'Withdrawn',now}).to,'cancelled');
});
