import { Suspense, lazy, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LayoutShell } from './components/LayoutShell';
import type { AppRoute } from './components/LayoutShell';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const UserDashboardPage = lazy(() =>
  import('./pages/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage }))
);
const SubmitComplaintPage = lazy(() =>
  import('./pages/SubmitComplaintPage').then((m) => ({ default: m.SubmitComplaintPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const ComplaintManagementPage = lazy(() =>
  import('./pages/ComplaintManagementPage').then((m) => ({
    default: m.ComplaintManagementPage,
  }))
);
const RootCauseAnalysisPage = lazy(() =>
  import('./pages/RootCauseAnalysisPage').then((m) => ({ default: m.RootCauseAnalysisPage }))
);
const PreventionCenterPage = lazy(() =>
  import('./pages/PreventionCenterPage').then((m) => ({ default: m.PreventionCenterPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl p-6">
      <div className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white" />
    </div>
  );
}

function AppRouter() {
  const { isAuthenticated, user } = useAuth();
  const [route, setRoute] = useState<AppRoute>('landing');

  function navigate(target: AppRoute) {
    if (target !== 'landing' && target !== 'auth' && !isAuthenticated) {
      setRoute('auth');
      return;
    }

    const adminRoutes: AppRoute[] = [
      'admin-dashboard',
      'complaints',
      'root-causes',
      'prevention',
      'reports',
    ];
    if (adminRoutes.includes(target) && user?.role !== 'admin') {
      setRoute('user-dashboard');
      return;
    }

    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (route === 'landing') {
    return (
      <Suspense fallback={<PageFallback />}>
        <LandingPage onNavigate={navigate} />
      </Suspense>
    );
  }

  if (route === 'auth' || !isAuthenticated) {
    return (
      <Suspense fallback={<PageFallback />}>
        <AuthPage onNavigate={navigate} />
      </Suspense>
    );
  }

  return (
    <LayoutShell currentRoute={route} onNavigate={navigate}>
      <Suspense fallback={<PageFallback />}>
        {route === 'user-dashboard' && <UserDashboardPage onNavigate={navigate} />}
        {route === 'submit' && <SubmitComplaintPage onNavigate={navigate} />}
        {route === 'admin-dashboard' && <AdminDashboardPage onNavigate={navigate} />}
        {route === 'complaints' && <ComplaintManagementPage />}
        {route === 'root-causes' && <RootCauseAnalysisPage onNavigate={navigate} />}
        {route === 'prevention' && <PreventionCenterPage />}
        {route === 'reports' && <ReportsPage />}
      </Suspense>
    </LayoutShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
