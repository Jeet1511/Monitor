import {useState,useEffect,useRef} from 'react';
import './monitor.css';
export default function AddWebsiteModal({isOpen,onClose,onSubmit,editWebsite}){
    const [error,setError]=useState(''),[busy,setBusy]=useState(false);const dialog=useRef(null);
    const [form,setForm]=useState({});
    useEffect(()=>{if(!isOpen)return;setForm({name:editWebsite?.name||'',url:editWebsite?.url||'',interval:Math.max(5,editWebsite?.monitoring?.interval||5),timeout:Math.min(10,editWebsite?.monitoring?.timeout||10),method:editWebsite?.monitoring?.method==='HEAD'?'HEAD':'GET',codes:editWebsite?.expected?.statusCodes?.join(', ')||'200, 201, 204',maintenance:editWebsite?.maintenance?.enabled||false});setError('');dialog.current?.showModal();},[isOpen,editWebsite]);
    if(!isOpen)return null;
    const field=(key,value)=>setForm(current=>({...current,[key]:value}));
    return <dialog className="mx mx-dialog" ref={dialog} onCancel={onClose}><form onSubmit={async(event)=>{event.preventDefault();setBusy(true);setError('');try{
        await onSubmit({name:form.name,url:form.url,monitoring:{interval:Number(form.interval),timeout:Number(form.timeout),method:form.method,followRedirects:false},expected:{statusCodes:form.codes.split(',').map(n=>Number(n.trim()))},maintenance:{enabled:form.maintenance}});onClose();
    }catch(e){setError(e.message);}finally{setBusy(false);}}}>
        <div className="mx-row"><h2>{editWebsite?'Edit monitor':'Add monitor'}</h2><button type="button" onClick={onClose}>Close</button></div>
        <p>During the free pilot, the operator must approve the exact HTTPS endpoint before monitoring.</p>
        <label>Display name<input autoFocus required maxLength={100} value={form.name||''} onChange={e=>field('name',e.target.value)}/></label>
        <label>HTTPS endpoint<input required type="url" placeholder="https://example.com/health" value={form.url||''} onChange={e=>field('url',e.target.value)}/></label>
        <div className="mx-form-grid"><label>Interval<select value={form.interval||5} onChange={e=>field('interval',e.target.value)}>{[5,15,30,60].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
        <label>Timeout<select value={form.timeout||10} onChange={e=>field('timeout',e.target.value)}>{[5,10].map(n=><option key={n} value={n}>{n} seconds</option>)}</select></label></div>
        <label>Method<select value={form.method||'GET'} onChange={e=>field('method',e.target.value)}><option>GET</option><option>HEAD</option></select></label>
        <label>Accepted status codes<input required value={form.codes||''} onChange={e=>field('codes',e.target.value)}/></label>
        <label className="mx-check"><input type="checkbox" checked={!!form.maintenance} onChange={e=>field('maintenance',e.target.checked)}/> Maintenance — suspend scheduled checks</label>
        <p>Two consecutive failures open an incident. Two successes resolve it.</p>{error&&<p role="alert" className="mx-notice">{error}</p>}<button type="submit" disabled={busy}>{busy?'Saving…':'Save monitor'}</button>
    </form></dialog>;
}
