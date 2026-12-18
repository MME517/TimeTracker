import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider, isStaff, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import { Skeleton } from './components/ui';
import Layout from './components/Layout';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import TimeEntries from './pages/TimeEntries';
import ShiftsReports from './pages/ShiftsReports';

function RequireStaff({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center"><Skeleton className="h-8 w-40" /></div>;
  if (!session || !isStaff(session)) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route element={<RequireStaff><Layout /></RequireStaff>}>
              <Route index element={<Dashboard />} />
              <Route path="time-entries" element={<TimeEntries />} />
              <Route path="shifts-reports" element={<ShiftsReports />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}