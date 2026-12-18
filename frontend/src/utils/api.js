const API_URL = '';
const getAdminToken = () => localStorage.getItem('adminToken');

const fetchWithAuth = async (endpoint, options = {}, useAdminToken = false) => {
    const token = useAdminToken ? getAdminToken() : null;
    const signal = options.signal || AbortSignal.timeout(20000);
    let response;
    try {
        response = await fetch(API_URL + endpoint, {
            ...options, signal, credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }), ...options.headers }
        });
    } catch (error) {
        throw new Error(error.name === 'TimeoutError' ? 'The API is taking too long. Please retry.' : 'Unable to connect to Hexatrix.');
    }
    const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : {};
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        const error = new Error(data.message || data.errors?.[0]?.msg || 'Service unavailable. Please retry.');
        error.status = response.status;
        throw error;
    }
    return data;
};

// User Auth API
export const authAPI = {
    register: (userData) =>
        fetchWithAuth('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify(userData),
        }),

    login: (credentials) =>
        fetchWithAuth('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials),
        }),

    getMe: () => fetchWithAuth('/api/auth/me'),
    logout: () => fetchWithAuth('/api/auth/logout', {method:'POST'}),

    updateProfile: (data) =>
        fetchWithAuth('/api/auth/profile', {
            method: 'PUT',
            body: JSON.stringify(data),
        }),
};

// Admin Auth API (separate from user auth)
export const adminAuthAPI = {
    login: (credentials) =>
        fetchWithAuth('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify(credentials),
        }),

    getMe: () => fetchWithAuth('/api/admin/me', {}, true),
};

// Websites API (user)
export const websitesAPI = {
    getAll: () => fetchWithAuth('/api/websites'),

    history: (id, window) => fetchWithAuth('/api/websites/'+id+'/history?window='+window),
    publish: (id, enabled) => fetchWithAuth('/api/websites/'+id+'/public', {method:'POST',body:JSON.stringify({enabled})}),
    getOne: (id) => fetchWithAuth(`/api/websites/${id}`),

    create: (data) =>
        fetchWithAuth('/api/websites', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    update: (id, data) =>
        fetchWithAuth(`/api/websites/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    delete: (id) =>
        fetchWithAuth(`/api/websites/${id}`, {
            method: 'DELETE',
        }),

    ping: (id) =>
        fetchWithAuth(`/api/websites/${id}/ping`, {
            method: 'POST',
        }),
};

// Dashboard API (user)
export const dashboardAPI = {
    getStats: () => fetchWithAuth('/api/dashboard/stats'),
    getActivity: () => fetchWithAuth('/api/dashboard/activity'),
};

// Admin API (uses admin token)
export const adminAPI = {
    getStats: () => fetchWithAuth('/api/admin/stats', {}, true),

    getUsers: (params = {}) => {
        const query = new URLSearchParams(params).toString();
        return fetchWithAuth(`/api/admin/users${query ? `?${query}` : ''}`, {}, true);
    },

    getUser: (id) => fetchWithAuth(`/api/admin/users/${id}`, {}, true),

    updateUser: (id, data) =>
        fetchWithAuth(`/api/admin/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        }, true),

    deleteUser: (id) =>
        fetchWithAuth(`/api/admin/users/${id}`, {
            method: 'DELETE',
        }, true),

    getWebsites: (params = {}) => {
        const query = new URLSearchParams(params).toString();
        return fetchWithAuth(`/api/admin/websites${query ? `?${query}` : ''}`, {}, true);
    },

    deleteWebsite: (id) =>
        fetchWithAuth(`/api/admin/websites/${id}`, {
            method: 'DELETE',
        }, true),

    // NEW: Force ping a website
    forcePing: (id) =>
        fetchWithAuth(`/api/admin/websites/${id}/force-ping`, {
            method: 'POST',
        }, true),

    // NEW: Create website for any user (admin only)
    createWebsiteForUser: (websiteData) =>
        fetchWithAuth('/api/admin/websites', {
            method: 'POST',
            body: JSON.stringify(websiteData),
        }, true),

    // NEW: Bulk website actions (activate, deactivate, delete)
    bulkWebsiteAction: (action, websiteIds) =>
        fetchWithAuth('/api/admin/websites/bulk-action', {
            method: 'POST',
            body: JSON.stringify({ action, websiteIds }),
        }, true),

    // NEW: Get audit logs with filtering and pagination
    getAuditLogs: (params = {}) => {
        const query = new URLSearchParams(params).toString();
        return fetchWithAuth(`/api/admin/audit-logs${query ? `?${query}` : ''}`, {}, true);
    },

    // NEW: Get comprehensive stats
    getComprehensiveStats: () =>
        fetchWithAuth('/api/admin/stats/comprehensive', {}, true),

    // Settings
    getSettings: () => fetchWithAuth('/api/admin/settings', {}, true),
    updateSettings: (settings) => fetchWithAuth('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify(settings)
    }, true),

    // Security
    getIPBlocks: () => fetchWithAuth('/api/admin/security/ip-blocks', {}, true),
    blockIP: (ipData) => fetchWithAuth('/api/admin/security/ip-blocks', {
        method: 'POST',
        body: JSON.stringify(ipData)
    }, true),
    unblockIP: (id) => fetchWithAuth(`/api/admin/security/ip-blocks/${id}`, {
        method: 'DELETE'
    }, true)
};

// Profile API (user profile management)
export const profileAPI = {
    get: () => fetchWithAuth('/api/profile'),

    update: (data) =>
        fetchWithAuth('/api/profile', {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    changePassword: (data) =>
        fetchWithAuth('/api/profile/password', {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    updateNotifications: (data) =>
        fetchWithAuth('/api/profile/notifications', {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    updateSecurity: (data) =>
        fetchWithAuth('/api/profile/security', {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    deleteAccount: (password) =>
        fetchWithAuth('/api/profile', {
            method: 'DELETE',
            body: JSON.stringify({ password }),
        }),
};

export default {
    auth: authAPI,
    adminAuth: adminAuthAPI,
    websites: websitesAPI,
    dashboard: dashboardAPI,
    admin: adminAPI,
    profile: profileAPI,
};
