import React from 'react';
import type { Silhouette } from '@/vehicles/fleet/silhouette';

/** Five spokes, so a rolling wheel shows that it rolls. */
function spokes(x: number, y: number, r: number) {
  const n = (v: number) => Math.round(v * 10) / 10;
  return [0, 1, 2, 3, 4].map((i) => `M${x} ${y}L${n(x + r * Math.sin((i * Math.PI * 2) / 5))} ${n(y - r * Math.cos((i * Math.PI * 2) / 5))}`).join('');
}

/** Side silhouette from the car's own dimensions. Every car uses the same scale and ground line. */
export function CarSilhouette({ s, label }: { s: Silhouette; label: string }) {
  return (
    <svg viewBox="0 30 620 178" className="w-full h-auto select-none" role="img" aria-label={label}>
      <line x1="0" y1="198.5" x2="620" y2="198.5" className="stroke-ivory-dim" strokeWidth="1" />
      <g className="car-roll">
        {s.wing && <path d={s.wing} className="stroke-ivory-muted fill-none" strokeWidth="4" />}
        <path d={s.body} fill={s.paint} className="stroke-ivory-muted" strokeWidth="1.2" strokeLinejoin="round" />
        {s.glass && <path d={s.glass} className="fill-background stroke-ivory-dim" strokeWidth="1" />}
        {s.door && <path d={s.door} className="fill-none" stroke="rgba(14,13,11,0.5)" strokeWidth="1" />}
        {s.wheels.map((w) => (
          <g key={w.x} className="car-wheel">
            <circle cx={w.x} cy={w.y} r={w.r} className="fill-background stroke-ivory-dim" strokeWidth="1.2" />
            <circle cx={w.x} cy={w.y} r={w.rim} className="fill-surface-elevated stroke-ivory-muted" strokeWidth="1.2" />
            <path d={spokes(w.x, w.y, w.rim)} className="stroke-ivory-muted" strokeWidth="1.6" />
          </g>
        ))}
      </g>
    </svg>
  );
}
