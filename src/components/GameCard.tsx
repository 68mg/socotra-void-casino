import { Link } from 'react-router-dom';
import { Heart, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import type { GameMeta } from '../types';
import { useStore } from '../hooks/useStore';
import { toggleFavorite } from '../services/actions';

/** URL of a game's generated cover art (see scripts/generate-art.ts). */
export const coverUrl = (id: string) => `${import.meta.env.BASE_URL}images/games/${id}.svg`;

export function GameThumb({ game }: { game: GameMeta }) {
  return (
    <div className="relative overflow-hidden shimmer rounded-xl aspect-[4/3]" style={{ background: `radial-gradient(circle at 50% 40%, ${game.colors[0]}55, #05030B 75%)` }}>
      <img src={coverUrl(game.id)} alt="" width={400} height={300} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]" />
    </div>
  );
}

export function GameCard({ game }: { game: GameMeta }) {
  const fav = useStore((s) => s.favorites.includes(game.id));
  const disabled = useStore((s) => s.admin.disabledGames.includes(game.id));
  return (
    <motion.div whileHover={{ y: -4 }} className="group relative panel p-2 hover:border-void/40 hover:shadow-void transition">
      <Link to={`/game/${game.id}`} className="block" aria-label={`Play ${game.name}`}>
        <GameThumb game={game} />
        <div className="px-1 pt-2 pb-1">
          <div className="font-semibold text-sm truncate">{game.name}</div>
          <div className="text-xs text-muted truncate">{game.tagline}</div>
        </div>
      </Link>
      <div className="absolute top-3 left-3 flex gap-1">
        {game.isNew && <span className="chip bg-emerald text-black">NEW</span>}
        {game.multiplayer && <span className="chip bg-black/60 text-white"><Users className="w-3 h-3" /></span>}
        {disabled && <span className="chip bg-red-600 text-white">OFF</span>}
      </div>
      <button onClick={() => toggleFavorite(game.id)} aria-label={fav ? 'Remove favourite' : 'Add favourite'} className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/50 hover:bg-black/70">
        <Heart className={`w-4 h-4 ${fav ? 'fill-red-500 text-red-500' : 'text-white/70'}`} />
      </button>
    </motion.div>
  );
}
