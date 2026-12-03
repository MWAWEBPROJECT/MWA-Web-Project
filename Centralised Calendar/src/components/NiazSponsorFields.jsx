import React from 'react';

/** Shared Sponsor Directory contact fields used in directory and event-card creation. */
export default function NiazSponsorFields({value,onChange}){
 const update=(key,next)=>onChange({...value,[key]:next});
 return <>
  {[['name','Name'],['email','Email'],['phone','Mobile']].map(([key,label])=><label key={key}>{label}<input type={key==='email'?'email':'text'} required={key==='name'} maxLength={key==='name'?160:key==='email'?254:30} value={value[key]||''} onChange={event=>update(key,event.target.value)}/></label>)}
  <label>Internal notes<textarea maxLength={2000} value={value.notes||''} onChange={event=>update('notes',event.target.value)}/></label>
  <label className="registration-check"><input type="checkbox" disabled={!!value.ownerKey} checked={value.publicConsent===true} onChange={event=>update('publicConsent',event.target.checked)}/>Explicit consent to show name publicly</label>
  <label className="registration-check"><input type="checkbox" checked={value.active!==false} onChange={event=>update('active',event.target.checked)}/>Active sponsor (uncheck to make inactive)</label>
  {value.ownerKey&&<p>Verified sponsors manage their own public-name consent. Saving does not clear a pending name-review flag.</p>}
 </>;
}
