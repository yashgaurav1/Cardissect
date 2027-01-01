import * as THREE from 'three';
import type { SpokeStyle } from './carStyle';

/** The face of a wheel, drawn flat: a disc with openings that leave spokes of an even width. */
export function wheelFace(r: number, count: number, style: SpokeStyle, side: 1 | -1): THREE.Shape {
  const face = new THREE.Shape();
  face.absarc(0, 0, r * 0.94, 0, Math.PI * 2, false);
  const inner = r * 0.27;
  const outer = r * 0.86;
  const middle = r * 0.52;
  const turn = (Math.PI * 2) / count;
  const thick = r * Math.min(0.075, 0.26 / count + 0.014) * (style === 'straight' || style === 'swept' ? 1 : 0.72);
  const sweep = style === 'swept' ? 0.34 * side : 0;
  const spread = style === 'split' ? Math.min(0.24, turn * 0.25) : style === 'twin' ? Math.min(0.15, turn * 0.2) : 0;
  const at = (radius: number, angle: number) => [radius * Math.cos(angle), radius * Math.sin(angle)] as const;

  const opening = (from: (radius: number) => number, to: (radius: number) => number, low: number) => {
    const path = new THREE.Path();
    path.absarc(0, 0, outer, from(outer), to(outer), false);
    path.lineTo(...at(Math.max(middle, low), to(Math.max(middle, low))));
    if (to(low) - from(low) > 0.02) path.absarc(0, 0, low, to(low), from(low), true);
    else path.lineTo(...at(low, (to(low) + from(low)) / 2));
    path.lineTo(...at(Math.max(middle, low), from(Math.max(middle, low))));
    path.closePath();
    face.holes.push(path);
  };
  const lean = (radius: number) => (sweep * (radius - inner)) / (outer - inner);
  /** Angle from the middle of a spoke, or pair of spokes, to the line of one of them. */
  const arm = (radius: number) => (style === 'split' ? spread * Math.max(0, (radius - middle) / (outer - middle)) : spread * (inner / radius) * 0.9 + spread * 0.45);
  const edge = (radius: number) => (spread ? arm(radius) : 0) + thick / radius;

  for (let k = 0; k < count; k++) {
    const centre = k * turn;
    opening((q) => centre + lean(q) + edge(q), (q) => centre + turn + lean(q) - edge(q), inner);
    if (!spread) continue;
    const inside = (q: number) => Math.max(0, arm(q) - thick / q);
    let low = inner * 1.25;
    while (low < outer && inside(low) < 0.012) low += r * 0.01;
    if (low < outer - r * 0.12) opening((q) => centre - inside(q), (q) => centre + inside(q), low);
  }
  return face;
}
