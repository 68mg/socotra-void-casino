/** Small state actions used across pages (notifications, favourites, social, admin config). */
import { store, uid, AppState } from './store';
import type { AuditEntry, Notification } from '../types';
import { unlockAchievements } from './wallet';

const update = (fn: (s: AppState) => AppState) => store.set((s) => unlockAchievements(fn(s)).state);

export function notify(title: string, body: string, kind: Notification['kind'] = 'info') {
  update((s) => ({ ...s, notifications: [{ id: uid(), ts: Date.now(), title, body, read: false, kind }, ...s.notifications].slice(0, 100) }));
}
export const markAllRead = () => update((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
export const clearNotifications = () => update((s) => ({ ...s, notifications: [] }));

export const toggleFavorite = (id: string) =>
  update((s) => ({ ...s, favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [id, ...s.favorites] }));

export const setFlag = (flag: string) => update((s) => (s.flags.includes(flag) ? s : { ...s, flags: [...s.flags, flag] }));

export function audit(action: string, target?: string, reason?: string) {
  store.set((s) => ({
    ...s,
    admin: {
      ...s.admin,
      audit: [{ id: uid(), ts: Date.now(), actor: s.profile.username, role: s.admin.role, action, target, reason } as AuditEntry, ...s.admin.audit].slice(0, 500),
    },
  }));
}

export const patch = (fn: (s: AppState) => AppState) => update(fn);

const BANNED = ['fuck', 'shit', 'bitch', 'cunt', 'nigger', 'faggot', 'retard', 'whore', 'slut', 'kys'];
/** Basic chat moderation: masks banned words, strips control chars, caps length. */
export function moderate(text: string): string {
  let t = text.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 240);
  for (const w of BANNED) t = t.replace(new RegExp(w, 'gi'), (m) => '*'.repeat(m.length));
  return t.trim();
}

export function sanitizeName(name: string): string {
  return name.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
}
