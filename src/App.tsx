import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { MainLayout } from './layouts/MainLayout';
import { Toaster } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingScreen } from './components/Effects';
import { useStore } from './hooks/useStore';
import Home from './pages/Home';
import Maintenance from './pages/Maintenance';

const Games = lazy(() => import('./pages/Games'));
const GamePage = lazy(() => import('./pages/GamePage'));
const Multiplayer = lazy(() => import('./pages/Multiplayer'));
const Wallet = lazy(() => import('./pages/Wallet'));
const History = lazy(() => import('./pages/History'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboards = lazy(() => import('./pages/Leaderboards'));
const Tournaments = lazy(() => import('./pages/Tournaments'));
const Achievements = lazy(() => import('./pages/Achievements'));
const Shop = lazy(() => import('./pages/Shop'));
const EarthMC = lazy(() => import('./pages/EarthMC'));
const Help = lazy(() => import('./pages/Help'));
const Settings = lazy(() => import('./pages/Settings'));
const Admin = lazy(() => import('./pages/Admin'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Friends = lazy(() => import('./pages/Friends'));
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Register })));
const Privacy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Terms })));
const ResponsiblePlay = lazy(() => import('./pages/Legal').then((m) => ({ default: m.ResponsiblePlay })));
const NotFound = lazy(() => import('./pages/NotFound'));

function Shell() {
  const maintenance = useStore((s) => s.admin.maintenance && s.admin.role === 'Player');
  const loc = useLocation();
  if (maintenance && loc.pathname !== '/admin') return <Maintenance />;
  return (
    <MainLayout>
      <ErrorBoundary key={loc.pathname}>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/games" element={<Games />} />
          <Route path="/games/:cat" element={<Games />} />
          <Route path="/game/:id" element={<GamePage />} />
          <Route path="/multiplayer" element={<Multiplayer />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/transactions" element={<Wallet />} />
          <Route path="/history" element={<History />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/leaderboards" element={<Leaderboards />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/achievements" element={<Achievements />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/earthmc" element={<EarthMC />} />
          <Route path="/help" element={<Help />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/responsible-play" element={<ResponsiblePlay />} />
          <Route path="/maintenance" element={<Maintenance />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      </ErrorBoundary>
    </MainLayout>
  );
}

export default function App() {
  const rm = useStore((s) => s.settings.reducedMotion);
  return (
    <MotionConfig reducedMotion={rm === 'on' ? 'always' : rm === 'off' ? 'never' : 'user'}>
      {/* HashRouter keeps deep links working on GitHub Pages without server rewrites. */}
      <HashRouter>
        <Shell />
      </HashRouter>
      <Toaster />
    </MotionConfig>
  );
}
