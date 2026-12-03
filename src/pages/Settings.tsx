import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { patch } from '../services/actions';
import { store, defaultState, STORAGE_KEY } from '../services/store';
import { toast } from '../components/Toast';
import { play } from '../services/sound';

const numOrNull = (v: string) => (v.trim() === '' ? null : Math.max(1, Math.floor(Number(v.replace(/\D/g, '')) || 0)) || null);

export default function Settings() {
  const settings = useStore((s) => s.settings);
  const limits = useStore((s) => s.limits);
  const [draft, setDraft] = useState({ daily: limits.dailyLossLimit?.toString() ?? '', session: limits.sessionMinutes?.toString() ?? '', maxBet: limits.maxBet?.toString() ?? '', reality: limits.realityCheckMinutes?.toString() ?? '' });
  const set = (k: keyof typeof settings, v: unknown) => patch((s) => ({ ...s, settings: { ...s.settings, [k]: v } }));
  function saveLimits() {
    const next = { dailyLossLimit: numOrNull(draft.daily), sessionMinutes: numOrNull(draft.session), maxBet: numOrNull(draft.maxBet), realityCheckMinutes: numOrNull(draft.reality) };
    // Loosening a limit takes effect after 24 hours; tightening is immediate.
    const loosened = (a: number | null, b: number | null) => a !== null && (b === null || b > a);
    if (loosened(limits.dailyLossLimit, next.dailyLossLimit) || loosened(limits.sessionMinutes, next.sessionMinutes) || loosened(limits.maxBet, next.maxBet)) {
      if (!confirm('Raising or removing a limit is a big decision. Are you sure? Consider taking a break first.')) return;
    }
    patch((s) => ({ ...s, limits: { ...s.limits, ...next } }));
    toast('Limits saved', 'success');
  }
  function coolOff(hours: number) {
    if (!confirm(`Pause all games for ${hours >= 24 ? `${hours / 24} day(s)` : `${hours} hours`}? This cannot be undone early.`)) return;
    patch((s) => ({ ...s, limits: { ...s.limits, coolOffUntil: Date.now() + hours * 3600_000 } }));
    toast('Cool-off started. Take care!', 'success');
  }
  function exportData() {
    const blob = new Blob([JSON.stringify(store.get(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'socotra-void-casino-data.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }
  function wipe() {
    if (!confirm('Delete all local Socotra Void Casino data on this device (balance, history, achievements, settings)? This cannot be undone.')) return;
    localStorage.removeItem(STORAGE_KEY);
    store.set(() => defaultState());
    toast('Local data deleted.', 'success');
  }
  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-extrabold">Settings</h1>
      <section className="panel p-5 space-y-4">
        <h2 className="font-bold">Sound</h2>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.sound} onChange={(e) => set('sound', e.target.checked)} /> Sound effects</label>
        <label className="block"><span className="label">Volume {Math.round(settings.volume * 100)}%</span><input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => set('volume', +e.target.value)} onMouseUp={() => play('coin')} className="w-full accent-yellow-400" /></label>
      </section>
      <section className="panel p-5 space-y-4">
        <h2 className="font-bold">Accessibility & visuals</h2>
        <label className="block"><span className="label">Reduced motion</span>
          <select className="input mt-1" value={settings.reducedMotion} onChange={(e) => set('reducedMotion', e.target.value)}><option value="system">Follow my device setting</option><option value="on">Always reduce motion</option><option value="off">Full animations</option></select></label>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.particles} onChange={(e) => set('particles', e.target.checked)} /> Gold particle effects</label>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.sidebarCollapsed} onChange={(e) => set('sidebarCollapsed', e.target.checked)} /> Compact sidebar</label>
      </section>
      <section id="limits" className="panel p-5 space-y-4">
        <h2 className="font-bold">Responsible play limits</h2>
        <p className="text-sm text-muted">Even with free Gold, it’s healthy to set limits. Leave a box empty for no limit.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <label><span className="label">Daily loss limit (G)</span><input className="input mt-1" inputMode="numeric" value={draft.daily} onChange={(e) => setDraft({ ...draft, daily: e.target.value })} /></label>
          <label><span className="label">Session time limit (minutes)</span><input className="input mt-1" inputMode="numeric" value={draft.session} onChange={(e) => setDraft({ ...draft, session: e.target.value })} /></label>
          <label><span className="label">Maximum single bet (G)</span><input className="input mt-1" inputMode="numeric" value={draft.maxBet} onChange={(e) => setDraft({ ...draft, maxBet: e.target.value })} /></label>
          <label><span className="label">Reality-check reminder (minutes)</span><input className="input mt-1" inputMode="numeric" value={draft.reality} onChange={(e) => setDraft({ ...draft, reality: e.target.value })} /></label>
        </div>
        <button className="btn-void" onClick={saveLimits}>Save limits</button>
        <div className="border-t border-white/5 pt-4">
          <div className="label mb-2">Take a break (cool-off)</div>
          {limits.coolOffUntil && limits.coolOffUntil > Date.now() ? <p className="text-sm text-void">Cool-off active until {new Date(limits.coolOffUntil).toLocaleString()}.</p>
            : <div className="flex flex-wrap gap-2">{[24, 72, 168, 720].map((h) => <button key={h} className="btn-ghost btn-sm" onClick={() => coolOff(h)}>{h >= 168 ? `${h / 24} days` : `${h / 24} day${h > 24 ? 's' : ''}`}</button>)}</div>}
        </div>
      </section>
      <section className="panel p-5 space-y-3">
        <h2 className="font-bold">Your data</h2>
        <p className="text-sm text-muted">Everything is stored only in this browser. Nothing is sent to a server.</p>
        <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={exportData}><Download className="w-4 h-4" /> Export my data</button><button className="btn-danger" onClick={wipe}><Trash2 className="w-4 h-4" /> Delete local data</button></div>
      </section>
    </div>
  );
}
