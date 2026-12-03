export const gold = (n: number) => `${Math.trunc(n).toLocaleString('en-US')} G`;
export const num = (n: number) => Math.trunc(n).toLocaleString('en-US');
export const mult = (n: number) => `${n.toFixed(2)}x`;
export const pct = (n: number, d = 1) => `${(n * 100).toFixed(d)}%`;
export const ago = (ts: number) => {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
export const dateTime = (ts: number) => new Date(ts).toLocaleString();
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Strip MiniMessage tags (<gradient:…>, <#hex>, <bold>) and legacy &/§ colour codes from Minecraft text. */
export const plainMcText = (t?: string | null) =>
  (t ?? '').replace(/<[^>]*>/g, '').replace(/[&§][0-9a-fk-orx]/gi, '').replace(/\s+/g, ' ').trim();
