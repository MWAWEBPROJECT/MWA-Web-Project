'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const V=require('./competition-voting');
const id='contest',entryId='a'.repeat(64),email='voter@example.org',identity={uid:'voter',email,email_verified:true};
function harness(){
 const now=Date.now(),records=new Map([['competitions/'+id,{publicVisibility:true,status:'community-voting',config:{name:'Logo',voting:{enabled:true,method:'one-per-person',limit:1,verification:true},schedule:{votingOpen:new Date(now-86400000).toISOString(),votingClose:new Date(now+86400000).toISOString()}}}],['competitionJudgingPackets/'+id+'/entries/'+entryId,{approved:true,formId:'form',reference:'MWA-1',title:'Entry A',description:'Reviewed',imageFieldId:'',entryReviewRevision:2}],['registrationForms/form/responses/'+entryId,{competitionId:id,eligibilityReview:{status:'eligible',revision:2}}]]);
 const snap=path=>({id:path.split('/').at(-1),exists:records.has(path),data:()=>records.get(path)}),db={doc:path=>({path,get:async()=>snap(path)}),collection:path=>({doc:()=>db.doc(path+'/audit-'+Math.random()),limit:max=>({get:async()=>{const docs=[...records.keys()].filter(key=>key.startsWith(path+'/')).slice(0,max).map(snap);return {size:docs.length,docs}}})}),runTransaction:async work=>work({get:async ref=>snap(ref.path),create:(ref,data)=>records.set(ref.path,data)})};
 return {db,records};
}
test('a verified visitor votes once for a reviewed eligible entry',async()=>{
 const {db}=harness();assert.equal((await V.list(db,id)).entries.length,1);
 assert.equal((await V.cast(db,identity,id,entryId)).recorded,true);
 await assert.rejects(V.cast(db,identity,id,entryId),error=>error.status===409);
 await assert.rejects(V.cast(db,{...identity,email_verified:false},id,entryId),error=>error.status===403);
});
test('closed vote and reversed eligibility cannot be cast',async()=>{
 const {db,records}=harness();const contest=records.get('competitions/'+id);
 records.set('competitions/'+id,{...contest,status:'final-judging'});
 await assert.rejects(V.list(db,id),error=>error.status===409);
 records.set('competitions/'+id,contest);records.set('registrationForms/form/responses/'+entryId,{competitionId:id,eligibilityReview:{status:'ineligible',revision:3}});
 assert.equal((await V.list(db,id)).entries.length,0);
 await assert.rejects(V.cast(db,identity,id,entryId),error=>error.status===409);
});
