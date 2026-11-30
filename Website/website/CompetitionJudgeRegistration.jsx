import React,{useEffect,useState} from 'react';
import {ArrowLeft,ShieldCheck} from 'lucide-react';
import {useAuth} from '@calendar/contexts/AuthContext.jsx';
import {auth} from '@calendar/firebase/firebase.js';
import {createUserWithEmailAndPassword,reload,sendEmailVerification,sendPasswordResetEmail,signInWithEmailAndPassword,signOut} from 'firebase/auth';
import './competition-public.css';

const competitionId=new URLSearchParams(location.search).get('competition')||'';
const statement='I have disclosed any personal, family, professional or financial relationship, or other circumstance that could affect my impartiality in this competition.';
const authMessage=error=>({
 'auth/email-already-in-use':'An account already uses this email. Sign in with its password or Google account.',
 'auth/invalid-email':'Enter a valid email address.',
 'auth/invalid-credential':'The email or password was not accepted.',
 'auth/wrong-password':'The email or password was not accepted.',
 'auth/weak-password':'Choose a stronger password.',
 'auth/too-many-requests':'Too many attempts. Please try again later.',
 'auth/user-not-found':'Check the email address or create an account.',
 'auth/operation-not-allowed':'Email and password sign-in is not enabled for this site. Contact MWA.',
 'auth/unauthorized-domain':'This site is not authorised for sign-in. Contact MWA.'
})[error?.code]||'Sign-in could not be completed. Please try again or contact MWA.';

export default function CompetitionJudgeRegistration(){
 const session=useAuth();
 const [invitation,setInvitation]=useState(null),[hasConflict,setHasConflict]=useState(null),[details,setDetails]=useState(''),[agree,setAgree]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[showUpdate,setShowUpdate]=useState(false);
 const [mode,setMode]=useState('register'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[verified,setVerified]=useState(false);

 async function request(path,body){
  const user=auth.currentUser;
  if(!user)throw Error('Sign in with the invited email address.');
  const response=await fetch('/api/competitions/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+await user.getIdToken(),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Judging invitation is unavailable.');
  return data.invitation;
 }
 useEffect(()=>{
  if(session.loading)return;
  window.mwaPageReady?.();
  const user=session.user;
  setVerified(user?.emailVerified===true);
  setInvitation(null);
  if(!user||!user.emailVerified)return;
  let active=true;
  setBusy(true);setError('');
  request('judge-invitation?id='+encodeURIComponent(competitionId)).then(result=>{if(active)setInvitation(result)}).catch(problem=>{if(active)setError(problem.message)}).finally(()=>{if(active)setBusy(false)});
  return()=>{active=false};
 },[session.loading,session.user?.uid,session.user?.emailVerified]);
 async function submit(event){
  event.preventDefault();setBusy(true);setError('');setNotice('');
  try{const result=await request('judge-declaration',{id:competitionId,hasConflict,details,agree});setInvitation(result);setShowUpdate(false);setNotice(result.status==='accepted'?'Your declaration is recorded. MWA will notify you when judging opens.':'Your conflict has been recorded. Judging access is on hold while the coordinator reviews it.')}
  catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 async function authenticate(event){
  event.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   if(mode==='register'&&password.length<12)throw Error('Use a password of at least 12 characters.');
   const result=mode==='register'?await createUserWithEmailAndPassword(auth,email.trim(),password):await signInWithEmailAndPassword(auth,email.trim(),password);
   setPassword('');
   if(mode==='register'){await sendEmailVerification(result.user);setNotice('Check your inbox for the Firebase verification email. Then return here and select “I verified my email”.')}
  }catch(problem){setError(problem.code?authMessage(problem):problem.message)}finally{setBusy(false)}
 }
 async function verifyEmail(){
  setBusy(true);setError('');
  try{
   await reload(auth.currentUser);
   await auth.currentUser.getIdToken(true);
   if(!auth.currentUser.emailVerified)throw Error('Your email is not verified yet. Open the verification email and try again.');
   setVerified(true);
   setInvitation(await request('judge-invitation?id='+encodeURIComponent(competitionId)));
   setNotice('Email verified. Please complete your conflict declaration.');
  }catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 async function resendVerification(){
  setBusy(true);setError('');setNotice('');
  try{await sendEmailVerification(auth.currentUser);setNotice('Another verification email has been sent. Check your inbox and spam folder.')}
  catch(problem){setError(authMessage(problem))}finally{setBusy(false)}
 }
 async function resetPassword(){
  if(!email.trim()){setError('Enter your invited email address first.');return}
  setBusy(true);setError('');setNotice('');
  try{await sendPasswordResetEmail(auth,email.trim());setNotice('If an email/password account exists for that address, a password reset email has been sent.')}
  catch(problem){setError(authMessage(problem))}finally{setBusy(false)}
 }
 async function loginWithGoogle(){setBusy(true);setError('');try{await session.loginWithGoogle()}catch(problem){setError(authMessage(problem))}finally{setBusy(false)}}

 return <main id="competitions-main" className="competition-public wrap competition-judge-registration">
  <a className="competition-public-back" href="/competitions/" aria-label="All competitions"><ArrowLeft size={20}/></a>
  <div className="eyebrow">MWA · COMPETITION JUDGING</div><h1>Judge registration</h1>
  <section className="competition-public-detail"><ShieldCheck size={32} aria-hidden="true"/>
   <p>This invitation is for the email address chosen by the competition coordinator. Sign in with and verify that exact address before declaring a conflict of interest. Registration does not yet grant access to entries.</p>
   {error&&<p className="competition-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {!session.user?<div className="competition-judge-signin">
    <div className="registration-actions"><button type="button" className={mode==='register'?'btn':'btn alt'} onClick={()=>{setMode('register');setError('')}}>Create account</button><button type="button" className={mode==='signin'?'btn':'btn alt'} onClick={()=>{setMode('signin');setError('')}}>Sign in</button></div>
    <form onSubmit={authenticate}><label>Email used for your invitation<input type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)}/></label><label>Password<input type="password" autoComplete={mode==='register'?'new-password':'current-password'} minLength={mode==='register'?12:undefined} required value={password} onChange={event=>setPassword(event.target.value)}/></label><button type="submit" className="btn" disabled={busy}>{mode==='register'?'Create account and verify email':'Sign in with email'}</button>{mode==='signin'&&<button type="button" className="btn alt" disabled={busy} onClick={resetPassword}>Forgot password?</button>}</form>
    <p>Already use Google with the invited email? <button type="button" className="btn alt" disabled={busy} onClick={loginWithGoogle}>Sign in with Google</button></p>
   </div>:<><p>Signed in as <strong>{session.user.email}</strong>. <button type="button" className="btn alt" onClick={()=>signOut(auth)}>Use a different account</button></p>
    {!verified?<div><p>Verify this email address before opening your judging invitation.</p><div className="registration-actions"><button type="button" className="btn" disabled={busy} onClick={verifyEmail}>I verified my email</button><button type="button" className="btn alt" disabled={busy} onClick={resendVerification}>Resend verification email</button></div></div>:<>
     {busy&&<p role="status">Checking your invitation…</p>}
     {invitation&&<><h2>{invitation.competitionName}</h2><p>Status: <strong>{invitation.status.replaceAll('-',' ')}</strong></p>
      {invitation.status==='accepted'&&!showUpdate&&<button type="button" className="btn alt" onClick={()=>{setHasConflict(true);setShowUpdate(true)}}>Declare a new conflict</button>}
      {(invitation.status==='invited'||invitation.status==='accepted'&&showUpdate)?<form onSubmit={submit} className="competition-judge-declaration"><fieldset disabled={busy}><legend>Conflict of interest declaration</legend><p>Disclose any circumstance that could affect your impartiality, including relationships with participants or an interest in an entry.</p><label className="competition-judge-radio"><input type="radio" name="conflict" checked={hasConflict===false} onChange={()=>setHasConflict(false)}/> I have no conflict to declare</label><label className="competition-judge-radio"><input type="radio" name="conflict" checked={hasConflict===true} onChange={()=>setHasConflict(true)}/> I need to declare a conflict</label>{hasConflict&&<label>Describe the conflict *<textarea required maxLength={1500} value={details} onChange={event=>setDetails(event.target.value)}/></label>}<label className="competition-judge-radio"><input type="checkbox" required checked={agree} onChange={event=>setAgree(event.target.checked)}/>{statement}</label><div className="registration-actions"><button type="button" className="btn alt" onClick={()=>{setHasConflict(null);setDetails('');setAgree(false)}}>Clear</button><a className="btn alt" href="/competitions/">Cancel</a><button className="btn" type="submit" disabled={hasConflict===null||!agree||hasConflict&&!details.trim()}>Submit declaration</button></div></fieldset></form>:<p>{invitation.status==='conflict-review'?'Your declared conflict is awaiting coordinator review. You cannot access entries.':invitation.status==='accepted'?'Your judge registration is recorded. Judging materials will become available when the competition enters its assessment stage.':'Contact MWA about this invitation.'}</p>}
     </>}
    </>}
   </>}
  </section>
 </main>;
}
