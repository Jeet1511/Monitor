import { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import { adminAPI } from '../../utils/api';
import {
    Activity, RefreshCw, Filter, Calendar, User, Globe,
    Clock, Search, ChevronLeft, ChevronRight, FileText
} from 'lucide-react';
import './AdminDashboard.css';

const AdminActivityLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [filter, setFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const params = {
                page,
                limit: 20,
                type: filter,
                search: searchQuery
            };
            const response = await adminAPI.getAuditLogs(params);
            if (response.success) {
                setLogs(response.data.logs || []);
                setTotalPages(response.data.totalPages || 1);
            }
        } catch (error) {
            console.error('Failed to fetch logs:', error);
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

    const getActionColor = (action) => {
        if (action.includes('CREATE')) return 'var(--success)';
        if (action.includes('UPDATE')) return 'var(--primary)';
        if (action.includes('DELETE')) return 'var(--error)';
        if (action.includes('SUSPEND')) return 'var(--warning)';
        if (action.includes('LOGIN')) return 'var(--accent)';
        return 'var(--text-secondary)';
    };

    const getTypeIcon = (type) => {
        switch (type) {
            case 'user': return User;
            case 'website': return Globe;
            case 'admin': return Activity;
            default: return FileText;
        }
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleString();
    };

    return (
        <AdminLayout>
            <div className="admin-header">
                <div>
                    <h1 className="admin-title">
                        <Activity size={32} />
                        Activity Logs
                    </h1>
                    <p className="admin-subtitle">Track all system activities and changes</p>
                </div>
                <button onClick={fetchLogs} className="admin-btn admin-btn-primary">
                    <RefreshCw size={18} className={loading ? 'spinning' : ''} />
                    Refresh
                </button>
            </div>

            {/* Filters */}
            <div className="admin-card" style={{ marginBottom: 'var(--spacing-lg)' }}>
                <div style={{ display: 'flex', gap: 'var(--spacing-md)', flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)' }}>
                        <Filter size={16} color="var(--text-secondary)" />
                        <select
                            value={filter}
                            onChange={(e) => { setFilter(e.target.value); setPage(1); }}
                            style={{
                                padding: 'var(--spacing-sm) var(--spacing-md)',
                                background: 'var(--bg-glass)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                color: 'var(--text-primary)',
                                fontSize: '0.9rem'
                            }}
                        >
                            <option value="all">All Types</option>
                            <option value="user">Users</option>
                            <option value="website">Websites</option>
                            <option value="admin">Admins</option>
                            <option value="system">System</option>
                        </select>
                    </div>

                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--spacing-sm)',
                        flex: 1,
                        maxWidth: '300px'
                    }}>
                        <Search size={16} color="var(--text-secondary)" />
                        <input
                            type="text"
                            placeholder="Search logs..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={handleSearch}
                            style={{
                                flex: 1,
                                padding: 'var(--spacing-sm) var(--spacing-md)',
                                background: 'var(--bg-glass)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                color: 'var(--text-primary)',
                                fontSize: '0.9rem'
                            }}
                        />
                    </div>
                </div>
            </div>

            {/* Logs List */}
            <div className="admin-card">
                {loading && logs.length === 0 ? (
                    <div className="admin-loading">
                        <div className="loading-spinner"></div>
                    </div>
                ) : logs.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 'var(--spacing-2xl)', color: 'var(--text-secondary)' }}>
                        No activity logs found
                    </div>
                ) : (
                    <div className="activity-timeline">
                        {logs.map((log, index) => {
                            const TypeIcon = getTypeIcon(log.resourceType);
                            return (
                                <div key={log._id || index} className="activity-item" style={{
                                    display: 'flex',
                                    gap: 'var(--spacing-md)',
                                    padding: 'var(--spacing-md)',
                                    borderBottom: '1px solid var(--border-color)'
                                }}>
                                    <div style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: '50%',
                                        background: 'var(--bg-glass)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: getActionColor(log.action),
                                        flexShrink: 0
                                    }}>
                                        <TypeIcon size={18} />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)' }}>
                                            <span style={{
                                                color: 'var(--text-primary)',
                                                fontWeight: 600
                                            }}>
                                                {log.actorName} {log.action.toLowerCase().replace('_', ' ')}d {log.resourceName}
                                            </span>
                                            <span style={{
                                                padding: '2px 8px',
                                                borderRadius: 'var(--radius-sm)',
                                                fontSize: '0.75rem',
                                                fontWeight: 600,
                                                background: `${getActionColor(log.action)}20`,
                                                color: getActionColor(log.action)
                                            }}>
                                                {log.action}
                                            </span>
                                        </div>
                                        <div style={{
                                            fontSize: '0.85rem',
                                            color: 'var(--text-secondary)',
                                            marginTop: 'var(--spacing-xs)'
                                        }}>
                                            {log.details && Object.keys(log.details).length > 0 && (
                                                <span style={{ marginRight: '8px' }}>
                                                    {log.method} {log.endpoint}
                                                </span>
                                            )}
                                            <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                                            {formatDate(log.timestamp)}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 'var(--spacing-md)',
                        padding: 'var(--spacing-lg)',
                        borderTop: '1px solid var(--border-color)'
                    }}>
                        <button
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="admin-btn"
                            style={{ opacity: page === 1 ? 0.5 : 1 }}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <span style={{ color: 'var(--text-secondary)' }}>
                            Page {page} of {totalPages}
                        </span>
                        <button
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                            className="admin-btn"
                            style={{ opacity: page === totalPages ? 0.5 : 1 }}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
};

export default AdminActivityLogs;
