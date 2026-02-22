import { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import { adminAPI } from '../../utils/api';
import {
    FileText, Search, Calendar, User, Clock, Filter,
    Download, Eye, ChevronLeft, ChevronRight, RefreshCw
} from 'lucide-react';

const AdminAuditTrail = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalLogs, setTotalLogs] = useState(0);
    const [filter, setFilter] = useState('all');

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const params = {
                page,
                limit: 15,
                type: filter,
                search: searchTerm
            };
            const response = await adminAPI.getAuditLogs(params);
            if (response.success) {
                setLogs(response.data.logs);
                setTotalPages(response.data.totalPages);
                setTotalLogs(response.data.total);
            }
        } catch (error) {
            console.error('Failed to fetch audit logs:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, [page, filter]);

    const handleSearch = (e) => {
        if (e.key === 'Enter') {
            setPage(1);
            fetchLogs();
        }
    };

    const getCategoryColor = (category) => {
        switch (category) {
            case 'user': return '#3b82f6';
            case 'website': return '#10b981';
            case 'admin': return '#ef4444';
            case 'system': return '#f59e0b';
            default: return 'var(--text-muted)';
        }
    };

    const exportLogs = () => {
        const csv = logs.map(log => `${log.timestamp},${log.actorName},${log.action},${log.resourceName},${log.ipAddress}`).join('\n');
        const blob = new Blob([`Timestamp,Actor,Action,Resource,IP\n${csv}`], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_trail_${new Date().toISOString()}.csv`;
        a.click();
    };

    return (
        <AdminLayout>
            <div className="admin-page">
                <header className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                    <div>
                        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            <FileText size={28} style={{ color: '#3b82f6' }} /> Audit Trail
                        </h1>
                        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>Complete log of all administrative actions ({totalLogs} events)</p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                            onClick={exportLogs}
                            className="admin-btn"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                        >
                            <Download size={16} /> Export CSV
                        </button>
                        <button
                            onClick={fetchLogs}
                            className="admin-btn admin-btn-primary"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                        >
                            <RefreshCw size={16} className={loading ? 'spinning' : ''} /> Refresh
                        </button>
                    </div>
                </header>

                {/* Filters */}
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--bg-glass)', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', flex: 1, maxWidth: '400px' }}>
                        <Search size={18} style={{ color: 'var(--text-muted)' }} />
                        <input
                            type="text"
                            placeholder="Search by resource, actor, or action..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            onKeyDown={handleSearch}
                            style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none', width: '100%' }}
                        />
                    </div>
                    <select
                        value={filter}
                        onChange={e => { setFilter(e.target.value); setPage(1); }}
                        style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.5rem 1rem', color: 'var(--text-primary)', cursor: 'pointer' }}
                    >
                        <option value="all">All Categories</option>
                        <option value="user">Users</option>
                        <option value="website">Websites</option>
                        <option value="admin">Admins</option>
                        <option value="system">System</option>
                    </select>
                </div>

                {loading && logs.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <div className="loading-spinner"></div>
                        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading audit logs...</p>
                    </div>
                ) : (
                    <>
                        <div className="table-container" style={{ background: 'var(--bg-glass)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.2)' }}>
                                        <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>TIMESTAMP</th>
                                        <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>ACTOR</th>
                                        <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>ACTION</th>
                                        <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>RESOURCE</th>
                                        <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                                No logs found matching your criteria.
                                            </td>
                                        </tr>
                                    ) : (
                                        logs.map((log) => (
                                            <tr key={log._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                <td style={{ padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <Clock size={14} />
                                                        {new Date(log.timestamp).toLocaleString()}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: log.actorType === 'admin' ? '#ef4444' : '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '0.75rem', fontWeight: 600 }}>
                                                            {log.actorName?.charAt(0) || 'A'}
                                                        </div>
                                                        <div>
                                                            <div style={{ color: 'var(--text-primary)', fontSize: '0.9rem', fontWeight: 500 }}>{log.actorName}</div>
                                                            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{log.actorEmail}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    <span style={{
                                                        padding: '2px 8px',
                                                        borderRadius: '4px',
                                                        fontSize: '0.7rem',
                                                        fontWeight: 700,
                                                        background: 'rgba(255,255,255,0.05)',
                                                        color: 'var(--text-primary)',
                                                        border: '1px solid var(--border-color)'
                                                    }}>
                                                        {log.action}
                                                    </span>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                                        {log.method} {log.endpoint}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <span style={{
                                                            background: `${getCategoryColor(log.resourceType)}20`,
                                                            color: getCategoryColor(log.resourceType),
                                                            padding: '0.25rem 0.6rem',
                                                            borderRadius: '4px',
                                                            fontSize: '0.7rem',
                                                            fontWeight: 600,
                                                            textTransform: 'uppercase'
                                                        }}>{log.resourceType}</span>
                                                        <span style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>{log.resourceName || (log.resourceId ? `ID: ${log.resourceId.substring(0, 8)}...` : 'N/A')}</span>
                                                    </div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>
                                                    <span className={`badge badge-${log.status === 'success' ? 'success' : 'error'}`} style={{ fontSize: '0.7rem' }}>
                                                        {log.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
                                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                                    Showing {((page - 1) * 15) + 1} - {Math.min(page * 15, totalLogs)} of {totalLogs}
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                    <button
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        disabled={page === 1}
                                        className="admin-btn"
                                        style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                                    >
                                        <ChevronLeft size={16} /> Prev
                                    </button>
                                    <span style={{ padding: '0 1rem', color: 'var(--text-primary)', fontWeight: 600 }}>{page} / {totalPages}</span>
                                    <button
                                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                        disabled={page === totalPages}
                                        className="admin-btn"
                                        style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                                    >
                                        Next <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AdminLayout>
    );
};

export default AdminAuditTrail;
