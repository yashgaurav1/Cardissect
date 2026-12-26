import * as THREE from 'three';
import type { Rec } from './fleetTypes';
import { getFleetModel } from './fleetModel';
import { buildShape } from './fleetGeometry';
import { SILHOUETTE_VIEW, silhouetteOf, type Silhouette } from './silhouette';

/** Convex hull (monotone chain) of 2D points. */
function hull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (pts: [number, number][]) => {
    const h: [number, number][] = [];
    for (const q of pts) {
      while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

export interface SystemLocator {
  outline: Silhouette;
  /** Per system code: outlines of its solid parts, and centre lines of its pipes and cables. */
  systems: Record<string, { solid: string; line: string }>;
}

/** Side-on outlines of every system in one car, on the silhouette canvas. Build time only (uses the 3D geometry). */
export function systemLocator(record: Rec): SystemLocator {
  const model = getFleetModel(record);
  const body = model.parts.find((p) => p.shape.kind === 'body');
  const st = body?.shape.kind === 'body' ? body.shape.stations : [];
  const nose = st[0].z;
  const tail = st[st.length - 1].z;
  const offset = (SILHOUETTE_VIEW.w - (tail - nose) * 100) / 2 - nose * 100;
  const systems: SystemLocator['systems'] = {};
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  for (const p of model.parts) {
    if (p.shape.kind === 'body') continue;
    const g = buildShape(p.shape);
    m.compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
    const pos = g.getAttribute('position');
    const pts: [number, number][] = [];
    const step = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      pts.push([Math.round(v.z * 100 + offset), Math.round(SILHOUETTE_VIEW.ground - v.y * 100)]);
    }
    g.dispose();
    // Long bent tubes read better as their own centre line than as a hull.
    const d = p.shape.kind === 'tube'
      ? `M${p.shape.pts.map((q) => { v.set(...q).applyMatrix4(m); return `${Math.round(v.z * 100 + offset)} ${Math.round(SILHOUETTE_VIEW.ground - v.y * 100)}`; }).join('L')}`
      : `M${hull(pts).map((q) => q.join(' ')).join('L')}Z`;
    const s = (systems[p.system] ??= { solid: '', line: '' });
    s[p.shape.kind === 'tube' ? 'line' : 'solid'] += d;
  }
  return { outline: silhouetteOf(record), systems };
}
