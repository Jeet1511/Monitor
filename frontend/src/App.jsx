import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';

// Landing
import Landing from './components/landing/Landing';
const PublicStatus = lazy(() => import('./components/dashboard/PublicStatus'));
import Policies from './components/common/Policies';

// Auth
import Login from './components/auth/Login';
import Signup from './components/auth/Signup';

// Dashboard
const Dashboard = lazy(() => import('./components/dashboard/Dashboard'));
const WebsitesList = lazy(() => import('./components/dashboard/WebsitesList'));
const WebsiteDetails = lazy(() => import('./components/dashboard/WebsiteDetails'));
const Settings = lazy(() => import('./components/dashboard/Settings'));
const ProfilePage = lazy(() => import('./components/dashboard/ProfilePage'));
const AnalyticsPage = lazy(() => import('./components/dashboard/AnalyticsPage'));

// Admin - Core
const AdminLogin = lazy(() => import('./components/admin/AdminLogin'));
const AdvancedAdminDashboard = lazy(() => import('./components/admin/AdvancedAdminDashboard'));
const AdminUsers = lazy(() => import('./components/admin/AdminUsers'));
const AdminUserDetails = lazy(() => import('./components/admin/AdminUserDetails'));
const AdminWebsites = lazy(() => import('./components/admin/AdminWebsites'));
const AdminActivityLogs = lazy(() => import('./components/admin/AdminActivityLogs'));
const AdminSettings = lazy(() => import('./components/admin/AdminSettings'));
const AdminSecurityPage = lazy(() => import('./components/admin/AdminSecurityPage'));
const AdminAnalytics = lazy(() => import('./components/admin/AdminAnalytics'));

// Admin - User Management
const AdminUserRoles = lazy(() => import('./components/admin/AdminUserRoles'));

// Admin - Website Management
const AdminBulkOperations = lazy(() => import('./components/admin/AdminBulkOperations'));

// Admin - Monitoring
const AdminErrorLogs = lazy(() => import('./components/admin/AdminErrorLogs'));

// Admin - Configuration

// Admin - Security
const AdminLoginHistory = lazy(() => import('./components/admin/AdminLoginHistory'));
const AdminIpManagement = lazy(() => import('./components/admin/AdminIpManagement'));
const AdminAuditTrail = lazy(() => import('./components/admin/AdminAuditTrail'));

// Loading Spinner
const LoadingScreen = () => (
    <div className="loading-center" style={{ minHeight: '100vh' }}>
        <div className="loading-spinner"></div>
    </div>
);

// Protected Route Component (for users)
const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, loading } = useAuth();

    if (loading) return <LoadingScreen />;
    if (!isAuthenticated) return <Navigate to="/login" replace />;

    return children;
};

// Admin Route Component (for admins - separate auth)
const AdminRoute = ({ children }) => {
    const { isAdmin, loading } = useAuth();

    if (loading) return <LoadingScreen />;
    if (!isAdmin) return <Navigate to="/admin/login" replace />;

    return children;
};

// Guest Route (redirect if logged in as user)
const GuestRoute = ({ children }) => {
    const { isAuthenticated, loading } = useAuth();

    if (loading) return <LoadingScreen />;
    if (isAuthenticated) return <Navigate to="/dashboard" replace />;

    return children;
};

function App() {
    return (
        <Suspense fallback={<LoadingScreen />}><Routes>
            {/* Public Routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/status/:slug" element={<PublicStatus />} />
            {['privacy','cookies','terms','security'].map(kind=><Route key={kind} path={'/'+kind} element={<Policies kind={kind} />}/>)}

            {/* User Auth Routes */}
            <Route path="/login" element={
                <GuestRoute>
                    <Login />
                </GuestRoute>
            } />
            <Route path="/signup" element={
                <GuestRoute>
                    <Signup />
                </GuestRoute>
            } />

            {/* User Dashboard Routes */}
            <Route path="/dashboard" element={
                <ProtectedRoute>
                    <Dashboard />
                </ProtectedRoute>
            } />
            <Route path="/websites" element={
                <ProtectedRoute>
                    <WebsitesList />
                </ProtectedRoute>
            } />
            <Route path="/websites/:id" element={
                <ProtectedRoute>
                    <WebsiteDetails />
                </ProtectedRoute>
            } />
            <Route path="/settings" element={
                <ProtectedRoute>
                    <Settings />
                </ProtectedRoute>
            } />
            <Route path="/profile" element={
                <ProtectedRoute>
                    <ProfilePage />
                </ProtectedRoute>
            } />
            <Route path="/analytics" element={
                <ProtectedRoute>
                    <AnalyticsPage />
                </ProtectedRoute>
            } />

            {/* Admin Routes (separate authentication) */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={
                <AdminRoute>
                    <AdvancedAdminDashboard />
                </AdminRoute>
            } />
            <Route path="/admin/users" element={
                <AdminRoute>
                    <AdminUsers />
                </AdminRoute>
            } />
            <Route path="/admin/users/:id" element={
                <AdminRoute>
                    <AdminUserDetails />
                </AdminRoute>
            } />
            <Route path="/admin/websites" element={
                <AdminRoute>
                    <AdminWebsites />
                </AdminRoute>
            } />

            {/* New Admin Pages */}
            <Route path="/admin/analytics" element={
                <AdminRoute>
                    <AdminAnalytics />
                </AdminRoute>
            } />
            <Route path="/admin/system" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/activity" element={
                <AdminRoute>
                    <AdminActivityLogs />
                </AdminRoute>
            } />
            <Route path="/admin/settings" element={
                <AdminRoute>
                    <AdminSettings />
                </AdminRoute>
            } />
            <Route path="/admin/security/logins" element={
                <AdminRoute>
                    <AdminLoginHistory />
                </AdminRoute>
            } />
            <Route path="/admin/security/ips" element={
                <AdminRoute>
                    <AdminIpManagement />
                </AdminRoute>
            } />
            <Route path="/admin/security/alerts" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/security/audit" element={
                <AdminRoute>
                    <AdminAuditTrail />
                </AdminRoute>
            } />
            <Route path="/admin/admins" element={
                <AdminRoute>
                    <AdvancedAdminDashboard />
                </AdminRoute>
            } />
            <Route path="/admin/errors" element={
                <AdminRoute>
                    <AdminErrorLogs />
                </AdminRoute>
            } />
            <Route path="/admin/performance" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/reports" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/email" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/api" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/maintenance" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/users/sessions" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/users/roles" element={
                <AdminRoute>
                    <AdminUserRoles />
                </AdminRoute>
            } />
            <Route path="/admin/users/banned" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/websites/pending" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/websites/flagged" element={
                <AdminRoute>
                    <div role="status" style={{padding:40}}>This administrative view is unavailable during the monitoring pilot. <a href="/admin">Return to administration</a></div>
                </AdminRoute>
            } />
            <Route path="/admin/websites/bulk" element={
                <AdminRoute>
                    <AdminBulkOperations />
                </AdminRoute>
            } />

            {/* 404 */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></Suspense>
    );
}

export default App;

