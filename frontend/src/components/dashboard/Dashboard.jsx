import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import {dashboardAPI} from '../../utils/api';
import './monitor.css';
export default function Dashboard(){
    const [data,setData]=useState(null),[activity,setActivity]=useState([]),[error,setError]=useState('');
    async function load(){try{const [stats,events]=await Promise.all([dashboardAPI.getStats(),dashboardAPI.getActivity()]);setData(stats.data);setActivity(events.data.activity||[]);setError('');}catch(e){setError(e.message);}}
    useEffect(()=>{load();const timer=setInterval(load,30000);return()=>clearInterval(timer);},[]);
    const sites=data?.recentWebsites||[];
    const attention=sites.filter(site=>['down','recovering','suspect','unknown','delayed'].includes(site.lastStatus));
    return <DashboardLayout><main className="mx"><div className="mx-top"><div><small>OPERATIONS / OVERVIEW</small><h1>Monitor overview</h1><p>Current observations, incident history and check coverage.</p></div><Link to="/websites">Manage monitors ↗</Link></div>
        {error&&<p role="alert" className="mx-notice">{error} <button onClick={load}>Retry</button></p>}
        {data?<><div className="mx-metrics"><div><small>Monitors</small><strong>{sites.length}</strong></div><div><small>Operational</small><strong>{data.stats.upWebsites}</strong></div><div><small>Needs attention</small><strong>{attention.length}</strong></div><div><small>Mean check success</small><strong>{data.stats.averageUptime==null?'—':data.stats.averageUptime+'%'}</strong></div></div>
        <div className="mx-grid"><section><h2>{attention.length?'Needs attention':'Monitors'}</h2>{!sites.length?<p className="mx-empty">Add your first approved endpoint to begin monitoring.</p>:<div className="mx-table-wrap"><table><thead><tr><th>Service</th><th>State</th><th>Success</th><th>Coverage</th></tr></thead><tbody>{[...attention,...sites.filter(s=>!attention.includes(s))].map(site=><tr key={site._id}><td><Link to={'/websites/'+site._id}>{site.name}</Link></td><td className={'mx-state '+site.lastStatus}>{site.lastStatus}</td><td>{site.stats?.uptimePercent24h==null?'—':site.stats.uptimePercent24h+'%'}</td><td>{site.stats?.coverage==null?'—':site.stats.coverage+'%'}</td></tr>)}</tbody></table></div>}</section><aside><h2>Incident inbox</h2>{activity.length?activity.map(event=><article key={event._id}><small>{new Date(event.observedAt).toUTCString()}</small><h3>{event.kind==='opened'?'Incident opened':'Recovery confirmed'}</h3><p><Link to={'/websites/'+event.websiteId?._id}>{event.websiteId?.name||'Removed monitor'}</Link></p></article>):<p>No confirmed incidents.</p>}</aside></div></>:<p>{error?'Data unavailable':'Loading observations…'}</p>}</main></DashboardLayout>;
}
