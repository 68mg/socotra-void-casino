import { motion } from 'framer-motion';
import type { Card } from '../games/logic/cards';
import { SUITS, rankLabel, isRed } from '../games/logic/cards';
import { useStore } from '../hooks/useStore';
import { COSMETICS } from '../services/progression';

export function PlayingCard({ card, hidden, held, onClick, delay = 0, small }: { card?: Card; hidden?: boolean; held?: boolean; onClick?: () => void; delay?: number; small?: boolean }) {
  const back = useStore((s) => s.equipped.cardBack);
  const backStyle = COSMETICS.find((c) => c.id === back)?.value ?? 'repeating-linear-gradient(45deg,#7a1010 0 6px,#5a0a0a 6px 12px)';
  const w = small ? 'w-11 h-16 text-sm' : 'w-16 h-24 sm:w-20 sm:h-28 text-lg';
  return (
    <motion.button type="button" onClick={onClick} disabled={!onClick}
      initial={{ y: -30, opacity: 0, rotateY: 90 }} animate={{ y: held ? -10 : 0, opacity: 1, rotateY: 0 }} transition={{ delay, duration: 0.3 }}
      className={`${w} relative rounded-lg shrink-0 font-bold shadow-lg ${onClick ? 'cursor-pointer' : 'cursor-default'} ${held ? 'ring-2 ring-void' : ''}`}
      aria-label={hidden || !card ? 'Face-down card' : `${rankLabel(card.rank)} of ${['spades', 'hearts', 'diamonds', 'clubs'][card.suit]}`}>
      {hidden || !card ? (
        <div className="absolute inset-0 rounded-lg border-2 border-white/80" style={{ background: backStyle }} />
      ) : (
        <div className={`absolute inset-0 rounded-lg bg-[#fbf7ea] border border-black/20 flex flex-col justify-between p-1.5 ${isRed(card) ? 'text-red-600' : 'text-zinc-900'}`}>
          <div className="leading-none text-left">{rankLabel(card.rank)}<div className="text-xs">{SUITS[card.suit]}</div></div>
          <div className={`text-center ${small ? 'text-lg' : 'text-3xl'} leading-none`}>{SUITS[card.suit]}</div>
          <div className="leading-none text-right rotate-180">{rankLabel(card.rank)}</div>
        </div>
      )}
      {held && <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-pixel text-void">HELD</span>}
    </motion.button>
  );
}
