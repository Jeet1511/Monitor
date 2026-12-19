import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { Activity, ArrowUpRight, ChevronLeft, HelpCircle, LogOut, Menu, Moon, Sun, X, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import './console.css';
export default function ConsoleShell({mode='user',items,children}) {
    const {user,admin,logout,logoutAdmin}=useAuth();
    const person=mode==='admin'?admin:user;
    const location=useLocation();
    const [open,setOpen]=useState(false);
    const [theme,setTheme]=useState(()=>localStorage.getItem('hex-console-theme')||'light');
    const [signingOut,setSigningOut]=useState(false);
    useEffect(()=>{setOpen(false)},[location.pathname]);
    useEffect(()=>{if(!open)return;const close=e=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[open]);
    const title=items.find(item=>item.to===location.pathname || (item.to!=='/admin' && item.to!=='/dashboard' && location.pathname.startsWith(item.to+'/')))?.label || 'Workspace';
    const signOut=async()=>{setSigningOut(true);try{await(mode==='admin'?logoutAdmin:logout)()}finally{setSigningOut(false)}};
    return <div className={'hx-console hx-'+mode+' hx-theme-'+(mode==='admin'?'dark':theme)}>
        <a href="#console-content" className="hx-skip">Skip to content</a>
        {open&&<button className="hx-overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
        <aside className={'hx-rail'+(open?' hx-open':'')}>
            <Link className="hx-brand" to={mode==='admin'?'/admin':'/dashboard'}><span className="hx-brandmark">{mode==='admin'?<ShieldCheck size={22}/>:<Activity size={22}/>}</span><span>Hexatrix<small>{mode==='admin'?'Control room':'Monitor workspace'}</small></span></Link>
            <span className="hx-rail-label">{mode==='admin'?'ADMINISTRATION':'WORKSPACE'}</span>
            <nav aria-label={mode==='admin'?'Administrator navigation':'User navigation'}>
                {items.map(item=><NavLink key={item.to} to={item.to} end={item.to==='/admin'||item.to==='/dashboard'} className={({isActive})=>'hx-nav'+(isActive?' hx-active':'')}><item.icon size={18}/><span>{item.label}</span><ChevronLeft className="hx-active-indicator" size={14}/></NavLink>)}
            </nav>
            <div className="hx-rail-bottom"><div className="hx-rail-tag"><span className="hx-rail-dot"/>{mode==='admin'?'Restricted access':'Free monitoring pilot'}</div>
                {mode==='user'&&<button className="hx-nav hx-rail-button" onClick={()=>{const next=theme==='light'?'dark':'light';setTheme(next);localStorage.setItem('hex-console-theme',next)}}>{theme==='light'?<Moon size={18}/>:<Sun size={18}/>}<span>{theme==='light'?'Dark appearance':'Light appearance'}</span></button>}
                <Link className="hx-nav" to="/security"><HelpCircle size={18}/><span>Help & security</span><ArrowUpRight size={13}/></Link>
                <div className="hx-account"><span className="hx-avatar">{person?.name?.slice(0,1).toUpperCase()||'H'}</span><div><strong>{person?.name||'Account'}</strong><small>{mode==='admin'?person?.role||'Administrator':person?.email||'User'}</small></div></div>
                <button className="hx-nav hx-rail-button" onClick={signOut} disabled={signingOut}><LogOut size={18}/><span>{signingOut?'Signing out…':'Sign out'}</span></button>
            </div>
        </aside>
        <div className="hx-surface"><header className="hx-topbar"><button className="hx-menu hx-icon-button" onClick={()=>setOpen(!open)} aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open}>{open?<X size={21}/>:<Menu size={21}/>}</button>
            <span className="hx-breadcrumb">{mode==='admin'?'Control room':'Workspace'} <span>/</span> <strong>{title}</strong></span>
            <div className="hx-top-right"><span className="hx-mode-label"><span/>{mode==='admin'?'ADMIN SESSION':'USER SESSION'}</span><Link className="hx-outside" to="/">Website <ArrowUpRight size={14}/></Link></div>
        </header><div id="console-content" tabIndex={-1} className="hx-content"><div key={location.pathname} className="hx-route-in">{children}</div></div></div>
    </div>;
}
