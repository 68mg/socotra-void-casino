import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Lock, Globe, Copy, Bot, Play, LogOut, Send, Eye, Crown, UserX } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { Room, RoomState, RoomGame, ROOM_GAMES, newRoomState, lobbyChannel, LobbyEntry, RoomPlayer } from '../services/multiplayer';
import { RACES, racerPay } from '../games/logic/instant';
import { Pixel } from '../components/Pixel';
import { McHead } from '../components/McHead';
import { setFlag } from '../services/actions';
import { toast } from '../components/Toast';
import { isOnline } from '../services/supabase';
import { GAMES } from '../games/catalog';
import { ago } from '../utils/format';

const MATCH_KEY = 'socotra-matches';
interface MatchRecord { ts: number; game: RoomGame; room: string; winner: string; players: string[] }
const readMatches = (): MatchRecord[] => { try { return JSON.parse(localStorage.getItem(MATCH_KEY) ?? '[]'); } catch { return []; } };

function useMe(): RoomPlayer {
  const name = useStore((s) => s.profile.username);
  const mc = useStore((s) => s.profile.mcUuid || s.profile.mcName);
  const id = useMemo(() => {
    let v = sessionStorage.getItem('socotra-player-id');
    if (!v) { v = crypto.randomUUID(); sessionStorage.setItem('socotra-player-id', v); }
    return v;
  }, []);
  return useMemo(() => ({ id, name, mc: mc || undefined, score: 0, credits: 1000 }), [id, name, mc]);
}

function RoomView({ room, onLeave }: { room: Room; onLeave: () => void }) {
  const [s, setS] = useState<RoomState | null>(room.state);
  const [text, setText] = useState('');
  const blocked = useStore((st) => st.blocked);
  const chatEnd = useRef<HTMLDivElement>(null);
  const recorded = useRef<number>(0);
  useEffect(() => room.subscribe((st) => {
    setS(st);
    if (st && room.isHost) sessionStorage.setItem('socotra-room-state', JSON.stringify(st));
  }), [room]);
  useEffect(() => {
    void chatEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [s?.chat.length]);
  useEffect(() => {
    if (s?.status === 'finished' && s.winner && recorded.current !== s.updatedAt) {
      recorded.current = s.updatedAt;
      const rec: MatchRecord = { ts: Date.now(), game: s.game, room: s.name, winner: s.winner, players: s.players.filter((p) => !p.spectator).map((p) => p.name) };
      localStorage.setItem(MATCH_KEY, JSON.stringify([rec, ...readMatches()].slice(0, 50)));
    }
  }, [s]);
  if (!s) return <div className="panel p-6 text-center text-muted">Connecting to room {room.code}… If the host has left, the room no longer exists. <button className="btn-ghost btn-sm ml-2" onClick={onLeave}>Back to lobby</button></div>;
  const me = s.players.find((p) => p.id === room.me.id);
  const active = s.players.filter((p) => !p.spectator);
  const g = ROOM_GAMES[s.game];
  const copy = () => { void navigator.clipboard?.writeText(s.code); toast('Invite code copied', 'success'); };
  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-4">
      <div className="space-y-4 min-w-0">
        <div className="panel p-4 flex flex-wrap items-center gap-3">
          <Pixel name={g.sprite} size={36} />
          <div className="flex-1 min-w-0"><div className="font-bold text-lg truncate">{s.name}</div><div className="text-xs text-muted">{g.name} · {s.isPrivate ? 'Private' : 'Public'} · {active.length}/{s.maxPlayers} players · {s.status}</div></div>
          <button className="btn-ghost btn-sm font-mono" onClick={copy}><Copy className="w-4 h-4" /> {s.code}</button>
          <button className="btn-ghost btn-sm" onClick={onLeave}><LogOut className="w-4 h-4" /> Leave</button>
        </div>
        <div className="panel p-5 table-felt">
          <p className="text-sm text-white/80 mb-4">{g.desc} <span className="text-void">Practice credits only — no Gold at stake.</span></p>
          {s.status === 'finished' && <div className="panel-2 p-4 mb-4 text-center"><div className="h-pixel text-[10px] text-void">MATCH OVER</div><div className="text-xl font-bold mt-1">🏆 {s.winner}</div></div>}
          <div className="grid sm:grid-cols-2 gap-2">
            {active.map((p) => (
              <div key={p.id} className={`panel-2 p-3 flex items-center gap-3 ${p.id === room.me.id ? 'border-void/50' : ''}`}>
                <McHead id={p.mc} name={p.name} size={36} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate flex items-center gap-1">{p.id === s.hostId && <Crown className="w-3.5 h-3.5 text-void" />}{p.name}{p.bot && <span className="chip bg-white/10 ml-1"><Bot className="w-3 h-3" /> bot</span>}</div>
                  <div className="text-xs text-muted">{p.last ?? 'Ready'}{s.game === 'race-night' && p.pick !== undefined ? ` · pick: ${RACES.horse[p.pick].name}` : ''}</div>
                </div>
                <div className="text-right"><div className="text-lg font-bold text-void tabular-nums">{s.game === 'race-night' ? p.credits : p.score}</div><div className="text-[10px] text-muted">{s.game === 'race-night' ? 'credits' : 'rounds'}</div></div>
                {room.isHost && p.id !== room.me.id && <button className="btn-ghost btn-sm" aria-label={`Remove ${p.name}`} onClick={() => room.kick(p.id)}><UserX className="w-4 h-4" /></button>}
              </div>
            ))}
          </div>
          {s.game === 'race-night' && me && !me.spectator && s.status !== 'finished' && (
            <div className="mt-4"><div className="label mb-1">Your horse</div><div className="flex flex-wrap gap-1.5">{RACES.horse.map((h, i) => <button key={h.name} className={`btn-sm btn ${me.pick === i ? 'bg-void text-black' : 'bg-black/30 border border-white/10'}`} onClick={() => room.pick(i)}>{h.name} · {racerPay(RACES.horse, i)}x</button>)}</div></div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {room.isHost ? (
              <>
                {s.status !== 'playing' && <button className="btn-void" disabled={active.length < 2} onClick={() => { room.start(); setFlag('hosted-room'); }}><Play className="w-4 h-4" /> {s.status === 'finished' ? 'Rematch' : 'Start match'}</button>}
                {s.status === 'playing' && <button className="btn-void" onClick={() => void room.nextRound()}>{s.game === 'race-night' ? 'Run race' : 'Play round'} {s.round + 1}</button>}
                <button className="btn-ghost" disabled={active.length >= s.maxPlayers || s.status === 'playing'} onClick={() => room.addBot()}><Bot className="w-4 h-4" /> Add practice bot</button>
              </>
            ) : <p className="text-sm text-white/70">{me?.spectator ? <><Eye className="inline w-4 h-4" /> You are spectating.</> : 'Waiting for the host…'}</p>}
          </div>
          {active.length < 2 && room.isHost && <p className="text-xs text-white/60 mt-2">Need at least 2 players. Share the invite code, open this page in another tab, or add a practice bot.</p>}
        </div>
        {s.log.length > 0 && <div className="panel p-4"><h3 className="label mb-2">Match log</h3><ul className="text-sm space-y-0.5">{s.log.map((l, i) => <li key={i} className={i === 0 ? 'text-white' : 'text-muted'}>{l}</li>)}</ul></div>}
        {s.players.some((p) => p.spectator) && <div className="panel p-4 text-sm"><span className="label">Spectators: </span>{s.players.filter((p) => p.spectator).map((p) => p.name).join(', ')}</div>}
      </div>
      <div className="panel p-4 flex flex-col h-[520px]">
        <h3 className="label mb-2">Room chat (moderated)</h3>
        <div className="flex-1 overflow-y-auto space-y-1.5 text-sm pr-1">
          {s.chat.filter((m) => !blocked.includes(m.from)).map((m) => <div key={m.id} className={m.system ? 'text-xs text-muted italic' : ''}>{!m.system && <b className="text-void">{m.from}: </b>}{m.text}</div>)}
          <div ref={chatEnd} />
        </div>
        <form className="flex gap-2 mt-2" onSubmit={(e) => { e.preventDefault(); room.chat(text); setText(''); }}>
          <input className="input" maxLength={240} value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something nice…" aria-label="Chat message" />
          <button className="btn-void btn-sm" aria-label="Send"><Send className="w-4 h-4" /></button>
        </form>
      </div>
    </div>
  );
}

export default function Multiplayer() {
  const me = useMe();
  const [room, setRoom] = useState<Room | null>(null);
  const [entries, setEntries] = useState<Record<string, LobbyEntry>>({});
  const [form, setForm] = useState({ name: '', game: 'dice-duel' as RoomGame, isPrivate: false, max: 4 });
  const [code, setCode] = useState('');
  const [matches] = useState(readMatches);
  const lobby = useRef<ReturnType<typeof lobbyChannel> | null>(null);

  useEffect(() => {
    lobby.current = lobbyChannel((e) => setEntries((x) => ({ ...x, [e.code]: e })));
    const t = setInterval(() => setEntries((x) => Object.fromEntries(Object.entries(x).filter(([, e]) => Date.now() - e.seen < 8000))), 3000);
    // Reconnect to a room from earlier in this browser session.
    try {
      const saved = JSON.parse(sessionStorage.getItem('socotra-room') ?? 'null') as { code: string } | null;
      const st = JSON.parse(sessionStorage.getItem('socotra-room-state') ?? 'null') as RoomState | null;
      if (saved) setRoom(new Room(saved.code, me, st && st.code === saved.code && st.hostId === me.id ? st : undefined));
    } catch { /* ignore */ }
    return () => { lobby.current?.close(); clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Hosts announce their public room to the lobby every 2 seconds.
  useEffect(() => {
    if (!room) return;
    const t = setInterval(() => { const e = room.lobbyEntry(); if (e && room.isHost && !e.isPrivate) lobby.current?.announce(e); }, 2000);
    return () => clearInterval(t);
  }, [room]);

  const create = () => {
    const st = newRoomState(form.name, form.game, form.isPrivate, form.max, me);
    setRoom(new Room(st.code, me, st));
  };
  const join = (c: string) => {
    const clean = c.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 6) return toast('Invite codes are 6 characters.', 'error');
    setRoom(new Room(clean, me));
  };
  const leave = () => { room?.leave(); sessionStorage.removeItem('socotra-room-state'); setRoom(null); };
  const list = Object.values(entries).filter((e) => e.code !== room?.code);

  if (room) return <div className="space-y-4"><h1 className="text-2xl font-extrabold">Multiplayer</h1><RoomView room={room} onLeave={leave} /></div>;
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold">Multiplayer</h1>
        <p className="text-sm text-muted">{isOnline() ? 'Rooms sync in real time through Supabase Realtime; round outcomes are drawn on the server.' : 'Rooms sync between tabs and windows on this device — open a second tab to play against yourself, or add practice bots.'} All rooms use practice credits only.</p></div>
      <div className="grid lg:grid-cols-[1fr_360px] gap-4">
        <section className="panel p-4">
          <h2 className="font-bold mb-3 flex items-center gap-2"><Globe className="w-4 h-4" /> Lobby browser</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Room</th><th>Game</th><th>Players</th><th>Status</th><th /></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.code} className="border-t border-white/5">
                    <td className="py-2 font-semibold">{e.name}</td><td>{ROOM_GAMES[e.game].name}</td><td>{e.players}/{e.maxPlayers} <span className="text-muted">({Math.max(0, e.maxPlayers - e.players)} free)</span></td><td className="capitalize">{e.status}</td>
                    <td className="text-right"><button className="btn-void btn-sm" onClick={() => join(e.code)}>{e.players >= e.maxPlayers || e.status !== 'waiting' ? 'Spectate' : 'Join'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p className="text-sm text-muted py-4">No open public rooms right now. Create one!</p>}
          </div>
          <div className="mt-4 border-t border-white/5 pt-4">
            <h3 className="label mb-2">Single-player games with multiplayer variants</h3>
            <div className="flex flex-wrap gap-2">{GAMES.filter((g) => g.multiplayer).map((g) => <Link key={g.id} to={`/game/${g.id}`} className="panel-2 px-2.5 py-1.5 text-sm flex items-center gap-1.5 hover:border-void/40"><Pixel name={g.sprite} size={16} />{g.name}</Link>)}</div>
          </div>
        </section>
        <div className="space-y-4">
          <section className="panel p-4 space-y-3">
            <h2 className="font-bold flex items-center gap-2"><Users className="w-4 h-4" /> Create a room</h2>
            <input className="input" placeholder="Room name" maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Room name" />
            <select className="input" value={form.game} onChange={(e) => setForm({ ...form, game: e.target.value as RoomGame })} aria-label="Game">{(Object.keys(ROOM_GAMES) as RoomGame[]).map((k) => <option key={k} value={k}>{ROOM_GAMES[k].name}</option>)}</select>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPrivate} onChange={(e) => setForm({ ...form, isPrivate: e.target.checked })} /> <Lock className="w-3.5 h-3.5" /> Private (invite code only)</label>
              <label className="text-sm ml-auto">Max <select className="input w-auto py-1 inline" value={form.max} onChange={(e) => setForm({ ...form, max: +e.target.value })} aria-label="Max players">{[2, 3, 4, 5, 6, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
            </div>
            <button className="btn-void w-full" onClick={create}>Create room</button>
          </section>
          <section className="panel p-4 space-y-2">
            <h2 className="font-bold">Join with invite code</h2>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); join(code); }}><input className="input font-mono uppercase" maxLength={6} placeholder="ABC123" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Invite code" /><button className="btn-ghost">Join</button></form>
          </section>
          <section className="panel p-4">
            <h2 className="font-bold mb-2">Match history</h2>
            {matches.length ? <ul className="text-sm space-y-1">{matches.slice(0, 8).map((m) => <li key={m.ts} className="flex justify-between gap-2"><span className="truncate">{ROOM_GAMES[m.game].name}: <b>{m.winner}</b></span><span className="text-muted shrink-0">{ago(m.ts)}</span></li>)}</ul> : <p className="text-sm text-muted">No matches yet.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
