import { LayoutDashboard, RadioTower, BarChart3, Activity, UserRound } from 'lucide-react';
import ConsoleShell from '../common/ConsoleShell';
const items=[{to:'/dashboard',label:'Overview',icon:LayoutDashboard},{to:'/websites',label:'Monitors',icon:RadioTower},{to:'/incidents',label:'Incidents',icon:Activity},{to:'/analytics',label:'Analytics',icon:BarChart3},{to:'/profile',label:'Account',icon:UserRound}];
export default function DashboardLayout({children}){return <ConsoleShell items={items}>{children}</ConsoleShell>}
