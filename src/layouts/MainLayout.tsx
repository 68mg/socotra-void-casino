import { ReactNode, useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home, LayoutGrid, Sparkles, Cherry, Spade, Users, Gamepad2, Flag, Trophy, Swords, Award, ShoppingBag, User, History, Wallet,
  Globe2, LifeBuoy, Settings, ShieldCheck, Bell, Menu, X, ChevronsLeft, ChevronsRight, LogIn,
} from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { GoldAmount, Logo } from '../components/Pixel';
import { MyAvatar } from '../components/McHead';
import { patch } from '../services/actions';
import { rankFor, COSMETICS } from '../services/progression';
import { isOnline } from '../services/supabase';
import { useOnlineSession } from '../services/session';
import { Modal } from '../components/Modal';
import { sessionMinutes } from '../services/wallet';
import { notify } from '../services/actions';

export const NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/games', label: 'All Games', icon: LayoutGrid },
  { to: '/games/original', label: 'Original Games', icon: Sparkles },
  { to: '/games/slots', label: 'Slots', icon: Cherry },
  { to: '/games/table', label: 'Table Games', icon: Spade },
  { to: '/multiplayer', label: 'Multiplayer', icon: Users },
  { to: '/games/arcade', label: 'Arcade Games', icon: Gamepad2 },
  { to: '/games/racing', label: 'Racing', icon: Flag },
  { to: '/leaderboards', label: 'Leaderboards', icon: Trophy },
  { to: '/tournaments', label: 'Tournaments', icon: Swords },
  { to: '/achievements', label: 'Achievements', icon: Award },
  { to: '/shop', label: 'Cosmetic Shop', icon: ShoppingBag },
  { to: '/profile', label: 'My Profile', icon: User },
  { to: '/history', label: 'Game History', icon: History },
  { to: '/wallet', label: 'Wallet', icon: Wallet },
  { to: '/earthmc', label: 'EarthMC Statistics', icon: Globe2 },
  { to: '/help', label: 'Help Center', icon: LifeBuoy },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/admin', label: 'Administration', icon: ShieldCheck },
];

function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  // Staff tools only exist with the online backend, and only for signed-in staff.
  const staff = useOnlineSession().role !== null;
  const links = isOnline() && staff ? NAV : NAV.filter((n) => n.to !== '/admin');
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 p-2">
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/' || to === '/games'} onClick={onNavigate} title={collapsed ? label : undefined}
          className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-void/15 text-void shadow-[inset_3px_0_0_#B57BFF]' : 'text-muted hover:text-white hover:bg-white/5'} ${collapsed ? 'justify-center px-0' : ''}`}>
          <Icon className="w-[18px] h-[18px] shrink-0" />
          {!collapsed && <span className="truncate">{label}</span>}
        </NavLink>
      ))}
    </nav>
  );
}

function AgeGate() {
  const confirmed = useStore((s) => s.ageConfirmed);
  return (
    <Modal open={!confirmed} onClose={() => undefined} title="Welcome to Socotra Void Casino">
      <div className="space-y-3 text-sm">
        <div className="flex justify-center glow"><Logo size={72} /></div>
        <p>Socotra Void Casino is an <b>unofficial community project</b> for EarthMC players. It is not affiliated with, endorsed by or operated by EarthMC, Mojang or Microsoft.</p>
        <p>Gold here comes only from <b>EarthMC Gold you deposit</b> at the Socotra Bank, and you can withdraw it back in-game. It is never bought or sold for real money. Every game has a house edge: only play with Gold you can afford to lose. Practice mode is always free.</p>
        <p>Because it contains casino-style games, this site is for players aged <b>18 or over</b>.</p>
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button className="btn-void flex-1" onClick={() => patch((s) => ({ ...s, ageConfirmed: true }))}>I am 18 or older — enter</button>
          <a className="btn-ghost flex-1" href="https://earthmc.net" rel="noopener noreferrer">Leave</a>
        </div>
        <p className="text-xs text-muted">See <Link className="underline" to="/responsible-play">Responsible Play</Link>, <Link className="underline" to="/terms">Terms</Link> and <Link className="underline" to="/privacy">Privacy</Link>.</p>
      </div>
    </Modal>
  );
}

function RealityCheck() {
  const minutes = useStore((s) => s.limits.realityCheckMinutes);
  useEffect(() => {
    if (!minutes) return;
    const t = setInterval(() => notify('Reality check', `You have been playing for ${Math.round(sessionMinutes())} minutes. Remember to take breaks.`, 'limit'), minutes * 60000);
    return () => clearInterval(t);
  }, [minutes]);
  return null;
}

export function MainLayout({ children }: { children: ReactNode }) {
  const collapsed = useStore((s) => s.settings.sidebarCollapsed);
  const balance = useStore((s) => s.balance);
  const profile = useStore((s) => s.profile);
  const xp = useStore((s) => s.xp);
  const unread = useStore((s) => s.notifications.filter((n) => !n.read).length);
  const frame = useStore((s) => COSMETICS.find((c) => c.id === s.equipped.frame)?.value);
  const motionPref = useStore((s) => s.settings.reducedMotion);
  const online = useOnlineSession();
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  const rank = rankFor(xp);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = motionPref === 'on' ? 'true' : motionPref === 'off' ? 'false' : 'system';
  }, [motionPref]);

  return (
    <div className="min-h-screen flex">
      <aside className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen border-r border-white/5 bg-panel/80 backdrop-blur transition-all ${collapsed ? 'w-[68px]' : 'w-60'}`}>
        <Link to="/" className={`flex items-center gap-2 px-4 h-16 border-b border-white/5 ${collapsed ? 'justify-center px-0' : ''}`}>
          <span className="glow"><Logo size={30} /></span>
          {!collapsed && <span className="leading-tight"><span className="block h-pixel text-[10px] void-text">SOCOTRA</span><span className="block text-[10px] font-semibold tracking-[.3em] text-muted">VOID CASINO</span></span>}
        </Link>
        <div className="flex-1 overflow-y-auto"><Sidebar collapsed={collapsed} /></div>
        <button className="m-2 btn-ghost btn-sm" onClick={() => patch((s) => ({ ...s, settings: { ...s.settings, sidebarCollapsed: !collapsed } }))} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronsRight className="w-4 h-4" /> : <><ChevronsLeft className="w-4 h-4" /> Collapse</>}
        </button>
      </aside>

      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/70" onClick={() => setDrawer(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} className="absolute left-0 top-0 bottom-0 w-64 bg-panel border-r border-white/10 overflow-y-auto">
              <div className="flex items-center justify-between px-4 h-14 border-b border-white/5">
                <span className="flex items-center gap-2"><Logo size={26} /><span className="h-pixel text-[10px] void-text">SOCOTRA</span></span>
                <button className="btn-ghost btn-sm" onClick={() => setDrawer(false)} aria-label="Close menu"><X className="w-4 h-4" /></button>
              </div>
              <Sidebar collapsed={false} onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-40 h-14 sm:h-16 flex items-center gap-2 sm:gap-3 px-3 sm:px-5 border-b border-white/5 bg-bg/85 backdrop-blur">
          <button className="md:hidden btn-ghost btn-sm" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="w-5 h-5" /></button>
          <Link to="/" className="md:hidden" aria-label="Socotra Void Casino home"><Logo size={26} /></Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link to="/wallet" className="panel-2 px-3 py-1.5 flex items-center gap-2 hover:border-void/40" title="Your Gold balance">
              <GoldAmount value={online.user && online.balance !== null ? online.balance : balance} className="text-sm" />
              {online.user && <span className="hidden sm:inline text-[10px] text-emerald/80 font-semibold uppercase">Online</span>}
            </Link>
            <Link to="/notifications" className="relative btn-ghost btn-sm" aria-label={`Notifications (${unread} unread)`}>
              <Bell className="w-4 h-4" />
              {unread > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center">{unread > 9 ? '9+' : unread}</span>}
            </Link>
            {isOnline() && !online.user && <Link to="/login" className="btn-void btn-sm"><LogIn className="w-4 h-4" /> Log in</Link>}
            <Link to="/profile" className="flex items-center gap-2" aria-label="My profile">
              <MyAvatar size={34} frame={frame} />
              <span className="hidden sm:block leading-tight">
                <span className="block text-sm font-semibold max-w-[120px] truncate">{profile.username}</span>
                <span className="block text-[11px]" style={{ color: rank.rank.color }}>{rank.rank.name}</span>
              </span>
            </Link>
            <Link to="/settings" className="btn-ghost btn-sm hidden sm:inline-flex" aria-label="Settings"><Settings className="w-4 h-4" /></Link>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1400px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="border-t border-white/5 px-5 py-6 text-xs text-muted">
          <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <p>Socotra Void Casino is an unofficial fan project for the EarthMC community. Not affiliated with EarthMC, Mojang or Microsoft. Gold is EarthMC in-game currency — never bought or sold for real money. 18+.</p>
            <nav className="flex flex-wrap gap-3" aria-label="Legal">
              <Link to="/responsible-play" className="hover:text-white">Responsible Play</Link>
              <Link to="/terms" className="hover:text-white">Terms</Link>
              <Link to="/privacy" className="hover:text-white">Privacy</Link>
              <Link to="/help" className="hover:text-white">Support</Link>
              <Link to="/friends" className="hover:text-white">Friends</Link>
            </nav>
          </div>
        </footer>
      </div>
      <AgeGate />
      <RealityCheck />
    </div>
  );
}
