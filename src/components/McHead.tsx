import { memo, useEffect, useState } from 'react';
import { PixelAvatar } from './Pixel';
import { useStore } from '../hooks/useStore';

/**
 * Minecraft skin heads, loaded from the public mc-heads.net skin service.
 * - McHead: the classic flat face (+ hat layer), fetched at its native 8×8 and scaled with
 *   nearest-neighbour so every skin pixel stays sharp at any size.
 * - McHead3D: an isometric 3D head render for larger cards.
 * - McBody: a full-body render of the skin.
 * Everything falls back to the generated pixel avatar if the name/UUID is invalid or the skin can't load.
 */
export const MC_NAME = /^[A-Za-z0-9_]{3,16}$/;
const MC_UUID = /^[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12}$/;
/** A Java username or a UUID (with or without dashes). */
export const isMcId = (id?: string | null): id is string => !!id && (MC_NAME.test(id) || MC_UUID.test(id));

const HEADS = 'https://mc-heads.net';
export const faceUrl = (id: string) => `${HEADS}/avatar/${encodeURIComponent(id)}/8`;
export const head3dUrl = (id: string, px: number) => `${HEADS}/head/${encodeURIComponent(id)}/${px}`;
export const bodyUrl = (id: string, px: number) => `${HEADS}/body/${encodeURIComponent(id)}/${px}`;

/** Skins that failed once this session, so long lists don't keep retrying them. */
const broken = new Set<string>();
function useLoadable(url: string) {
  const [ok, setOk] = useState(!broken.has(url));
  useEffect(() => setOk(!broken.has(url)), [url]);
  const fail = () => {
    broken.add(url);
    setOk(false);
  };
  return [ok, fail] as const;
}

const ring = (frame?: string) => (frame ? `0 0 0 2px ${frame}, 0 0 12px ${frame}88` : '0 0 0 1px rgba(181,123,255,.18)');

export const McHead = memo(function McHead({ id, name, size = 36, frame, lazy, className = '' }: { id?: string | null; name?: string; size?: number; frame?: string; lazy?: boolean; className?: string }) {
  const url = isMcId(id) ? faceUrl(id) : '';
  const [ok, fail] = useLoadable(url);
  if (!url || !ok) return <PixelAvatar seed={name || id || 'steve'} size={size} frame={frame} />;
  return (
    <span className={`inline-block overflow-hidden shrink-0 bg-black/40 ${className}`} style={{ width: size, height: size, borderRadius: Math.max(2, Math.round(size * 0.14)), boxShadow: ring(frame) }}>
      <img
        src={url}
        alt={`${name || id}'s Minecraft skin`}
        width={size}
        height={size}
        loading={lazy ? 'lazy' : undefined}
        decoding="async"
        draggable={false}
        onError={fail}
        className="block w-full h-full pixelated"
      />
    </span>
  );
});

export function McHead3D({ id, name, size = 72 }: { id?: string | null; name?: string; size?: number }) {
  const url = isMcId(id) ? head3dUrl(id, size * 2) : '';
  const [ok, fail] = useLoadable(url);
  if (!url || !ok) return <McHead id={id} name={name} size={size} />;
  return (
    <span className="relative shrink-0 self-start grid place-items-center rounded-xl bg-[radial-gradient(circle_at_50%_40%,rgba(139,92,246,.35),transparent_70%)]" style={{ width: size + 12, height: size + 12 }}>
      <img src={url} alt={`${name || id}'s Minecraft head`} width={size} height={Math.round((size * 136) / 128)} decoding="async" draggable={false} onError={fail} className="object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,.55)]" style={{ width: size, height: 'auto' }} />
    </span>
  );
}

export function McBody({ id, name, height = 180 }: { id?: string | null; name?: string; height?: number }) {
  const width = Math.round((height * 128) / 307);
  const url = isMcId(id) ? bodyUrl(id, width * 2) : '';
  const [ok, fail] = useLoadable(url);
  if (!url || !ok) return null;
  return <img src={url} alt={`${name || id}'s Minecraft skin`} width={width} height={height} decoding="async" draggable={false} onError={fail} className="object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,.6)]" style={{ width, height: 'auto' }} />;
}

/** The current player's picture: their Minecraft skin if they've added a username, otherwise the pixel avatar. */
export function MyAvatar({ size = 36, frame }: { size?: number; frame?: string }) {
  const username = useStore((s) => s.profile.username);
  const mc = useStore((s) => s.profile.mcUuid || s.profile.mcName);
  return <McHead id={mc} name={username} size={size} frame={frame} />;
}
