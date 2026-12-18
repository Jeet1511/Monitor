import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import AddWebsiteModal from './AddWebsiteModal';
import {websitesAPI} from '../../utils/api';
import './monitor.css';
const percent=value=>value==null?'—':value+'%';
export default function WebsitesList(){
    const [sites,setSites]=useState([]),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[search,setSearch]=useState(''),[editing,setEditing]=useState(null),[open,setOpen]=useState(false);
    async function load(){try{const response=await websitesAPI.getAll();setSites(response.data.websites);setError('');}catch(e){setError(e.message);}finally{setLoaded(true);}}
    useEffect(()=>{load();const timer=setInterval(load,30000);return()=>clearInterval(timer);},[]);
    const filtered=sites.filter(site=>site.name.toLowerCase().includes(search.toLowerCase())||site.url.toLowerCase().includes(search.toLowerCase()));
    async function save(data){if(editing)await websitesAPI.update(editing._id,data);else await websitesAPI.create(data);await load();}
    return <DashboardLayout><main className="mx"><div className="mx-top"><div><small>OPERATIONS</small><h1>Monitors</h1><p>Manage approved endpoints and view their measured status.</p></div><button onClick={()=>{setEditing(null);setOpen(true);}}>＋ Add monitor</button></div>
    <label className="mx-search">Find a monitor<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name or endpoint"/></label>
    {error&&<p role="alert" className="mx-notice">{error} <button onClick={load}>Retry</button></p>}
    {!loaded?<p>Loading monitors…</p>:!filtered.length?<p className="mx-empty">{search?'No matching monitors.':'No monitors yet. Add an approved endpoint to begin.'}</p>:<div className="mx-list">
    {filtered.map(site=><section key={site._id} className="mx-list-item"><div><Link className="mx-list-title" to={'/websites/'+site._id}>{site.name}</Link><p className="mx-mono">{site.url}</p></div><div><small>STATE</small><strong className={'mx-state '+site.lastStatus}>{site.lastStatus}</strong></div><div><small>SUCCESS</small><strong>{percent(site.stats?.uptimePercent24h)}</strong></div><div><small>COVERAGE</small><strong>{percent(site.stats?.coverage)}</strong></div><button onClick={()=>{setEditing(site);setOpen(true);}}>Edit</button></section>)}</div>}
    <AddWebsiteModal isOpen={open} editWebsite={editing} onClose={()=>{setOpen(false);setEditing(null);}} onSubmit={save}/></main></DashboardLayout>;
}
