import {lazy,Suspense} from 'react';
import {Routes,Route,Navigate} from 'react-router-dom';
import {useAuth} from './contexts/AuthContext';
import Landing from './components/landing/Landing';
import Policies from './components/common/Policies';
const Login=lazy(()=>import('./components/auth/ConsoleAuth'));
const Dashboard=lazy(()=>import('./components/dashboard/Dashboard'));
const WebsitesList=lazy(()=>import('./components/dashboard/WebsitesList'));
const WebsiteDetails=lazy(()=>import('./components/dashboard/WebsiteDetails'));
const ProfilePage=lazy(()=>import('./components/dashboard/ProfilePage'));
const AnalyticsPage=lazy(()=>import('./components/dashboard/AnalyticsPage'));
const Incidents=lazy(()=>import('./components/dashboard/Incidents'));
const PublicStatus=lazy(()=>import('./components/dashboard/PublicStatus'));
const OperationsConsole=lazy(()=>import('./components/admin/OperationsConsole'));
function Loading(){return <div className="loading-center" style={{minHeight:'100vh'}}><div className="loading-spinner" role="status" aria-label="Loading"/></div>}
function Guard({mode,children}){const {isAuthenticated,isAdmin,loading}=useAuth();if(loading)return <Loading/>;return mode==='admin'?(isAdmin?children:<Navigate to="/admin/login" replace/>):(isAuthenticated?children:<Navigate to="/login" replace/>)}
export default function App(){return <Suspense fallback={<Loading/>}><Routes>
 <Route path="/" element={<Landing/>}/><Route path="/status/:slug" element={<PublicStatus/>}/>
 {['privacy','cookies','terms','security'].map(kind=><Route key={kind} path={'/'+kind} element={<Policies kind={kind}/>}/>)}
 <Route path="/login" element={<Login mode="login"/>}/><Route path="/signup" element={<Login mode="signup"/>}/><Route path="/admin/login" element={<Login mode="admin"/>}/>
 <Route path="/dashboard" element={<Guard mode="user"><Dashboard/></Guard>}/><Route path="/websites" element={<Guard mode="user"><WebsitesList/></Guard>}/><Route path="/websites/:id" element={<Guard mode="user"><WebsiteDetails/></Guard>}/><Route path="/analytics" element={<Guard mode="user"><AnalyticsPage/></Guard>}/><Route path="/incidents" element={<Guard mode="user"><Incidents/></Guard>}/><Route path="/profile" element={<Guard mode="user"><ProfilePage/></Guard>}/><Route path="/settings" element={<Navigate to="/profile" replace/>}/>
 {['/admin','/admin/users','/admin/monitors','/admin/targets','/admin/audit','/admin/administrators'].map(path=><Route key={path} path={path} element={<Guard mode="admin"><OperationsConsole/></Guard>}/>)}
 {Object.entries({'/admin/websites':'/admin/monitors','/admin/settings':'/admin/targets','/admin/activity':'/admin/audit','/admin/security/audit':'/admin/audit','/admin/admins':'/admin/administrators'}).map(([from,to])=><Route key={from} path={from} element={<Guard mode="admin"><Navigate to={to} replace/></Guard>}/>)}
 <Route path="/admin/*" element={<Guard mode="admin"><Navigate to="/admin" replace/></Guard>}/><Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes></Suspense>}

