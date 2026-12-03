// Simple per-user sliding-window limiter (per function instance). Combine with Supabase's
// platform limits for production. Prevents scripted bet spam.
const hits = new Map<string, number[]>();
export function allow(key: string, limit = 60, windowMs = 10_000): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) { hits.set(key, arr); return false; }
  arr.push(now);
  hits.set(key, arr);
  return true;
}
