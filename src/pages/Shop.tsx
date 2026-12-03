import { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { COSMETICS, CosmeticSlot, Cosmetic, currentSeason } from '../services/progression';
import { patch } from '../services/actions';
import { toast } from '../components/Toast';
import { num } from '../utils/format';

const SLOTS: { id: CosmeticSlot; label: string }[] = [
  { id: 'frame', label: 'Avatar frames' }, { id: 'nameColor', label: 'Name colours' }, { id: 'banner', label: 'Profile banners' }, { id: 'emote', label: 'Chat emotes' },
  { id: 'title', label: 'Titles' }, { id: 'background', label: 'Game backgrounds' }, { id: 'cardBack', label: 'Card designs' }, { id: 'dice', label: 'Dice skins' },
];

export function CosmeticPreview({ c }: { c: Cosmetic }) {
  if (c.slot === 'frame') return <div className="w-12 h-12 rounded-lg bg-zinc-700" style={{ boxShadow: `0 0 0 3px ${c.value}, 0 0 14px ${c.value}` }} />;
  if (c.slot === 'nameColor') return <span className="font-bold text-lg" style={{ color: c.value }}>Steve</span>;
  if (c.slot === 'banner' || c.slot === 'cardBack') return <div className={`${c.slot === 'cardBack' ? 'w-9 h-12' : 'w-full h-12'} rounded-lg`} style={{ background: c.value }} />;
  if (c.slot === 'background' || c.slot === 'dice') return <div className="w-12 h-12 rounded-lg border border-white/20" style={{ background: c.value }} />;
  return <span className="chip bg-white/10 text-sm">{c.value}</span>;
}

export default function Shop() {
  const points = useStore((s) => s.points);
  const owned = useStore((s) => s.owned);
  const equipped = useStore((s) => s.equipped);
  const disabled = useStore((s) => s.admin.shopDisabled);
  const [slot, setSlot] = useState<CosmeticSlot | 'all'>('all');
  const season = currentSeason();
  const list = COSMETICS.filter((c) => !disabled.includes(c.id) && (slot === 'all' || c.slot === slot));
  const buy = (c: Cosmetic) => {
    if (owned.includes(c.id)) return;
    if (c.season && c.season !== season?.name) return toast(`Available during ${c.season}.`, 'info');
    if (points < c.cost) return toast('Not enough achievement points yet — keep playing and unlocking achievements!', 'error');
    patch((s) => ({ ...s, points: s.points - c.cost, owned: [...s.owned, c.id] }));
    toast(`Unlocked ${c.name}!`, 'success');
  };
  const equip = (c: Cosmetic) => patch((s) => ({ ...s, equipped: { ...s.equipped, [c.slot]: s.equipped[c.slot] === c.id ? undefined : c.id } }));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold">Cosmetic Shop</h1><p className="text-sm text-muted">Spend achievement points (earned by playing — never bought). Cosmetics are visual only and never affect odds.</p></div>
        <div className="ml-auto panel-2 px-4 py-2"><span className="label">Points </span><span className="text-void font-bold text-lg">{num(points)}</span></div>
      </div>
      <div className="flex flex-wrap gap-1"><button className={`tab ${slot === 'all' ? 'tab-active' : ''}`} onClick={() => setSlot('all')}>All</button>{SLOTS.map((s) => <button key={s.id} className={`tab ${slot === s.id ? 'tab-active' : ''}`} onClick={() => setSlot(s.id)}>{s.label}</button>)}</div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {list.map((c) => {
          const has = owned.includes(c.id);
          const on = equipped[c.slot] === c.id;
          return (
            <div key={c.id} className={`panel p-4 flex flex-col gap-3 ${on ? 'border-void/60' : ''}`}>
              <div className="h-14 flex items-center justify-center"><CosmeticPreview c={c} /></div>
              <div><div className="font-semibold">{c.name}</div><div className="text-xs text-muted">{SLOTS.find((s) => s.id === c.slot)?.label}{c.season ? ` · Seasonal: ${c.season}` : ''}</div></div>
              {has ? <button className={on ? 'btn-void btn-sm' : 'btn-ghost btn-sm'} onClick={() => equip(c)}>{on ? 'Equipped' : 'Equip'}</button>
                : <button className="btn-ghost btn-sm" onClick={() => buy(c)}>Unlock · {num(c.cost)} pts</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
