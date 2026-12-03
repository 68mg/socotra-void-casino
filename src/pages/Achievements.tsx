import { useStore } from '../hooks/useStore';
import { ACHIEVEMENTS, RANKS, rankFor } from '../services/progression';
import { Pixel } from '../components/Pixel';
import { num } from '../utils/format';

export default function Achievements() {
  const unlocked = useStore((s) => s.achievements);
  const xp = useStore((s) => s.xp);
  const points = useStore((s) => s.points);
  const r = rankFor(xp);
  const count = Object.keys(unlocked).length;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Achievements & Ranks</h1>
      <div className="panel p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Pixel name={r.rank.sprite} size={48} />
          <div className="flex-1 min-w-[200px]">
            <div className="text-lg font-bold" style={{ color: r.rank.color }}>{r.rank.name}</div>
            <div className="h-2 rounded bg-black/50 mt-2"><div className="h-2 rounded bg-void" style={{ width: `${r.progress * 100}%` }} /></div>
            <div className="text-xs text-muted mt-1">{num(xp)} XP {r.next ? `· ${num(r.next.xp - xp)} XP to ${r.next.name}` : '· max rank'}</div>
          </div>
          <div className="text-right"><div className="label">Achievement points</div><div className="text-2xl font-bold text-void">{num(points)}</div></div>
        </div>
        <p className="text-xs text-muted mt-3">XP is earned by participating (10 XP per round regardless of stake, bonus XP for trying new games and unlocking achievements). Ranks are cosmetic and never change game odds.</p>
        <div className="mt-4 grid grid-cols-5 sm:grid-cols-10 gap-2">
          {RANKS.map((k, i) => (
            <div key={k.name} className={`text-center p-1.5 rounded-lg ${i <= r.index ? 'bg-white/5' : 'opacity-40'}`} title={`${k.name}: ${num(k.xp)} XP`}>
              <div className="flex justify-center"><Pixel name={k.sprite} size={24} /></div><div className="text-[10px] mt-1 truncate" style={{ color: k.color }}>{k.name}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="text-sm text-muted">{count} / {ACHIEVEMENTS.length} unlocked</div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {ACHIEVEMENTS.map((a) => {
          const at = unlocked[a.id];
          return (
            <div key={a.id} className={`panel p-4 flex gap-3 items-center ${at ? 'border-void/40' : 'opacity-60'}`}>
              <div className={at ? '' : 'grayscale'}><Pixel name={a.sprite} size={36} /></div>
              <div className="flex-1 min-w-0"><div className="font-semibold">{a.name}</div><div className="text-xs text-muted">{a.desc}</div>{at && <div className="text-[11px] text-emerald mt-0.5">Unlocked {new Date(at).toLocaleDateString()}</div>}</div>
              <div className="text-void font-bold text-sm">+{a.points}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
