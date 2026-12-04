/** Online session state (only used when a Supabase backend is configured). */
import { useSyncExternalStore } from 'react';
import { supabase, fetchOnlineWallet } from './supabase';
import type { StaffRole } from '../types';

export interface OnlineSession {
  user: { id: string; email?: string } | null;
  balance: number | null;
  /** Staff role from the server's staff_roles table (null for players). Never taken from the browser. */
  role: StaffRole | null;
}

const ROLE_ORDER: StaffRole[] = ['Owner', 'Administrator', 'Developer', 'Moderator', 'Support Staff'];
async function fetchRole(userId: string): Promise<StaffRole | null> {
  const { data } = await supabase!.from('staff_roles').select('role').eq('user_id', userId);
  const roles = (data ?? []).map((r) => r.role as StaffRole);
  return ROLE_ORDER.find((r) => roles.includes(r)) ?? null;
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

export const onlineSession = observable<OnlineSession>({ user: null, balance: null, role: null });
export const useOnlineSession = () => useSyncExternalStore(onlineSession.subscribe, onlineSession.get, onlineSession.get);

export async function initSession() {
  if (!supabase) return;
  const refresh = async () => {
    const { data } = await supabase!.auth.getUser();
    const user = data.user ? { id: data.user.id, email: data.user.email ?? undefined } : null;
    const [balance, role] = user ? await Promise.all([fetchOnlineWallet(), fetchRole(user.id)]) : [null, null];
    onlineSession.set({ user, balance, role });
  };
  await refresh();
  supabase.auth.onAuthStateChange(() => void refresh());
}
