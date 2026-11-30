'use strict';
const I=require('./competition-identity');
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const validId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value);

function verifiedContact(identity){
 if(identity?.email_verified===true&&identity.email)return {method:'email',contact:I.email(identity.email)};
 if(identity?.firebase?.sign_in_provider==='phone'&&identity.phone_number)return {method:'mobile',contact:I.phone(identity.phone_number)};
 fail(403,'Sign in with your verified email or mobile to see your entries.');
}

async function mine(db,identity,competitionId,secret){
 if(!validId(competitionId))fail(400,'Choose a competition.');
 const {method,contact}=verifiedContact(identity);
 const competition=await db.doc('competitions/'+competitionId).get();
 if(!competition.exists)fail(404,'Competition not found.');
 const items=[];
 for(const phase of ['registration','submission']){
  const indexId=I.participantId(secret,competitionId,phase,method+'\0'+contact);
  const refs=await db.doc('_competitionParticipantIndex/'+indexId).collection('entries').limit(501).get();
  if(refs.size>500)fail(409,'Your history is too large to display here. Contact MWA for an export.');
  for(const row of refs.docs){
   const link=row.data();
   if(link.competitionId!==competitionId||link.phase!==phase||!validId(link.formId)||!validId(link.responseId))continue;
   const response=await db.doc('registrationForms/'+link.formId+'/responses/'+link.responseId).get();
   if(!response.exists)continue;
   const data=response.data();
   if(data.competitionId!==competitionId||data.competitionPhase!==phase||data.contactVerification?.method!==method||data.contactVerification?.contact!==contact)continue;
   items.push({id:response.id,reference:data.reference,phase,createdAt:data.createdAt,categoryId:data.eligibility?.categoryId||null,reviewStatus:data.eligibilityReview?.status||'pending',attendanceStatus:data.attendance?.status||null,answers:data.answers||{},fields:(data.fields||[]).filter(field=>field.type!=='image').map(field=>({id:field.id,label:field.label,type:field.type})),files:Object.entries(data.attachments||{}).map(([fieldId,file])=>({fieldId,name:file.name,type:file.type}))});
  }
 }
 items.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
 return {competitionId,items};
}
module.exports={mine,verifiedContact};
