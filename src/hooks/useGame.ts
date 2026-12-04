/**
 * Bridge between a game screen and the wallet.
 *  - instant(stake, params): resolves a one-shot round (server-side when online), and returns a
 *    `finalize()` the game calls when its animation ends. If the player navigates away first,
 *    pending results are finalized automatically — the outcome is never lost or changed.
 *  - start(stake) / finish(payout): multi-step rounds (blackjack, mines…). Abandoned rounds call the
 *    game's registered `onAbandon` (e.g. auto cash-out) or are forfeited.
 *  - practice mode: play with no Gold at stake.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { placeBet, settleRound, forfeitOpenRounds, canBet } from '../services/wallet';
import { resolveInstant, Resolved, GameInputError } from '../games/logic/instant';
import { secureRng } from '../games/logic/rng';
import { isOnline, playOnline } from '../services/supabase';
import { onlineSession } from '../services/session';
import { play } from '../services/sound';
import { store } from '../services/store';
import { toast } from '../components/Toast';
import { GAME_BY_ID, playsInSteps } from '../games/catalog';

export interface InstantOutcome extends Resolved {
  stake: number;
  practice: boolean;
  finalize: () => void;
}

/** Gold the player can actually stake in this game (server wallet for online instant games). */
export function playableBalance(gameId: string): number {
  const online = isOnline() && onlineSession.get().user !== null;
  if (online && !playsInSteps(GAME_BY_ID[gameId])) return onlineSession.get().balance ?? 0;
  return store.get().balance;
}

export function useGame(gameId: string) {
  const meta = GAME_BY_ID[gameId];
  // Players without enough Gold start in Practice mode so every game is playable for free.
  const [practice, setPractice] = useState(() => playableBalance(gameId) < meta.minBet);
  const [busy, setBusy] = useState(false);
  const pending = useRef(new Map<string, () => void>());
  const openRound = useRef<string | null>(null);
  const abandonRef = useRef<(() => number | null) | null>(null);
  const online = isOnline() && onlineSession.get().user !== null;

  // Finalize pending results and resolve open rounds when leaving the game.
  useEffect(() => {
    const p = pending.current;
    return () => {
      p.forEach((fin) => fin());
      p.clear();
      if (openRound.current) {
        const payout = abandonRef.current?.() ?? null;
        if (payout !== null && payout > 0) settleRound(openRound.current, payout, 'Auto cash-out on exit');
        else settleRound(openRound.current, 0, 'Round abandoned (forfeited)', undefined, undefined, { forfeit: true });
        openRound.current = null;
      }
    };
  }, []);

  // Forfeit anything left over from a previous page load for this game.
  useEffect(() => {
    forfeitOpenRounds(gameId);
  }, [gameId]);

  const instant = useCallback(
    async (stake: number, params: Record<string, unknown> = {}): Promise<InstantOutcome | null> => {
      if (busy) return null;
      setBusy(true);
      try {
        if (practice) {
          const res = resolveInstant(gameId, secureRng, Math.max(1, stake), params);
          play('bet');
          return { ...res, stake, practice: true, finalize: () => undefined };
        }
        if (online && meta.mode === 'instant') {
          const r = await playOnline(gameId, stake, params);
          play('bet');
          return {
            payout: r.payout,
            detail: r.detail,
            summary: r.summary,
            stake,
            practice: false,
            finalize: () => onlineSession.set({ ...onlineSession.get(), balance: r.balance }),
          };
        }
        const bet = placeBet(gameId, stake);
        if (!bet.ok) {
          toast(bet.error, 'error');
          play('lose');
          return null;
        }
        let res: Resolved;
        try {
          res = resolveInstant(gameId, secureRng, stake, params);
        } catch (e) {
          // Invalid input after the stake was taken: refund by settling at stake.
          settleRound(bet.value, stake, 'Refunded: invalid input');
          throw e;
        }
        play('bet');
        let done = false;
        const finalize = () => {
          if (done) return;
          done = true;
          pending.current.delete(bet.value);
          const s = settleRound(bet.value, res.payout, res.summary, res.detail);
          if (s.ok) s.value.newAchievements.forEach(() => play('coin'));
        };
        pending.current.set(bet.value, finalize);
        return { ...res, stake, practice: false, finalize };
      } catch (e) {
        toast(e instanceof GameInputError ? `Invalid bet: ${e.message}` : (e as Error).message, 'error');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [busy, practice, online, gameId, meta],
  );

  const start = useCallback(
    (stake: number): string | null => {
      if (practice) {
        openRound.current = null;
        play('bet');
        return 'practice';
      }
      const bet = placeBet(gameId, stake);
      if (!bet.ok) {
        toast(bet.error, 'error');
        play('lose');
        return null;
      }
      play('bet');
      openRound.current = bet.value;
      return bet.value;
    },
    [practice, gameId],
  );

  /** Adds more stake to the open round (blackjack double, hold'em call, 3-card play). */
  const raise = useCallback(
    (extra: number): boolean => {
      if (practice) return true;
      const id = openRound.current;
      if (!id) return false;
      const s = store.get();
      const problem = canBet(s, gameId, extra);
      if (problem && !problem.startsWith('Maximum bet')) {
        toast(problem, 'error');
        return false;
      }
      const r = s.openRounds[id];
      store.set((prev) => ({
        ...prev,
        balance: prev.balance - extra,
        openRounds: { ...prev.openRounds, [id]: { ...r, bet: r.bet + extra } },
        daily: { ...prev.daily, wagered: prev.daily.wagered + extra },
        transactions: [
          { id: crypto.randomUUID(), ts: Date.now(), type: 'bet' as const, amount: -extra, balanceAfter: prev.balance - extra, gameId, roundId: id, note: 'Additional stake' },
          ...prev.transactions,
        ].slice(0, 1000),
      }));
      return true;
    },
    [practice, gameId],
  );

  const finish = useCallback(
    (payout: number, summary: string, detail?: Record<string, unknown>) => {
      if (practice || !openRound.current) return;
      const id = openRound.current;
      openRound.current = null;
      settleRound(id, payout, summary, detail);
    },
    [practice],
  );

  const onAbandon = useCallback((fn: (() => number | null) | null) => {
    abandonRef.current = fn;
  }, []);

  return { meta, practice, setPractice, busy, instant, start, raise, finish, onAbandon, online };
}
