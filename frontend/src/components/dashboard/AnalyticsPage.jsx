import {useEffect,useState} from 'react';
import DashboardLayout from './DashboardLayout';
import {websitesAPI} from '../../utils/api';
import {Link} from 'react-router-dom';
import './monitor.css';
export default function AnalyticsPage(){
    const [sites,setSites]=useState([]),[selected,setSelected]=useState(''),[window,setWindow]=useState('24h'),[history,setHistory]=useState(null),[error,setError]=useState('');
    useEffect(()=>{websitesAPI.getAll().then(response=>{setSites(response.data.websites);setSelected(response.data.websites[0]?._id||'');}).catch(e=>setError(e.message));},[]);
    useEffect(()=>{if(!selected)return;let cancelled=false;setHistory(null);websitesAPI.history(selected,window).then(response=>{if(!cancelled){setHistory(response.data.history);setError('');}}).catch(e=>!cancelled&&setError(e.message));return()=>{cancelled=true;};},[selected,window]);
    const format=(value,unit)=>value==null?'—':value+unit;
    return <DashboardLayout><main className="mx"><small>OBSERVATIONS</small><h1>Check analytics</h1><p>Availability and latency calculated from scheduled observations.</p><label className="mx-search">Monitor<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select monitor</option>{sites.map(site=><option key={site._id} value={site._id}>{site.name}</option>)}</select></label>
        <div className="mx-period">{['24h','7d','30d'].map(value=><button aria-pressed={value===window} key={value} onClick={()=>setWindow(value)}>{value}</button>)}</div>
        {error&&<p role="alert">{error}</p>}{history?<><div className="mx-metrics">{[['Check success',format(history.success,'%')],['Coverage',format(history.coverage,'%')],['Median latency',format(history.median,' ms')],['P95 latency',format(history.p95,' ms')]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><section className="mx-plot"><h2>Observation breakdown</h2><div className="mx-strip">{[['up',history.pass],['down',history.fail],['missing',history.missing]].filter(([,n])=>n>0).map(([kind,n])=><span title={n+' '+kind} key={kind} className={kind} style={{flex:n}}/>)}</div><p>{history.pass} passed · {history.fail} failed · {history.missing} missing</p><Link to={'/websites/'+selected}>Open check ledger ↗</Link></section></>:<p>{selected?'Loading window…':'Add a monitor to see analytics.'}</p>}</main></DashboardLayout>;
}
