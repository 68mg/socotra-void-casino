/** Original sound effects synthesised with the Web Audio API (no audio files, no licensing issues). */
import { store } from './store';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', delay = 0, vol = 1) {
  const { sound, volume } = store.get().settings;
  if (!sound || volume <= 0) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12 * volume * vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export type Sfx = 'click' | 'bet' | 'win' | 'bigwin' | 'lose' | 'spin' | 'card' | 'tick' | 'boom' | 'coin' | 'pop';

export function play(s: Sfx) {
  switch (s) {
    case 'click': return tone(660, 0.05, 'square', 0, 0.5);
    case 'bet': return tone(440, 0.06, 'triangle'), tone(660, 0.06, 'triangle', 0.05);
    case 'coin': return tone(988, 0.07, 'square', 0, 0.6), tone(1319, 0.12, 'square', 0.07, 0.6);
    case 'win': return [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', i * 0.08, 0.7));
    case 'bigwin': return [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, 'square', i * 0.09, 0.8));
    case 'lose': return tone(220, 0.18, 'sawtooth', 0, 0.5), tone(165, 0.25, 'sawtooth', 0.12, 0.5);
    case 'spin': return tone(330, 0.04, 'triangle', 0, 0.4);
    case 'card': return tone(1200, 0.03, 'triangle', 0, 0.5);
    case 'tick': return tone(880, 0.02, 'square', 0, 0.3);
    case 'pop': return tone(520, 0.06, 'sine', 0, 0.8);
    case 'boom': return tone(90, 0.4, 'sawtooth', 0, 1), tone(60, 0.5, 'square', 0.05, 0.8);
  }
}
