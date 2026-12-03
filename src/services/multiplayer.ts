/**
 * Multiplayer rooms.
 * Transport:
 *  - Online (Supabase configured + signed in): Supabase Realtime broadcast/presence on `room:<code>`;
 *    outcomes are drawn by the `room-action` Edge Function (server-authoritative) and recorded in the DB.
 *  - Local mode: BroadcastChannel, so tabs/windows on the same device can play together for real,
 *    plus optional clearly-labelled practice bots. The room host's client draws outcomes with the secure RNG.
 * Rooms use practice credits only; no wallet Gold is ever at stake in multiplayer.
 */
import { secureRng, shuffle } from '../games/logic/rng';
import { newShoe, Card } from '../games/logic/cards';
import { RACES, racerPay } from '../games/logic/instant';
import { supabase } from './supabase';
import { onlineSession } from './session';
import type { ChatMessage } from '../types';
import { moderate } from './actions';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type RoomGame = 'dice-duel' | 'high-card' | 'race-night';
export const ROOM_GAMES: Record<RoomGame, { name: string; desc: string; sprite: string }> = {
  'dice-duel': { name: 'Dice Duel', desc: 'Everyone rolls two dice. Highest total takes the round. First to 3 round wins takes the match.', sprite: 'dice' },
  'high-card': { name: 'High Card Showdown', desc: 'One shared deck. Each player is dealt a card; highest rank wins the round (ties share). First to 3.', sprite: 'card' },
  'race-night': { name: 'Race Night', desc: 'Everyone backs a horse with 100 practice credits. Winners score credits at the published odds. 5 races per match.', sprite: 'horse' },
};

export interface RoomPlayer {
  id: string;
  name: string;
  /** Minecraft username or UUID, used to show the player's skin. */
  mc?: string;
  bot?: boolean;
  spectator?: boolean;
  score: number;
  credits: number;
  pick?: number;
  last?: string;
}
export interface RoomState {
  code: string;
  name: string;
  game: RoomGame;
  isPrivate: boolean;
  maxPlayers: number;
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  round: number;
  players: RoomPlayer[];
  chat: ChatMessage[];
  log: string[];
  winner?: string;
  updatedAt: number;
}
export interface LobbyEntry {
  code: string;
  name: string;
  game: RoomGame;
  players: number;
  maxPlayers: number;
  status: RoomState['status'];
  isPrivate: boolean;
  seen: number;
}

type Msg =
  | { t: 'state'; state: RoomState }
  | { t: 'join'; player: RoomPlayer }
  | { t: 'leave'; id: string }
  | { t: 'chat'; msg: ChatMessage }
  | { t: 'pick'; id: string; pick: number }
  | { t: 'announce'; entry: LobbyEntry };

const BOT_NAMES = ['Bot · Clank', 'Bot · Redstone', 'Bot · Cobble', 'Bot · Piston'];
export const makeCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[secureRng.int(32)]).join('');

// ---------------- Pure game logic (host side) ----------------
export function playRound(s: RoomState, draw: { dice?: number[][]; cards?: Card[]; raceWinner?: number }): RoomState {
  const active = s.players.filter((p) => !p.spectator);
  const players = s.players.map((p) => ({ ...p }));
  const by = (id: string) => players.find((p) => p.id === id)!;
  let log = '';
  if (s.game === 'dice-duel') {
    const totals = active.map((p, i) => ({ id: p.id, d: draw.dice![i], t: draw.dice![i][0] + draw.dice![i][1] }));
    const best = Math.max(...totals.map((x) => x.t));
    totals.forEach((x) => {
      by(x.id).last = `${x.d[0]} + ${x.d[1]} = ${x.t}`;
      if (x.t === best) by(x.id).score += 1;
    });
    log = `Round ${s.round + 1}: ${totals.filter((x) => x.t === best).map((x) => by(x.id).name).join(' & ')} rolled ${best}`;
  } else if (s.game === 'high-card') {
    const dealt = active.map((p, i) => ({ id: p.id, c: draw.cards![i] }));
    const best = Math.max(...dealt.map((x) => x.c.rank));
    dealt.forEach((x) => {
      by(x.id).last = `${x.c.rank > 10 ? ['J', 'Q', 'K', 'A'][x.c.rank - 11] : x.c.rank}${['♠', '♥', '♦', '♣'][x.c.suit]}`;
      if (x.c.rank === best) by(x.id).score += 1;
    });
    log = `Round ${s.round + 1}: high card ${dealt.filter((x) => x.c.rank === best).map((x) => by(x.id).name).join(' & ')}`;
  } else {
    const race = RACES.horse;
    const w = draw.raceWinner!;
    active.forEach((p) => {
      const pl = by(p.id);
      const pick = pl.pick ?? 0;
      pl.credits -= 100;
      if (pick === w) {
        const won = Math.floor(100 * racerPay(race, w));
        pl.credits += won;
        pl.score += won - 100;
      } else pl.score -= 100;
      pl.last = `backed ${race[pick].name}`;
    });
    log = `Race ${s.round + 1}: ${race[w].name} wins!`;
  }
  const round = s.round + 1;
  let status: RoomState['status'] = 'playing';
  let winner: string | undefined;
  const target = s.game === 'race-night' ? 5 : 3;
  const done = s.game === 'race-night' ? round >= target : players.some((p) => !p.spectator && p.score >= target);
  if (done) {
    status = 'finished';
    const top = Math.max(...players.filter((p) => !p.spectator).map((p) => p.score));
    winner = players.filter((p) => !p.spectator && p.score === top).map((p) => p.name).join(' & ');
  }
  return { ...s, players, round, status, winner, log: [log, ...s.log].slice(0, 30), updatedAt: Date.now() };
}

export function localDraw(s: RoomState) {
  const n = s.players.filter((p) => !p.spectator).length;
  if (s.game === 'dice-duel') return { dice: Array.from({ length: n }, () => [secureRng.int(6) + 1, secureRng.int(6) + 1]) };
  if (s.game === 'high-card') return { cards: newShoe(secureRng, 1).slice(0, n) };
  const race = RACES.horse;
  const total = race.reduce((a, r) => a + r.weight, 0);
  let x = secureRng.int(total);
  let w = 0;
  for (let i = 0; i < race.length; i++) {
    if (x < race[i].weight) { w = i; break; }
    x -= race[i].weight;
  }
  return { raceWinner: w };
}

// ---------------- Transport ----------------
export interface RoomConnection {
  send(m: Msg): void;
  close(): void;
}

function connect(code: string, onMsg: (m: Msg) => void): RoomConnection {
  if (supabase && onlineSession.get().user) {
    const ch: RealtimeChannel = supabase.channel(`room:${code}`, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'msg' }, ({ payload }) => onMsg(payload as Msg)).subscribe();
    return { send: (m) => void ch.send({ type: 'broadcast', event: 'msg', payload: m }), close: () => void supabase!.removeChannel(ch) };
  }
  if (typeof BroadcastChannel === 'undefined') return { send: () => undefined, close: () => undefined };
  const bc = new BroadcastChannel(`socotra-room-${code}`);
  bc.onmessage = (e) => onMsg(e.data as Msg);
  return { send: (m) => bc.postMessage(m), close: () => bc.close() };
}

export function lobbyChannel(onEntry: (e: LobbyEntry) => void): { announce: (e: LobbyEntry) => void; close: () => void } {
  if (typeof BroadcastChannel === 'undefined') return { announce: () => undefined, close: () => undefined };
  const bc = new BroadcastChannel('socotra-lobby');
  bc.onmessage = (e) => (e.data as Msg).t === 'announce' && onEntry((e.data as { entry: LobbyEntry }).entry);
  return { announce: (entry) => bc.postMessage({ t: 'announce', entry }), close: () => bc.close() };
}

export class Room {
  state: RoomState | null = null;
  private conn: RoomConnection;
  private listeners = new Set<(s: RoomState | null) => void>();
  constructor(public code: string, public me: RoomPlayer, initial?: RoomState) {
    this.conn = connect(code, (m) => this.onMsg(m));
    if (initial) this.setState(initial, true);
    else this.conn.send({ t: 'join', player: me });
    sessionStorage.setItem('socotra-room', JSON.stringify({ code, me })); // reconnection support
  }
  get isHost() {
    return this.state?.hostId === this.me.id;
  }
  subscribe(l: (s: RoomState | null) => void) {
    this.listeners.add(l);
    l(this.state);
    return () => {
      this.listeners.delete(l);
    };
  }
  private setState(s: RoomState, broadcast: boolean) {
    this.state = s;
    this.listeners.forEach((l) => l(s));
    if (broadcast) this.conn.send({ t: 'state', state: s });
  }
  private onMsg(m: Msg) {
    if (m.t === 'state') {
      if (!this.state || m.state.updatedAt >= this.state.updatedAt) this.setState(m.state, false);
      return;
    }
    if (!this.isHost || !this.state) return; // only the host mutates authoritative state
    const s = this.state;
    if (m.t === 'join') {
      if (s.players.some((p) => p.id === m.player.id)) return this.setState({ ...s, updatedAt: Date.now() }, true);
      const full = s.players.filter((p) => !p.spectator).length >= s.maxPlayers;
      const mc = typeof m.player.mc === 'string' && /^[A-Za-z0-9_-]{3,36}$/.test(m.player.mc) ? m.player.mc : undefined;
      const player = { ...m.player, mc, spectator: full || s.status !== 'waiting', score: 0, credits: 1000 };
      this.setState({ ...s, players: [...s.players, player], chat: sys(s, `${player.name} joined${player.spectator ? ' as a spectator' : ''}`), updatedAt: Date.now() }, true);
    } else if (m.t === 'leave') this.removePlayer(m.id);
    else if (m.t === 'chat') this.setState({ ...s, chat: [...s.chat, m.msg].slice(-80), updatedAt: Date.now() }, true);
    else if (m.t === 'pick') this.setState({ ...s, players: s.players.map((p) => (p.id === m.id ? { ...p, pick: m.pick } : p)), updatedAt: Date.now() }, true);
  }
  private removePlayer(id: string) {
    const s = this.state!;
    const leaving = s.players.find((p) => p.id === id);
    const players = s.players.filter((p) => p.id !== id);
    const humans = players.filter((p) => !p.bot);
    const hostId = s.hostId === id ? humans[0]?.id ?? '' : s.hostId;
    this.setState({ ...s, players, hostId, chat: sys(s, `${leaving?.name ?? 'A player'} left`), updatedAt: Date.now() }, true);
  }
  chat(text: string) {
    const clean = moderate(text);
    if (!clean || !this.state) return;
    const msg: ChatMessage = { id: crypto.randomUUID(), ts: Date.now(), from: this.me.name, text: clean };
    if (this.isHost) this.setState({ ...this.state, chat: [...this.state.chat, msg].slice(-80), updatedAt: Date.now() }, true);
    else this.conn.send({ t: 'chat', msg });
  }
  pick(n: number) {
    if (!this.state) return;
    if (this.isHost) this.setState({ ...this.state, players: this.state.players.map((p) => (p.id === this.me.id ? { ...p, pick: n } : p)), updatedAt: Date.now() }, true);
    else this.conn.send({ t: 'pick', id: this.me.id, pick: n });
  }
  addBot() {
    if (!this.isHost || !this.state) return;
    const s = this.state;
    if (s.players.filter((p) => !p.spectator).length >= s.maxPlayers) return;
    const name = BOT_NAMES.find((n) => !s.players.some((p) => p.name === n)) ?? `Bot · ${s.players.length}`;
    this.setState({ ...s, players: [...s.players, { id: crypto.randomUUID(), name, bot: true, score: 0, credits: 1000 }], chat: sys(s, `${name} (practice bot) joined`), updatedAt: Date.now() }, true);
  }
  kick(id: string) {
    if (this.isHost) this.removePlayer(id);
  }
  start() {
    if (!this.isHost || !this.state) return;
    const s = this.state;
    this.setState({ ...s, status: 'playing', round: 0, winner: undefined, players: s.players.map((p) => ({ ...p, score: 0, credits: 1000, spectator: p.spectator && s.players.filter((x) => !x.spectator).length >= s.maxPlayers })), log: [], updatedAt: Date.now() }, true);
  }
  async nextRound() {
    if (!this.isHost || !this.state || this.state.status !== 'playing') return;
    let s = this.state;
    if (s.game === 'race-night') s = { ...s, players: s.players.map((p) => (p.bot ? { ...p, pick: secureRng.int(RACES.horse.length) } : p)) };
    let draw = localDraw(s);
    if (supabase && onlineSession.get().user) {
      const { data, error } = await supabase.functions.invoke('room-action', { body: { code: s.code, game: s.game, players: s.players.filter((p) => !p.spectator).length } });
      if (!error && data) draw = data as typeof draw;
    }
    this.setState(playRound(s, draw), true);
  }
  leave() {
    this.conn.send({ t: 'leave', id: this.me.id });
    this.conn.close();
    sessionStorage.removeItem('socotra-room');
    this.state = null;
    this.listeners.forEach((l) => l(null));
  }
  lobbyEntry(): LobbyEntry | null {
    const s = this.state;
    if (!s) return null;
    return { code: s.code, name: s.name, game: s.game, players: s.players.filter((p) => !p.spectator).length, maxPlayers: s.maxPlayers, status: s.status, isPrivate: s.isPrivate, seen: Date.now() };
  }
}

function sys(s: RoomState, text: string): ChatMessage[] {
  return [...s.chat, { id: crypto.randomUUID(), ts: Date.now(), from: 'System', text, system: true }].slice(-80);
}

export function newRoomState(name: string, game: RoomGame, isPrivate: boolean, maxPlayers: number, host: RoomPlayer): RoomState {
  return {
    code: makeCode(),
    name: moderate(name).slice(0, 40) || `${host.name}'s room`,
    game,
    isPrivate,
    maxPlayers: Math.min(8, Math.max(2, maxPlayers)),
    hostId: host.id,
    status: 'waiting',
    round: 0,
    players: [{ ...host, score: 0, credits: 1000 }],
    chat: [{ id: crypto.randomUUID(), ts: Date.now(), from: 'System', text: `Room created. Invite code: share it with friends.`, system: true }],
    log: [],
    updatedAt: Date.now(),
  };
}

export { shuffle };
