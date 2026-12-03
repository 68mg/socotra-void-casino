/** Online session state (only used when a Supabase backend is configured). */
import { useSyncExternalStore } from 'react';
import { supabase, fetchOnlineWallet } from './supabase';

export interface OnlineSession {
  user: { id: string; email?: string } | null;
  balance: number | null;
}

function observable<T>(initial: T) {
  let v = initial;
  const ls = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => {
      v = n;
      ls.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      ls.add(l);
      return () => ls.delete(l);
    },
  };
}

export const onlineSession = observable<OnlineSession>({ user: null, balance: null });
export const useOnlineSession = () => useSyncExternalStore(onlineSession.subscribe, onlineSession.get, onlineSession.get);

export async function initSession() {
  if (!supabase) return;
  const refresh = async () => {
    const { data } = await supabase!.auth.getUser();
    const user = data.user ? { id: data.user.id, email: data.user.email ?? undefined } : null;
    onlineSession.set({ user, balance: user ? await fetchOnlineWallet() : null });
  };
  await refresh();
  supabase.auth.onAuthStateChange(() => void refresh());
}
