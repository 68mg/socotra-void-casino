import { useEffect, useState } from 'react';
import { Search, RefreshCw, AlertTriangle } from 'lucide-react';
import { getServer, getOnline, getPlayers, getTowns, getNations, hasEarthmcAccess, ServerInfo, EmcPlayer, EmcTown, EmcNation, Ref } from '../services/earthmc';
import { McHead, McHead3D } from '../components/McHead';
import { patch } from '../services/actions';
import { toast } from '../components/Toast';
import { num, plainMcText as plain } from '../utils/format';

export default function EarthMC() {
  const [server, setServer] = useState<ServerInfo | null>(null);
  const [online, setOnline] = useState<{ count: number; players: Ref[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState<'players' | 'towns' | 'nations'>('players');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<(EmcPlayer | EmcTown | EmcNation)[] | null>(null);
  const [loading, setLoading] = useState(false);
  const load = () => {
    setErr(null);
    if (!hasEarthmcAccess()) { setErr('no-key'); return; }
    Promise.all([getServer(), getOnline()]).then(([s, o]) => { setServer(s); setOnline(o); }).catch((e: Error) => setErr(e.message));
  };
  useEffect(load, []);
  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    const names = q.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10);
    if (!names.length) return;
    setLoading(true);
    try {
      setResults(kind === 'players' ? await getPlayers(names) : kind === 'towns' ? await getTowns(names) : await getNations(names));
    } catch (er) {
      toast((er as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }
  const linkProfile = (p: EmcPlayer) => {
    patch((s) => ({ ...s, profile: { ...s.profile, mcName: p.name, mcUuid: p.uuid, town: p.town?.name ?? '', nation: p.nation?.name ?? '' } }));
    toast('Linked! Your Minecraft skin is now your profile picture. (Public data only — no account access.)', 'success');
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold">EarthMC Statistics</h1><p className="text-sm text-muted">Live, read-only public data from the official EarthMC API v4. This page is read-only; Gold only moves through the Socotra Bank on the Wallet page.</p></div>
        <button className="btn-ghost btn-sm ml-auto" onClick={load}><RefreshCw className="w-4 h-4" /> Refresh</button>
      </div>
      {err === 'no-key' && <div className="panel p-4 flex gap-2 text-sm"><AlertTriangle className="w-4 h-4 text-amber-300" /> Live EarthMC data is not configured for this deployment yet.</div>}
      {err && err !== 'no-key' && <div className="panel p-4 border-red-500/40 flex gap-2 text-sm"><AlertTriangle className="w-4 h-4 text-red-400" /> Could not load EarthMC data: {err}</div>}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Online players', server?.stats?.numOnlinePlayers, server?.stats?.maxPlayers ? `of ${server.stats.maxPlayers}` : ''],
          ['Residents', server?.stats?.numResidents, `${num(server?.stats?.numNomads ?? 0)} nomads`],
          ['Towns', server?.stats?.numTowns, `${num(server?.stats?.numTownBlocks ?? 0)} town blocks`],
          ['Nations', server?.stats?.numNations, server?.version ? `v${server.version}` : ''],
        ].map(([l, v, sub]) => <div key={l as string} className="panel p-4"><div className="label">{l}</div><div className="text-2xl font-bold">{v !== undefined ? num(v as number) : '—'}</div><div className="text-xs text-muted">{sub}</div></div>)}
      </section>
      {server?.voteParty && <div className="panel p-4 text-sm">Vote party: <b>{num(server.voteParty.numRemaining ?? 0)}</b> votes remaining of {num(server.voteParty.target ?? 0)}. Moon phase: {server.moonPhase?.toLowerCase().replace(/_/g, ' ')}.</div>}
      <section className="panel p-4 space-y-3">
        <h2 className="font-bold">Look up players, towns and nations</h2>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { if (!hasEarthmcAccess()) { e.preventDefault(); toast('Live EarthMC data is not configured for this deployment.', 'error'); return; } void search(e); }}>
          <select className="input w-auto" value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setResults(null); }} aria-label="Search type"><option value="players">Players</option><option value="towns">Towns</option><option value="nations">Nations</option></select>
          <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" /><input className="input pl-9" placeholder="Names or UUIDs, comma separated" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search query" /></div>
          <button className="btn-void" disabled={loading}>{loading ? 'Searching…' : 'Search'}</button>
        </form>
        {results && (results.length === 0 ? <p className="text-sm text-muted">No public results. (Players can opt out of the API.)</p> : (
          <div className="grid md:grid-cols-2 gap-3">
            {results.map((r) => {
              if (kind === 'players') {
                const p = r as EmcPlayer;
                return (
                  <div key={p.uuid} className="panel-2 p-4 flex gap-4 items-start">
                    <McHead3D id={p.uuid} name={p.name} size={72} />
                    <div className="flex-1 min-w-0 text-sm space-y-1">
                      <div className="font-bold text-base leading-snug break-words">
                        {plain(p.title) && <span className="text-violet-200/90">{plain(p.title)} </span>}
                        {p.name}
                        {plain(p.surname) && <span className="text-muted font-semibold"> {plain(p.surname)}</span>}
                        {p.status?.isOnline && <span className="chip bg-emerald/20 text-emerald ml-2 align-middle">online</span>}
                      </div>
                      <div className="text-muted text-[11px] font-mono break-all">{p.uuid}</div>
                      <div className="break-words">Town: <b>{p.town?.name ?? 'Nomad'}</b>{p.status?.isMayor ? ' (Mayor)' : ''} · Nation: <b>{p.nation?.name ?? '—'}</b>{p.status?.isKing ? ' (Leader)' : ''}</div>
                      {p.stats?.balance !== undefined && <div>EarthMC balance: <b>{num(p.stats.balance)} G</b> <span className="text-xs text-muted">(real server Gold — read only)</span></div>}
                      {p.timestamps?.registered && <div className="text-xs text-muted">Registered {new Date(p.timestamps.registered).toLocaleDateString()}</div>}
                      <button className="btn-ghost btn-sm mt-2 max-w-full" onClick={() => linkProfile(p)}>This is me — use my skin</button>
                    </div>
                  </div>
                );
              }
              if (kind === 'towns') {
                const t = r as EmcTown;
                return <div key={t.uuid} className="panel-2 p-4 text-sm"><div className="font-bold text-base">{t.name}</div><div>Mayor: {t.mayor?.name ?? '—'} · Nation: {t.nation?.name ?? 'none'}</div><div>{num(t.stats?.numResidents ?? 0)} residents · {num(t.stats?.numTownBlocks ?? 0)} blocks · bank {num(t.stats?.balance ?? 0)} G</div>{t.board && <p className="text-muted mt-1 italic">“{t.board}”</p>}</div>;
              }
              const n = r as EmcNation;
              return <div key={n.uuid} className="panel-2 p-4 text-sm"><div className="font-bold text-base">{n.name}</div><div>Leader: {n.king?.name ?? '—'} · Capital: {n.capital?.name ?? '—'}</div><div>{num(n.stats?.numTowns ?? 0)} towns · {num(n.stats?.numResidents ?? 0)} residents · bank {num(n.stats?.balance ?? 0)} G</div>{n.board && <p className="text-muted mt-1 italic">“{n.board}”</p>}</div>;
            })}
          </div>
        ))}
      </section>
      <section className="panel p-4">
        <h2 className="font-bold mb-3">Online now {online ? `(${num(online.count)})` : ''}</h2>
        {online ? <div className="flex flex-wrap gap-2 max-h-80 overflow-y-auto">{online.players.slice(0, 200).map((p) => <span key={p.uuid} className="panel-2 pl-1 pr-2 py-1 flex items-center gap-1.5 text-xs"><McHead id={p.uuid} name={p.name} size={18} lazy />{p.name}</span>)}</div> : <p className="text-sm text-muted">{err === 'no-key' ? 'Not configured.' : err ? 'Unavailable.' : 'Loading…'}</p>}
        <p className="text-xs text-muted mt-2">Players who opted out of the API are counted but not listed.</p>
      </section>
    </div>
  );
}
