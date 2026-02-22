import { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import { adminAPI } from '../../utils/api';
import {
    History, Search, Clock, User, Globe, Monitor,
    Smartphone, CheckCircle, XCircle, MapPin, RefreshCw
} from 'lucide-react';

const AdminLoginHistory = () => {
    const [logins, setLogins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [stats, setStats] = useState({ total: 0, success: 0, failed: 0, unique: 0 });

    const fetchLogins = async () => {
        setLoading(true);
        try {
            const params = {
                action: 'LOGIN',
                search: searchTerm,
                limit: 50
            };
            const response = await adminAPI.getAuditLogs(params);
            if (response.success) {
                const logs = response.data.logs;
                setLogins(logs);

                // Calculate stats from the fetched logs (for simplicity in this view)
                const successCount = logs.filter(l => l.status === 'success').length;
                const failedCount = logs.filter(l => l.status !== 'success').length;
                const uniqueUsers = new Set(logs.map(l => l.actorEmail)).size;

                setStats({
                    total: response.data.total,
                    success: successCount,
                    failed: failedCount,
                    unique: uniqueUsers
                });
            }
        } catch (error) {
            console.error('Failed to fetch login history:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogins();
    }, [searchTerm]);

    const filteredLogins = logins.filter(login => {
        if (filter === 'success' && login.status !== 'success') return false;
        if (filter === 'failed' && login.status === 'success') return false;
        return true;
    });

    const getDeviceIcon = (userAgent) => {
        if (!userAgent) return Monitor;
        const ua = userAgent.toLowerCase();
        if (ua.includes('mobile') || ua.includes('iphone') || ua.includes('android')) return Smartphone;
        return Monitor;
    };

    return (
        <AdminLayout>
            <div className="admin-page">
                <header className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                    <div>
                        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            <History size={28} style={{ color: '#3b82f6' }} /> Login History
                        </h1>
                        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>Track user authentication attempts and sessions</p>
                    </div>
                    <button
                        onClick={fetchLogins}
                        className="admin-btn admin-btn-primary"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        <RefreshCw size={16} className={loading ? 'spinning' : ''} /> Refresh
                    </button>
                </header>

                {/* Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                    <div className="admin-card">
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)' }}>{stats.total}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Total Attempts</div>
                    </div>
                    <div className="admin-card">
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#10b981' }}>{stats.success}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Successful</div>
                    </div>
                    <div className="admin-card">
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#ef4444' }}>{stats.failed}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Failed</div>
                    </div>
                    <div className="admin-card">
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#3b82f6' }}>{stats.unique}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Unique Users</div>
                    </div>
                </div>

                {/* Filters */}
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--bg-glass)', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', flex: 1, maxWidth: '400px' }}>
                        <Search size={18} style={{ color: 'var(--text-muted)' }} />
                        <input
                            type="text"
                            placeholder="Search by name or email..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none', width: '100%' }}
                        />
                    </div>
                    <select
                        value={filter}
                        onChange={e => setFilter(e.target.value)}
                        style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.5rem 1rem', color: 'var(--text-primary)', cursor: 'pointer' }}
                    >
                        <option value="all">All Statuses</option>
                        <option value="success">Successful Only</option>
                        <option value="failed">Failed Only</option>
                    </select>
                </div>

                {loading && logins.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <div className="loading-spinner"></div>
                        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading login history...</p>
                    </div>
                ) : (
                    <div className="table-container" style={{ background: 'var(--bg-glass)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.2)' }}>
                                    <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>USER</th>
                                    <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>TIME</th>
                                    <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>IP ADDRESS</th>
                                    <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>USER AGENT</th>
                                    <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>STATUS</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredLogins.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                            No login attempts found.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredLogins.map((login) => {
                                        const DeviceIcon = getDeviceIcon(login.userAgent);
                                        return (
                                            <tr key={login._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                <td style={{ padding: '1rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: login.actorType === 'admin' ? '#ef4444' : '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600 }}>
                                                            {login.actorName?.charAt(0) || 'U'}
                                                        </div>
                                                        <div>
                                                            <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{login.actorName}</div>
                                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{login.actorEmail}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <Clock size={14} />
                                                        {new Date(login.timestamp).toLocaleString()}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    <div style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <MapPin size={14} /> {login.ipAddress}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    <div style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <DeviceIcon size={14} />
                                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={login.userAgent}>
                                                            {login.userAgent}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    {login.status === 'success' ? (
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: 'rgba(16, 185, 129, 0.2)', color: '#10b981', padding: '0.25rem 0.75rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600 }}>
                                                            <CheckCircle size={12} /> Success
                                                        </span>
                                                    ) : (
                                                        <div>
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', padding: '0.25rem 0.75rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600 }}>
                                                                <XCircle size={12} /> Failed
                                                            </span>
                                                            {login.errorMessage && (
                                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{login.errorMessage}</div>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
};

export default AdminLoginHistory;
