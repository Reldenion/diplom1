/**
 * App.jsx — root router with lazy-loaded pages and ProtectedRoute guards.
 *
 * Fix: use Outlet-based layout routing instead of nested <Routes> inside
 * a parent <Routes>. This ensures navigate('/dashboard') works correctly.
 */
import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import ProtectedRoute from './features/auth/ProtectedRoute';
import AppLayout from './components/Layout';
import { tokens } from './theme';

// Lazy-loaded pages
const LoginPage     = lazy(() => import('./features/auth/LoginPage'));
const Dashboard     = lazy(() => import('./components/Dashboard'));
const SubnetTree    = lazy(() => import('./features/ipam/SubnetTree'));
const IPGrid        = lazy(() => import('./features/ipam/IPGrid'));
const VRFPage       = lazy(() => import('./features/ipam/VRFPage'));
const VLANPage      = lazy(() => import('./features/ipam/VLANPage'));
const AuditLogPage  = lazy(() => import('./features/audit/AuditLogPage'));
const UsersPage     = lazy(() => import('./features/auth/UsersPage'));

function PageLoader() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
      <CircularProgress sx={{ color: tokens.cyan }} />
    </Box>
  );
}

/**
 * Layout wrapper: checks auth, wraps in AppLayout, renders child via <Outlet>.
 * This is the correct React Router v6 pattern for protected layout routes.
 */
function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <AppLayout>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected layout — all child routes share AppLayout + auth guard */}
        <Route element={<ProtectedLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard"    element={<Dashboard />} />
          <Route path="/subnets"      element={<SubnetTree />} />
          <Route path="/ip-addresses" element={<IPGrid />} />
          <Route path="/vrfs"         element={<VRFPage />} />
          <Route path="/vlans"        element={<VLANPage />} />
          <Route path="/audit"        element={<AuditLogPage />} />
          <Route path="/users"        element={<UsersPage />} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}
