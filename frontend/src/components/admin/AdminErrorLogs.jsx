import { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import { adminAPI } from '../../utils/api';
import {
    AlertTriangle, RefreshCw, Search, XCircle, Clock,
    Filter, ChevronDown, ExternalLink, Copy, Trash2
} from 'lucide-react';

const AdminErrorLogs = () => {
    const [errors, setErrors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [stats, setStats] = useState({ critical: 0, high: 0, medium: 0, low: 0 });

    const fetchErrors = async () => {
        setLoading(true);
        try {
            const params = {
                status: 'failure',
                search: searchTerm,
                limit: 50
            };
            const response = await adminAPI.getAuditLogs(params);
            if (response.success) {
                const logs = response.data.logs;
                setErrors(logs);

                // For now, since severity isn't in AuditLog, we'll categorize based on action or use failure status
                // In a real system, we might want to add a severity field to AuditLog
                setStats({
                    critical: logs.filter(l => l.action.includes('DELETE') || l.action.includes('SUSPEND')).length,
                    high: logs.filter(l => l.action.includes('UPDATE')).length,
                    medium: logs.filter(l => l.action.includes('LOGIN')).length,
                    low: logs.filter(l => !l.action.includes('DELETE') && !l.action.includes('UPDATE') && !l.action.includes('LOGIN')).length
                });
            }
        } catch (error) {
            console.error('Failed to fetch error logs:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchErrors();
    }, [searchTerm]);

    const getSeverity = (log) => {
        if (log.action.includes('DELETE') || log.action.includes('SUSPEND')) return 'critical';
        if (log.action.includes('UPDATE')) return 'high';
        if (log.action.includes('LOGIN')) return 'medium';
        return 'low';
    };

    const getSeverityColor = (severity) => {
        switch (severity) {
            case 'critical': return '#ef4444';
            case 'high': return '#f97316';
            case 'medium': return '#f59e0b';
            case 'low': return '#3b82f6';
            default: return 'var(--text-muted)';
        }
    };

    const filteredErrors = errors.filter(e => {
        if (filter !== 'all' && getSeverity(e) !== filter) return false;
        return true;
    });

    return (
        <AdminLayout>
            <div className="admin-page">
                <header className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                    <div>
                        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            <AlertTriangle size={28} style={{ color: '#ef4444' }} /> Error Logs
                        </h1>
                        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>Monitor and troubleshoot system errors</p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                            onClick={fetchErrors}
                            className="admin-btn admin-btn-primary"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                        >
                            <RefreshCw size={16} className={loading ? 'spinning' : ''} /> Refresh
                        </button>
                    </div>
                </header>

                {/* Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                    <div className="admin-card" style={{ borderLeft: '4px solid #ef4444' }}>
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#ef4444' }}>{stats.critical}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Critical (Deletions)</div>
                    </div>
                    <div className="admin-card" style={{ borderLeft: '4px solid #f97316' }}>
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#f97316' }}>{stats.high}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>High (Updates)</div>
                    </div>
                    <div className="admin-card" style={{ borderLeft: '4px solid #f59e0b' }}>
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#f59e0b' }}>{stats.medium}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Medium (Logins)</div>
                    </div>
                    <div className="admin-card" style={{ borderLeft: '4px solid #3b82f6' }}>
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#3b82f6' }}>{stats.low}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Low (Other)</div>
                    </div>
                </div>

                {/* Filters */}
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--bg-glass)', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', flex: 1, maxWidth: '400px' }}>
                        <Search size={18} style={{ color: 'var(--text-muted)' }} />
                        <input
                            type="text"
                            placeholder="Search by action or message..."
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
                        <option value="all">All Severity</option>
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                    </select>
                </div>

                {loading && errors.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <div className="loading-spinner"></div>
                        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading error logs...</p>
                    </div>
                ) : filteredErrors.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '4rem', background: 'var(--bg-glass)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                        <XCircle size={48} style={{ color: '#10b981', marginBottom: '1rem' }} />
                        <h3 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem' }}>No Errors Found</h3>
                        <p style={{ color: 'var(--text-muted)' }}>All systems operating normally</p>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: '0.75rem' }}>
                        {filteredErrors.map((log) => {
                            const severity = getSeverity(log);
                            return (
                                <div key={log._id} style={{
                                    background: 'var(--bg-glass)',
                                    borderRadius: '12px',
                                    border: `1px solid ${getSeverityColor(severity)}30`,
                                    borderLeft: `4px solid ${getSeverityColor(severity)}`,
                                    padding: '1rem 1.5rem',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                                            <span style={{
                                                background: `${getSeverityColor(severity)}20`,
                                                color: getSeverityColor(severity),
                                                padding: '0.2rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.7rem',
                                                fontWeight: 700,
                                                textTransform: 'uppercase'
                                            }}>{log.action}</span>
                                            <span style={{
                                                background: 'rgba(255,255,255,0.05)',
                                                color: 'var(--text-secondary)',
                                                padding: '0.2rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.65rem',
                                                fontWeight: 600
                                            }}>{log.resourceType}</span>
                                        </div>
                                        <p style={{ color: 'var(--text-primary)', fontFamily: 'monospace', fontSize: '0.9rem', margin: '0 0 0.5rem 0' }}>
                                            {log.errorMessage || `Failed to perform ${log.action} on ${log.resourceName || log.endpoint}`}
                                        </p>
                                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                <Clock size={12} /> {new Date(log.timestamp).toLocaleString()}
                                            </span>
                                            <span>Actor: {log.actorName} ({log.actorEmail})</span>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button
                                            onClick={() => navigator.clipboard.writeText(log.errorMessage || log.endpoint)}
                                            style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', padding: '0.5rem', borderRadius: '6px', color: 'var(--text-muted)', cursor: 'pointer' }}
                                            title="Copy details"
                                        >
                                            <Copy size={14} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </AdminLayout>
    );
};

export default AdminErrorLogs;
