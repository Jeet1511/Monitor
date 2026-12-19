import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, AlertCircle, ArrowUpRight, Circle, CheckCircle2 } from 'lucide-react';
export const displayState={up:'Operational',down:'Down',recovering:'Recovering',suspect:'Suspect',unknown:'Unknown',delayed:'Delayed',pending:'Pending',paused:'Paused',maintenance:'Maintenance',active:'Active',suspended:'Suspended',success:'Success',failure:'Failure',error:'Error'};
export const formatPercent=value=>value==null?'—':Number(value).toFixed(2).replace(/\.00$/,'')+'%';
export const fmtTime=value=>value?new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value)):'—';
export function useLoad(loader,interval=0){
 const ref=useRef(loader);ref.current=loader;const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[updated,setUpdated]=useState(null);const seq=useRef(0);
 const load=useCallback(async()=>{const request=++seq.current;setLoading(true);try{const result=await ref.current();if(request===seq.current){setData(result.data);setError('');setUpdated(new Date())}}catch(e){if(request===seq.current)setError(e.message)}finally{if(request===seq.current)setLoading(false)}},[]);
 useEffect(()=>{load();const timer=interval?setInterval(load,interval):null;return()=>{seq.current++;if(timer)clearInterval(timer)}},[load,interval]);
 return {data,error,loading,updated,load};
}
export function PageHead({eyebrow,title,description,actions}) {return <header className="hx-page-head"><div><span className="hx-kicker">{eyebrow}</span><h1>{title}</h1>{description&&<p>{description}</p>}</div>{actions&&<div className="hx-head-actions">{actions}</div>}</header>}
export function Refresh({loading,onClick,updated}){return <button className="hx-button hx-secondary" disabled={loading} onClick={onClick} title={updated?'Last refreshed '+updated.toLocaleTimeString():'Refresh data'}><RefreshCw className={loading?'hx-spin':''} size={16}/>{loading?'Refreshing':'Refresh'}</button>}
export function ErrorNotice({error,onRetry}){return error?<div role="alert" className="hx-error"><AlertCircle size={19}/><span>{error}</span>{onRetry&&<button className="hx-button" onClick={onRetry}>Retry</button>}</div>:null}
export function Badge({state}){return <span className={'hx-state hx-state-'+state}><span/>{displayState[state]||state}</span>}
export function Stat({label,value,detail,icon:Icon}){return <div className="hx-stat"><div className="hx-stat-head">{label}{Icon&&<Icon size={17}/>}</div><strong key={String(value)} className="hx-number">{value}</strong>{detail&&<span>{detail}</span>}</div>}
export function CheckRail({items=[],size=24}){let cells=Array.from({length:size},(_,i)=>items[items.length-size+i]);return <div className="hx-checkrail" aria-label={items.length?'Recent check results':'No scheduled results'}>{cells.map((item,i)=><span key={item?.scheduledAt||i} className={'hx-cell hx-cell-'+(item?.status||'empty')} title={item?fmtTime(item.scheduledAt)+' · '+(displayState[item.status]||item.status):'No observation'} style={{'--delay':Math.min(i*10,180)+'ms'}} />)}</div>}
export function Blank({title,description,action}){return <div className="hx-blank"><div className="hx-blank-icon"><Circle size={26}/><CheckCircle2 size={17}/></div><h3>{title}</h3><p>{description}</p>{action}</div>}
export function LinkButton({children,...props}){return <a className="hx-button hx-secondary" {...props}>{children}<ArrowUpRight size={15}/></a>}
