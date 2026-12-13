import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const PlayersPage = lazy(() => import('./pages/PlayersPage').then((m) => ({ default: m.PlayersPage })));
const PlayerDetailPage = lazy(() => import('./pages/PlayerDetailPage').then((m) => ({ default: m.PlayerDetailPage })));
const CoursesPage = lazy(() => import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage })));
const FoodPlansPage = lazy(() => import('./pages/FoodPlansPage').then((m) => ({ default: m.FoodPlansPage })));
const AdminsPage = lazy(() => import('./pages/AdminsPage').then((m) => ({ default: m.AdminsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SetupPage = lazy(() => import('./pages/SetupPage').then((m) => ({ default: m.SetupPage })));

const RouteFallback: React.FC = () => (
  <div className="mx-auto max-w-7xl animate-pulse space-y-5">
    <div className="flex items-center justify-between gap-4">
      <div className="h-9 w-52 rounded-2xl bg-[#E4E8E2] dark:bg-white/10" />
      <div className="h-9 w-36 rounded-xl bg-[#E4E8E2] dark:bg-white/10" />
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="h-28 rounded-2xl bg-[#E4E8E2] dark:bg-white/10" />
      ))}
    </div>
    <div className="h-72 rounded-2xl bg-[#E4E8E2] dark:bg-white/10" />
  </div>
);

const AppRoutes: React.FC = () => {
  const { loading, needsSetup, admin } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F3F5F2] dark:bg-[#111514]">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-teal-700/20 border-t-teal-700 dark:border-teal-400/20 dark:border-t-teal-400" />
        <div className="text-xs font-bold tracking-wider text-teal-800 uppercase dark:text-teal-300">ZRNG GYM</div>
      </div>
    );
  }

  if (needsSetup) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <SetupPage />
      </Suspense>
    );
  }

  if (!admin) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LoginPage />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/players" element={<PlayersPage />} />
          <Route path="/players/:id" element={<PlayerDetailPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/food-plans" element={<FoodPlansPage />} />
          <Route path="/admins" element={<AdminsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
