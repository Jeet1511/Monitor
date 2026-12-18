import {useEffect,useState} from 'react';
import {Link,useParams,useNavigate} from 'react-router-dom';
import {websitesAPI} from '../../utils/api';
import DashboardLayout from './DashboardLayout';
import './monitor.css';
const labels={up:'Operational',down:'Down',suspect:'Suspect',recovering:'Recovering',unknown:'Unknown',delayed:'Monitoring delayed',pending:'Pending first check',paused:'Paused',maintenance:'Maintenance'};
const utc=time=>time?new Date(time).toISOString().slice(0,16).replace('T',' ')+' UTC':'—';
const metric=value=>value==null?'—':String(value);
export function CheckStrip({rows=[]}){
    return <div className="mx-strip" aria-label="Recent check history">{Array.from({length:24},(_,i)=>rows[rows.length-24+i]).map((row,i)=>
        <span key={i} className={row?.status||'missing'} title={row?utc(row.scheduledAt)+' · '+row.status:'No observation'} />)}</div>;
}
function Plot({rows}){
    const values=rows.slice(-60), max=Math.max(100,...values.filter(row=>row.status==='up').map(row=>row.responseTime||0));
    const point=(row,i)=>[values.length<2?400:i/(values.length-1)*800,174-(row.responseTime/max)*155];
    let segment='', paths=[];
    values.forEach((row,i)=>{
        if(row.status!=='up'){if(segment)paths.push(segment);segment='';return;}
        const [x,y]=point(row,i);segment+=segment?' L'+x+' '+y:'M'+x+' '+y;
    });if(segment)paths.push(segment);
    return <svg viewBox="0 0 800 180" preserveAspectRatio="none" className="mx-chart" role="img" aria-label="Successful response times. Failed checks break the line.">
        {[20,58,96,134,174].map(y=><path key={y} d={'M0 '+y+'H800'} stroke="currentColor" opacity=".18" strokeDasharray="4 6"/>)}
        {paths.map((d,i)=><path key={i} d={d} fill="none" stroke="#C1FC48" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}
        {values.map((row,i)=>{const [x,y]=point(row,i);return row.status==='up'?<circle key={i} cx={x} cy={y} r="3.5" fill="#C1FC48"/>:row.status==='down'?<path key={i} d={'M'+(x-5)+' 84l10 10m0-10-10 10'} stroke="#FF8069" strokeWidth="2"/>:null})}
    </svg>;
}
export default function WebsiteDetails(){
    const {id}=useParams();const navigate=useNavigate();
    const [payload,setPayload]=useState(null),[period,setPeriod]=useState('24h'),[failure,setFailure]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[allChecks,setAllChecks]=useState(false);
    const load=async()=>{try{const [site,history]=await Promise.all([websitesAPI.getOne(id),websitesAPI.history(id,period)]);
        setPayload({...site.data,...history.data});setFailure('');}catch(error){setFailure(error.message);}};
    useEffect(()=>{setPayload(null);load();const timer=setInterval(load,30000);return()=>clearInterval(timer);},[id,period]);
    const action=async(fn)=>{setBusy(true);setNotice('');try{const result=await fn();setNotice(result||'Saved.');await load();}catch(error){setNotice(error.message);}finally{setBusy(false);}};
    if(!payload)return <DashboardLayout><main className="mx"><Link to="/websites">← Monitors</Link><h1>{failure?'Unable to load monitor':'Loading monitor'}</h1>{failure&&<><p>{failure}</p><button onClick={load}>Retry</button></>}</main></DashboardLayout>;
    const {website,history,incidents}=payload;const rows=history.logs||[];const timeline=history.timeline||rows;
    return <DashboardLayout><main className="mx">
        <Link className="mx-back" to="/websites">← Monitors</Link>
        <div className="mx-top"><div><small>MONITOR / {website.category}</small><h1>{website.name}</h1><p className="mx-mono">{website.monitoring?.method} · Every {website.monitoring?.interval} min · Last observation {utc(website.lastScheduledAt)}</p></div>
        <div className="mx-actions"><button disabled={busy} onClick={()=>action(async()=>{const value=await websitesAPI.ping(id);return 'Diagnostic: '+value.data.diagnostic.reason+' · '+value.data.diagnostic.responseTime+' ms';})}>Check now</button><button disabled={busy} onClick={()=>action(()=>websitesAPI.update(id,{isActive:!website.isActive}))}>{website.isActive?'Pause':'Resume'}</button></div></div>
        {failure&&<p role="alert" className="mx-notice">Monitoring data could not refresh. {failure}</p>}{notice&&<p role="status" className="mx-notice">{typeof notice==='string'?notice:'Updated.'}</p>}
        <div className="mx-period" aria-label="History window">{['24h','7d','30d'].map(window=><button key={window} aria-pressed={period===window} onClick={()=>setPeriod(window)}>{window}</button>)}</div>
        <div className="mx-grid"><section>
            <div className="mx-metrics"><div><small>Current state</small><strong className={'mx-state '+history.state}>{labels[history.state]||history.state}</strong></div><div><small>Check success</small><strong>{metric(history.success)}{history.success!=null?'%':''}</strong></div><div><small>Coverage</small><strong>{metric(history.coverage)}{history.coverage!=null?'%':''}</strong></div><div><small>Median</small><strong>{metric(history.median)}{history.median!=null?' ms':''}</strong></div></div>
            <div className="mx-plot"><div className="mx-row"><h2>Response time</h2><small>SUCCESSFUL CHECKS · MS</small></div>{rows.length?<Plot rows={timeline}/>:<p className="mx-empty">Waiting for scheduled observations.</p>}<CheckStrip rows={timeline}/><p>{history.pass} passed · {history.fail} failed · {history.missing} missing</p><p className="mx-mono">{utc(history.from)} → {utc(history.to)}</p></div>
            </section><section className="mx-ledger"><h2>Checks</h2><div className="mx-table-wrap"><table><thead><tr><th>Time</th><th>Result</th><th>HTTP</th><th>Elapsed</th></tr></thead><tbody>{rows.slice(allChecks?-50:-8).reverse().map(row=><tr key={row._id}><td>{utc(row.scheduledAt)}</td><td className={'mx-state '+row.status}>{row.reason}</td><td>{metric(row.statusCode)}</td><td>{metric(row.responseTime)} ms</td></tr>)}</tbody></table></div>
            {!rows.length&&<p>No scheduled results in this window.</p>}{rows.length>8&&<button onClick={()=>setAllChecks(value=>!value)}>{allChecks?"Show fewer checks":"Show more checks"}</button>}
        </section><aside><h2>Incident timeline</h2>{incidents?.length?incidents.map(event=><article key={event._id}><small>{utc(event.observedAt)}</small><h3>{event.kind==='opened'?'Incident confirmed':'Recovery confirmed'}</h3><p>{event.reason}</p></article>):<p className="mx-empty">No confirmed incidents.</p>}
        <div className="mx-share"><h2>Public status</h2><p>Share the monitor name, state and check history. Check that the display name contains no private information.</p>
        {website.publicSlug?<><Link to={'/status/'+website.publicSlug}>Open public page ↗</Link><button disabled={busy} onClick={()=>action(()=>websitesAPI.publish(id,false))}>Unpublish</button></>:<button disabled={busy} onClick={()=>{if(confirm('Publish the monitor display name and availability?'))action(()=>websitesAPI.publish(id,true));}}>Publish status</button>}
        </div><button className="mx-danger" disabled={busy} onClick={()=>{if(confirm('Delete this monitor and its check history?'))action(async()=>{await websitesAPI.delete(id);navigate('/websites');});}}>Delete monitor</button></aside></div>
    </main></DashboardLayout>;
}
