import {useEffect,useState} from 'react';
import {useParams,Link} from 'react-router-dom';
import {CheckStrip} from './WebsiteDetails';
import './monitor.css';
export default function PublicStatus(){
    const {slug}=useParams(),[data,setData]=useState(null),[error,setError]=useState('');
    useEffect(()=>{let active=true;async function load(){try{const response=await fetch('/api/public/status/'+slug,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Status page unavailable');const json=await response.json();if(active){setData(json.data);setError('');}}catch(e){if(active)setError(e.message);}}load();const interval=setInterval(load,30000);return()=>{active=false;clearInterval(interval);};},[slug]);
    const good=data?.state==='up'&&!error;
    return <div className="mx-public-wrap"><main className="mx mx-public"><Link to="/">Hexatrix</Link><hr/><small>PUBLIC SERVICE STATUS</small><h1>{error?'Current status unknown':!data?'Loading status':good?'Service operational':data.state==='down'?'Service unavailable':'Status: '+data.state}</h1>
    {data&&<><p>Last observation {data.lastObserved?new Date(data.lastObserved).toUTCString():'not yet available'}</p><section className="mx-plot"><h2>{data.name}</h2><CheckStrip rows={data.history}/><p>Check success {data.success==null?'—':data.success+'%'} · Coverage {data.coverage==null?'—':data.coverage+'%'}</p></section></>}{error&&<p role="alert">{error}</p>}<Link to="/privacy">Privacy notice</Link></main></div>;
}
