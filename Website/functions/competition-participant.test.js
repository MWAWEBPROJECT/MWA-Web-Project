'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Participant=require('./competition-participant');
const I=require('./competition-identity');
const secret='p'.repeat(40),competitionId='my-competition',formId='my-form',entryId='e'.repeat(64);
function memory(){
 const rows=new Map([['competitions/'+competitionId,{status:'submission-open'}]]);
 const snapshot=path=>({id:path.split('/').at(-1),exists:rows.has(path),data:()=>rows.get(path)});
 const db={doc:path=>({path,get:async()=>snapshot(path),collection:name=>({limit:max=>({get:async()=>{const prefix=path+'/'+name+'/';const docs=[...rows.keys()].filter(key=>key.startsWith(prefix)&&!key.slice(prefix.length).includes('/')).slice(0,max).map(snapshot);return {size:docs.length,docs}}})})})};
 return {db,rows};
}
test('verified participant sees only their competition response and review status',async()=>{
 const {db,rows}=memory(),email='participant@example.org';
 const key=I.participantId(secret,competitionId,'submission','email\0'+email);
 rows.set('_competitionParticipantIndex/'+key+'/entries/'+entryId,{competitionId,phase:'submission',formId,responseId:entryId});
 rows.set('registrationForms/'+formId+'/responses/'+entryId,{competitionId,competitionPhase:'submission',contactVerification:{method:'email',contact:email},reference:'MWA-R-123',createdAt:'2026-11-30T00:00:00.000Z',eligibilityReview:{status:'eligible'},answers:{name:'Participant',privateImage:{fileId:'file'}},fields:[{id:'name',label:'Name',type:'text'},{id:'privateImage',label:'Image',type:'image'}],attachments:{privateImage:{name:'photo.jpg',type:'image/jpeg',key:'secret/path'}}});
 const result=await Participant.mine(db,{email,email_verified:true},competitionId,secret);
 assert.equal(result.items.length,1);assert.equal(result.items[0].reviewStatus,'eligible');assert.equal(result.items[0].files[0].name,'photo.jpg');assert.equal(JSON.stringify(result).includes('secret/path'),false);
 assert.deepEqual((await Participant.mine(db,{email:'other@example.org',email_verified:true},competitionId,secret)).items,[]);
 await assert.rejects(Participant.mine(db,{email,email_verified:false},competitionId,secret),error=>error.status===403);
});
test('a forged index entry cannot expose another verified contact response',async()=>{
 const {db,rows}=memory(),email='first@example.org';
 const key=I.participantId(secret,competitionId,'submission','email\0'+email);
 rows.set('_competitionParticipantIndex/'+key+'/entries/'+entryId,{competitionId,phase:'submission',formId,responseId:entryId});
 rows.set('registrationForms/'+formId+'/responses/'+entryId,{competitionId,competitionPhase:'submission',contactVerification:{method:'email',contact:'second@example.org'}});
 assert.deepEqual((await Participant.mine(db,{email,email_verified:true},competitionId,secret)).items,[]);
});
