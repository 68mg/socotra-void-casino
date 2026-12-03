import { memo } from 'react';
import { spriteRects, spriteDims, avatarGrid } from '../utils/sprites';

/** Renders an original pixel sprite (8×8 or 16×16) as a crisp SVG. */
export const Pixel = memo(function Pixel({ name, size = 32, className = '', title }: { name: string; size?: number; className?: string; title?: string }) {
  const rects = spriteRects(name);
  const { w, h } = spriteDims(name);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={size} height={(size * h) / w} className={className} shapeRendering="crispEdges" role="img" aria-label={title ?? name}>
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={1.02} height={1.02} fill={r.c} />
      ))}
    </svg>
  );
});

export const PixelAvatar = memo(function PixelAvatar({ seed, size = 36, frame }: { seed: string; size?: number; frame?: string }) {
  const g = avatarGrid(seed || 'steve');
  return (
    <span className="inline-block rounded-lg overflow-hidden shrink-0" style={{ width: size, height: size, boxShadow: frame ? `0 0 0 2px ${frame}, 0 0 12px ${frame}88` : '0 0 0 1px rgba(181,123,255,.18)' }}>
      <svg viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" aria-label={`${seed} avatar`}>
        {g.map((row, y) => row.map((c, x) => <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} />))}
      </svg>
    </span>
  );
});

/** Brand mark: the Socotra void eye. */
export function Logo({ size = 32, className = '' }: { size?: number; className?: string }) {
  return <Pixel name="logo" size={size} className={className} title="Socotra Void Casino" />;
}

export function GoldAmount({ value, size = 16, className = '' }: { value: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${className}`}>
      <Pixel name="voidcoin" size={size} title="Gold" />
      {Math.trunc(value).toLocaleString('en-US')} <span className="text-gold/80">G</span>
    </span>
  );
}
