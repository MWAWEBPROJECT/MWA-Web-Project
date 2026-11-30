'use strict';
const Engine=require('./competition-engine');
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const validId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value);
const packetPath=id=>'competitionJudgingPackets/'+id+'/entries';
const scorePath=id=>'competitionAssessments/'+id+'/scores';
const votePath=id=>'competitionVotes/'+id+'/ballots';
const resultPath=id=>'competitionResults/'+id;
async function calculate(db,competitionId){
 if(!validId(competitionId))fail(400,'Choose a competition.');
 const competition=await db.doc('competitions/'+competitionId).get();
 if(!competition.exists)fail(404,'Competition not found.');
 const record=competition.data();if(record.status!=='awaiting-approval')fail(409,'Move the competition to Awaiting Approval before calculating results.');
 const packets=await db.collection(packetPath(competitionId)).where('approved','==',true).limit(501).get();
 if(packets.size>500||!packets.size)fail(409,'Choose 1 to 500 approved entries for results.');
 const judges=await db.collection('competitionJudgeAssignments/'+competitionId+'/judges').limit(101).get();
 if(judges.size>100)fail(409,'Too many judges for one result round.');
 const activeJudges=new Set(judges.docs.filter(doc=>doc.data().active===true&&doc.data().status==='accepted').map(doc=>doc.id));
 const entries=[];
 for(const packet of packets.docs){
  const row=packet.data(),entry=await db.doc('registrationForms/'+row.formId+'/responses/'+packet.id).get();
  if(!entry.exists||entry.data().competitionId!==competitionId||entry.data().eligibilityReview?.status!=='eligible'||entry.data().eligibilityReview?.revision!==row.entryReviewRevision)continue;
  const scores=await db.collection(scorePath(competitionId)).where('entryId','==',packet.id).limit(101).get();
  if(scores.size>100)fail(409,'Too many judge assessments for one entry.');
  const assessments=scores.docs.map(doc=>doc.data()).filter(score=>score.final===true&&activeJudges.has(score.judgeId)&&score.packetRevision===row.revision);
  let votes=0;
  if(record.config.scoring.voting){
   const count=await db.collection(votePath(competitionId)).where('entryId','==',packet.id).where('valid','==',true).count().get();
   votes=count.data().count;
  }
  entries.push({id:packet.id,eligible:true,assessments,votes,automaticScore:row.automaticScore||0});
 }
 if(!entries.length)fail(409,'No currently eligible reviewed entries remain.');
 const snapshot=Engine.calculate(record.config,entries);
 return {competitionId,configVersion:record.configVersion,competitionRevision:record.revision,...snapshot};
}
async function savePreview(db,actor,competitionId,revision,canManage){
 const permitted=await db.doc('competitions/'+competitionId).get();
 if(!permitted.exists||!canManage(actor,permitted.data()))fail(403,'Competition Management access is required.');
 const snapshot=await calculate(db,competitionId);
 if(snapshot.competitionRevision!==revision)fail(409,'This competition changed. Reload before calculating.');
 const stamp=new Date().toISOString(),ref=db.doc(resultPath(competitionId));
 await db.runTransaction(async tx=>{
  const [current,previous]=await Promise.all([tx.get(db.doc('competitions/'+competitionId)),tx.get(ref)]);
  if(!current.exists||current.data().status!=='awaiting-approval'||current.data().revision!==revision||current.data().configVersion!==snapshot.configVersion)fail(409,'The competition changed. Recalculate results.');
  if(previous.exists&&previous.data().approvedAt)fail(409,'Approved results cannot be replaced.');
  tx.set(ref,{...snapshot,approvedAt:null,approvedBy:null,selectedWinnerEntryId:null,preparedAt:stamp,preparedBy:actor.uid,revision:(previous.data()?.revision||0)+1});
  tx.create(db.collection('auditLog').doc(),{module:'competitions',entityType:'competition-result',entityId:competitionId,competitionId,action:'competition.results_calculated',userId:actor.uid,userEmail:actor.email,timestamp:stamp,digest:snapshot.digest});
 });
 return {result:{...snapshot,approvedAt:null}};
}
async function approve(db,actor,competitionId,{digest,selectedWinnerEntryId,reason},ownerEmail){
 if(actor.email!==ownerEmail)fail(403,'Only the MWA Super Admin can approve competition results.');
 if(typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest)||typeof reason!=='string'||reason.length>1000)fail(400,'Review the result digest and approval note.');
 return db.runTransaction(async tx=>{
  const competition=await tx.get(db.doc('competitions/'+competitionId)),ref=db.doc(resultPath(competitionId)),previous=await tx.get(ref);
  if(!competition.exists||competition.data().status!=='awaiting-approval'||!previous.exists||previous.data().approvedAt)fail(409,'Results are not awaiting approval.');
  const result=previous.data();if(result.digest!==digest||result.competitionRevision!==competition.data().revision||result.configVersion!==competition.data().configVersion)fail(409,'Results changed. Recalculate before approval.');
  if(result.requiresTieDecision&&!reason.trim())fail(400,'Record how the winner-line tie was resolved.');
  const winners=result.rows.filter(row=>row.rank<=result.winnerCount);
  if(winners.length!==result.winnerCount&&!selectedWinnerEntryId)fail(400,'Choose an entry for the tied winner position.');
  if(selectedWinnerEntryId&&!winners.some(row=>row.entryId===selectedWinnerEntryId))fail(400,'Choose a tied entry from the calculated winner group.');
  const stamp=new Date().toISOString(),updated={approvedAt:stamp,approvedBy:actor.uid,selectedWinnerEntryId:selectedWinnerEntryId||winners[0]?.entryId||null,approvalReason:reason.trim(),revision:result.revision+1};
  tx.update(ref,updated);tx.create(db.collection('auditLog').doc(),{module:'competitions',entityType:'competition-result',entityId:competitionId,competitionId,action:'competition.results_approved',userId:actor.uid,userEmail:actor.email,timestamp:stamp,digest,selectedWinnerEntryId:updated.selectedWinnerEntryId,reason:updated.approvalReason});
  return {result:{...result,...updated}};
 });
}
async function current(db,competitionId,publicOnly=false){
 if(!validId(competitionId))fail(400,'Choose a competition.');
 const [competition,snap]=await Promise.all([db.doc('competitions/'+competitionId).get(),db.doc(resultPath(competitionId)).get()]);
 if(!competition.exists||!snap.exists)fail(404,'Results are not available.');
 if(publicOnly){if(!['results-published','award-distribution','completed','archived'].includes(competition.data().status)||!snap.data().approvedAt)fail(404,'Results are not published.');const rows=await Promise.all(snap.data().rows.map(async row=>{const packet=await db.doc(packetPath(competitionId)+'/'+row.entryId).get();return {entryId:row.entryId,rank:row.rank,title:packet.exists&&packet.data().approved?packet.data().title:'Reviewed entry'}}));return {rows,winnerEntryId:snap.data().selectedWinnerEntryId};}
 return {result:snap.data()};
}
module.exports={calculate,savePreview,approve,current};
