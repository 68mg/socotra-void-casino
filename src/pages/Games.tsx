import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { GAMES, CATEGORIES } from '../games/catalog';
import { GameCard } from '../components/GameCard';

export default function Games() {
  const { cat = 'all' } = useParams();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'num' | 'name'>('num');
  const label = CATEGORIES.find((c) => c.id === cat)?.label ?? 'All Games';
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = GAMES.filter((g) => (cat === 'all' ? true : cat === 'original' ? g.original : cat === 'multiplayer' ? g.multiplayer : g.category === cat)).filter(
      (g) => !t || g.name.toLowerCase().includes(t) || g.tagline.toLowerCase().includes(t),
    );
    return sort === 'name' ? [...l].sort((a, b) => a.name.localeCompare(b.name)) : l;
  }, [cat, q, sort]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold">{label}</h1><p className="text-sm text-muted">{list.length} game{list.length === 1 ? '' : 's'}</p></div>
        <div className="ml-auto flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" /><input className="input pl-9" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search games" /></div>
          <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as 'num' | 'name')} aria-label="Sort"><option value="num">Default order</option><option value="name">A–Z</option></select>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">{list.map((g) => <GameCard key={g.id} game={g} />)}</div>
      {!list.length && <p className="text-muted">No games found.</p>}
    </div>
  );
}
