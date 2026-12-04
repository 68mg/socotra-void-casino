import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Megaphone, Trophy, Server, Users, Gamepad2 } from 'lucide-react';
import { GAMES, GAME_BY_ID, CATEGORIES } from '../games/catalog';
import { GameCard } from '../components/GameCard';
import { FloatingRelics } from '../components/Effects';
import { Pixel, Logo } from '../components/Pixel';
import { useStore } from '../hooks/useStore';
import { getServer, ServerInfo, hasEarthmcAccess } from '../services/earthmc';
import { currentSeason, rankFor } from '../services/progression';
import { ago, num } from '../utils/format';

function Row({ title, ids, empty }: { title: string; ids: string[]; empty?: string }) {
  const games = ids.map((id) => GAME_BY_ID[id]).filter(Boolean);
  return (
    <section>
      <h2 className="text-lg font-bold mb-3">{title}</h2>
      {games.length ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">{games.map((g) => <GameCard key={g.id} game={g} />)}</div>
      ) : <p className="text-sm text-muted panel p-4">{empty}</p>}
    </section>
  );
}

export default function Home() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const nav = useNavigate();
  const recent = useStore((s) => s.recent);
  const favorites = useStore((s) => s.favorites);
  const stats = useStore((s) => s.stats);
  const announcements = useStore((s) => s.admin.announcements);
  const tournaments = useStore((s) => s.admin.tournaments);
  const username = useStore((s) => s.profile.username);
  const xp = useStore((s) => s.xp);
  const rank = rankFor(xp);
  const [server, setServer] = useState<ServerInfo | null>(null);
  const [serverErr, setServerErr] = useState<string | null>(null);
  const season = currentSeason();
  useEffect(() => {
    if (!hasEarthmcAccess()) { setServerErr('no-key'); return; }
    getServer().then(setServer).catch((e: Error) => setServerErr(e.message));
  }, []);
  const mostPlayed = useMemo(() => Object.entries(stats).sort((a, b) => b[1].plays - a[1].plays).slice(0, 6).map(([id]) => id), [stats]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return GAMES.filter((g) => (cat === 'all' ? true : cat === 'original' ? g.original : cat === 'multiplayer' ? g.multiplayer : g.category === cat))
      .filter((g) => !t || g.name.toLowerCase().includes(t) || g.tagline.toLowerCase().includes(t));
  }, [q, cat]);
  const totalRounds = Object.values(stats).reduce((a, s) => a + s.plays, 0);
  const upcoming = tournaments.filter((t) => t.endsAt > Date.now()).sort((a, b) => a.startsAt - b.startsAt).slice(0, 3);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-void/25 min-h-[320px] sm:min-h-[400px] flex items-center shadow-void">
        <img src={`${import.meta.env.BASE_URL}images/hero.svg`} alt="" className="absolute inset-0 w-full h-full object-cover object-[70%_50%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/85 to-bg/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg/80 via-transparent to-transparent sm:hidden" />
        <FloatingRelics count={8} />
        <div className="relative max-w-2xl p-6 sm:p-10">
          {season && <span className="chip mb-3" style={{ background: `${season.color}22`, color: season.color, border: `1px solid ${season.color}55` }}>Seasonal event: {season.name}</span>}
          <div className="flex items-center gap-3 mb-3"><span className="glow"><Logo size={44} /></span><span className="text-[11px] font-bold tracking-[.35em] text-violet-200/80 uppercase">Stare into the void</span></div>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="h-pixel text-xl sm:text-3xl void-text leading-snug">Socotra Void Casino</motion.h1>
          <p className="mt-4 text-base sm:text-lg text-white/90">Welcome back, <b>{username}</b>! 40 original Minecraft-inspired games at the edge of the End — free Practice mode, EarthMC Gold deposits and published odds, built for the EarthMC community.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button className="btn-void text-base px-6" onClick={() => nav('/game/gold-rush-slots')}><Pixel name="eye" size={18} /> Play Void Rush Slots</button>
            <Link className="btn-ghost text-base" to="/games">Browse all 40 games</Link>
          </div>
          <p className="mt-4 text-xs text-muted">Unofficial community project. Deposit and withdraw EarthMC Gold at the Socotra Bank — never real money. 18+.</p>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel p-4"><div className="label flex items-center gap-1.5"><Gamepad2 className="w-3.5 h-3.5" /> Games</div><div className="text-2xl font-bold mt-1">40</div><div className="text-xs text-muted">all playable</div></div>
        <div className="panel p-4"><div className="label">Your rounds</div><div className="text-2xl font-bold mt-1">{num(totalRounds)}</div><div className="text-xs text-muted">this device</div></div>
        <div className="panel p-4"><div className="label flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> EarthMC online</div><div className="text-2xl font-bold mt-1">{server?.stats?.numOnlinePlayers ?? '—'}</div><div className="text-xs text-muted">{server ? 'live from api.earthmc.net' : serverErr === 'no-key' ? 'not configured' : serverErr ? 'API unavailable' : 'loading…'}</div></div>
        <div className="panel p-4"><div className="label">Your rank</div><div className="text-2xl font-bold mt-1" style={{ color: rank.rank.color }}>{rank.rank.name}</div><div className="text-xs text-muted">{num(xp)} XP</div></div>
      </section>

      <section className="panel p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input className="input pl-9" placeholder="Search 40 games…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search games" />
        </div>
        <div className="flex flex-wrap gap-1.5">{CATEGORIES.map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`tab ${cat === c.id ? 'tab-active' : ''}`}>{c.label}</button>)}</div>
        {(q || cat !== 'all') && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 pt-2">
            {filtered.map((g) => <GameCard key={g.id} game={g} />)}
            {!filtered.length && <p className="text-sm text-muted col-span-full">No games match “{q}”.</p>}
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-8 min-w-0">
          <Row title="Featured" ids={['gold-rush-slots', 'elytra-crash', 'blackjack', 'gold-mines', 'gold-plinko', 'horse-racing']} />
          <Row title="Recently played" ids={recent.slice(0, 6)} empty="Games you play will show up here." />
          <Row title="Favourites" ids={favorites.slice(0, 12)} empty="Tap the heart on any game to add it to your favourites." />
          <Row title="New releases" ids={GAMES.filter((g) => g.isNew).map((g) => g.id)} />
          <Row title="Your most played" ids={mostPlayed} empty="Play a few rounds to see your top games." />
        </div>
        <aside className="space-y-4">
          <div className="panel p-4">
            <h2 className="font-bold flex items-center gap-2 mb-3"><Megaphone className="w-4 h-4 text-void" /> Announcements</h2>
            {announcements.length ? announcements.slice(0, 4).map((a) => (
              <div key={a.id} className="mb-3 last:mb-0"><div className="font-semibold text-sm">{a.pinned && '📌 '}{a.title}</div><p className="text-sm text-muted">{a.body}</p><div className="text-[11px] text-muted">{ago(a.ts)}</div></div>
            )) : <p className="text-sm text-muted">No announcements.</p>}
          </div>
          <div className="panel p-4">
            <h2 className="font-bold flex items-center gap-2 mb-3"><Trophy className="w-4 h-4 text-void" /> Upcoming tournaments</h2>
            {upcoming.length ? upcoming.map((t) => <Link key={t.id} to="/tournaments" className="block mb-2 text-sm hover:text-void"><b>{t.name}</b><div className="text-xs text-muted">{GAME_BY_ID[t.gameId]?.name} · {new Date(t.startsAt).toLocaleDateString()}</div></Link>)
              : <p className="text-sm text-muted">No tournaments scheduled yet — check back soon.</p>}
          </div>
          <div className="panel p-4">
            <h2 className="font-bold flex items-center gap-2 mb-3"><Server className="w-4 h-4 text-emerald" /> EarthMC server</h2>
            {server ? (
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted">Online</dt><dd className="text-right font-semibold">{server.stats?.numOnlinePlayers ?? '—'} / {server.stats?.maxPlayers ?? '—'}</dd>
                <dt className="text-muted">Residents</dt><dd className="text-right font-semibold">{num(server.stats?.numResidents ?? 0)}</dd>
                <dt className="text-muted">Towns</dt><dd className="text-right font-semibold">{num(server.stats?.numTowns ?? 0)}</dd>
                <dt className="text-muted">Nations</dt><dd className="text-right font-semibold">{num(server.stats?.numNations ?? 0)}</dd>
              </dl>
            ) : <p className="text-sm text-muted">{serverErr === 'no-key' ? 'Live server stats are not configured for this deployment.' : serverErr ? `Could not reach the EarthMC API (${serverErr}).` : 'Loading live data…'}</p>}
            <Link to="/earthmc" className="btn-ghost btn-sm w-full mt-3">EarthMC statistics</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
