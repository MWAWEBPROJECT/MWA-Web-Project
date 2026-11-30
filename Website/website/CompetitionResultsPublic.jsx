import React,{useEffect,useState} from 'react';
export default function CompetitionResultsPublic({competitionId}){
 const [result,setResult]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;fetch('/api/competitions/results/public?id='+encodeURIComponent(competitionId),{cache:'no-store'}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error||'Results are unavailable.');return data}).then(data=>{if(active)setResult(data)}).catch(problem=>{if(active)setError(problem.message)});return()=>{active=false}},[competitionId]);
 return <section className="competition-public-results"><h2>Results</h2>{error&&<p role="alert">{error}</p>}{!result&&!error&&<p role="status">Loading approved results…</p>}{result&&<ol>{result.rows.map(row=><li key={row.entryId}><strong>{row.title}</strong> · rank {row.rank}{row.entryId===result.winnerEntryId?' · Winner':''}</li>)}</ol>}</section>;
}
