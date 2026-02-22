import { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import {
    BarChart3, TrendingUp, Users, Globe, Activity, Download,
    RefreshCw, Calendar, ChevronDown, PieChart, ArrowUp, ArrowDown
} from 'lucide-react';
import {
    LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart as RePieChart, Pie,
    Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { adminAPI } from '../../utils/api';
import './AdminDashboard.css';

const AdminAnalytics = () => {
    const [loading, setLoading] = useState(true);
    const [timeRange, setTimeRange] = useState('7d');
    const [stats, setStats] = useState(null);

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            const data = await adminAPI.getComprehensiveStats();
            if (data.success) {
                setStats(data.data);
            }
        } catch (error) {
            console.error('Failed to fetch analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnalytics();
    }, [timeRange]);

    const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

    const StatCard = ({ icon: Icon, title, value, change, changeType, color }) => (
        <div className="admin-card" style={{ padding: 'var(--spacing-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div style={{
                    width: 48,
                    height: 48,
                    borderRadius: 'var(--radius-lg)',
                    background: `linear-gradient(135deg, ${color}, ${color}40)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                    <Icon size={24} color="white" />
                </div>
                {change !== undefined && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        color: changeType === 'up' ? 'var(--success)' : 'var(--error)'
                    }}>
                        {changeType === 'up' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                        {change}%
                    </div>
                )}
            </div>
            <div style={{ marginTop: 'var(--spacing-lg)' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {value}
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {title}
                </div>
            </div>
        </div>
    );

    const ChartCard = ({ title, children }) => (
        <div className="admin-card">
            <h3 style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--text-primary)' }}>
                {title}
            </h3>
            {children}
        </div>
    );

    if (loading) {
        return (
            <AdminLayout>
                <div className="admin-loading">
                    <div className="loading-spinner"></div>
                </div>
            </AdminLayout>
        );
    }

    // Prepare chart data
    const userGrowthData = stats?.userGrowth?.daily || [];
    const pingPerformanceData = stats?.pingPerformance?.hourly || [];
    const websiteStatusData = [
        { name: 'Up', value: stats?.websites?.up || 0, color: '#10b981' },
        { name: 'Down', value: stats?.websites?.down || 0, color: '#ef4444' },
        { name: 'Pending', value: stats?.websites?.pending || 0, color: '#f59e0b' }
    ];

    return (
        <AdminLayout>
            <div className="admin-header">
                <div>
                    <h1 className="admin-title">
                        <BarChart3 size={32} />
                        Analytics
                    </h1>
                    <p className="admin-subtitle">Platform performance metrics and insights</p>
                </div>
                <div style={{ display: 'flex', gap: 'var(--spacing-md)' }}>
                    <select
                        value={timeRange}
                        onChange={(e) => setTimeRange(e.target.value)}
                        style={{
                            padding: 'var(--spacing-sm) var(--spacing-md)',
                            background: 'var(--bg-glass)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            color: 'var(--text-primary)'
                        }}
                    >
                        <option value="24h">Last 24 Hours</option>
                        <option value="7d">Last 7 Days</option>
                        <option value="30d">Last 30 Days</option>
                        <option value="90d">Last 90 Days</option>
                    </select>
                    <button onClick={fetchAnalytics} className="admin-btn admin-btn-primary">
                        <RefreshCw size={18} />
                        Refresh
                    </button>
                    <button className="admin-btn">
                        <Download size={18} />
                        Export
                    </button>
                </div>
            </div>

            {/* Key Metrics */}
            <div className="admin-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginBottom: 'var(--spacing-xl)' }}>
                <StatCard
                    icon={Users}
                    title="Total Users"
                    value={stats?.users?.total || 0}
                    change={stats?.users?.newWeek || 0}
                    changeType="up"
                    color="#3b82f6"
                />
                <StatCard
                    icon={Globe}
                    title="Active Websites"
                    value={stats?.websites?.active || 0}
                    change={12}
                    changeType="up"
                    color="#10b981"
                />
                <StatCard
                    icon={Activity}
                    title="Pings (24h)"
                    value={stats?.pings?.total24h || 0}
                    change={stats?.pings?.successRate24h || 100}
                    changeType="up"
                    color="#8b5cf6"
                />
                <StatCard
                    icon={TrendingUp}
                    title="Uptime Rate"
                    value={`${stats?.pings?.successRate24h || 100}%`}
                    changeType="up"
                    color="#f59e0b"
                />
            </div>

            {/* Charts Row */}
            <div className="admin-grid" style={{ gridTemplateColumns: '2fr 1fr', gap: 'var(--spacing-xl)', marginBottom: 'var(--spacing-xl)' }}>
                {/* User Growth Chart */}
                <ChartCard title="User Growth (Last 7 Days)">
                    <ResponsiveContainer width="100%" height={300}>
                        <AreaChart data={userGrowthData}>
                            <defs>
                                <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                            <XAxis dataKey="day" stroke="#9ca3af" />
                            <YAxis stroke="#9ca3af" />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: '#1f2937',
                                    border: '1px solid #374151',
                                    borderRadius: '8px'
                                }}
                            />
                            <Area
                                type="monotone"
                                dataKey="count"
                                name="New Users"
                                stroke="#3b82f6"
                                strokeWidth={2}
                                fill="url(#colorUsers)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </ChartCard>

                {/* Distribution Pie */}
                <ChartCard title="Website Status Distribution">
                    <ResponsiveContainer width="100%" height={300}>
                        <RePieChart>
                            <Pie
                                data={websiteStatusData}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                            >
                                {websiteStatusData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: '#1f2937',
                                    border: '1px solid #374151',
                                    borderRadius: '8px'
                                }}
                            />
                            <Legend />
                        </RePieChart>
                    </ResponsiveContainer>
                </ChartCard>
            </div>

            {/* Additional Metrics */}
            <div className="admin-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
                {/* User Plan Distribution */}
                <ChartCard title="User Plans">
                    <div style={{ padding: 'var(--spacing-md)' }}>
                        {Object.entries(stats?.users?.byPlan || { free: 0 }).map(([plan, count]) => (
                            <div key={plan} style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: 'var(--spacing-sm) 0',
                                borderBottom: '1px solid var(--border-color)'
                            }}>
                                <span style={{ color: 'var(--text-primary)', textTransform: 'capitalize', fontWeight: 500 }}>
                                    {plan || 'Free'}
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
                                    <div style={{ width: 100, height: 8, borderRadius: 4, background: 'var(--bg-glass)' }}>
                                        <div style={{
                                            height: '100%',
                                            width: `${(count / (stats?.users?.total || 1)) * 100}%`,
                                            background: '#3b82f6',
                                            borderRadius: 4
                                        }} />
                                    </div>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', minWidth: 30 }}>
                                        {count}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </ChartCard>

                {/* Response Time Distribution */}
                <ChartCard title="Ping Statistics (24h)">
                    <div style={{ padding: 'var(--spacing-md)' }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--spacing-sm) 0',
                            borderBottom: '1px solid var(--border-color)'
                        }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Total Pings</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{stats?.pings?.total24h || 0}</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--spacing-sm) 0',
                            borderBottom: '1px solid var(--border-color)'
                        }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Successful</span>
                            <span style={{ color: '#10b981', fontWeight: 600 }}>{stats?.pings?.successful24h || 0}</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--spacing-sm) 0',
                            borderBottom: '1px solid var(--border-color)'
                        }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Failed</span>
                            <span style={{ color: '#ef4444', fontWeight: 600 }}>{stats?.pings?.failed24h || 0}</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--spacing-sm) 0',
                            borderBottom: '1px solid var(--border-color)'
                        }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Avg Response Time</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{stats?.pings?.avgResponseTime || 0}ms</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--spacing-sm) 0'
                        }}>
                            <span style={{ color: 'var(--text-secondary)' }}>All Time Pings</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{stats?.pings?.totalAllTime || 0}</span>
                        </div>
                    </div>
                </ChartCard>
            </div>
        </AdminLayout>
    );
};

export default AdminAnalytics;
