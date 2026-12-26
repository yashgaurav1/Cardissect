import * as THREE from 'three';
import type { FleetPart, Vec3 } from './fleetTypes';

const GAP = 0.009;

/** Dark shut lines around every closure (doors, bonnet, roof, decklid) and headlamp, merged into one geometry. */
export function buildSeams(parts: FleetPart[]): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const v = (p: Vec3) => new THREE.Vector3(...p);
  for (const part of parts) {
    if ((part.assembly !== 'Closures' && part.assembly !== 'Lamps') || part.shape.kind !== 'panel') continue;
    const g = part.shape.pts;
    const R = g.length - 1;
    const C = g[0].length - 1;
    const loop: [THREE.Vector3, THREE.Vector3][] = []; // edge point and the grid point just inside it
    for (let k = 0; k <= C; k++) loop.push([v(g[0][k]), v(g[1][k])]);
    for (let r = 0; r <= R; r++) loop.push([v(g[r][C]), v(g[r][C - 1])]);
    for (let k = C; k >= 0; k--) loop.push([v(g[R][k]), v(g[R - 1][k])]);
    for (let r = R; r >= 0; r--) loop.push([v(g[r][0]), v(g[r][1])]);
    for (let i = 0; i < loop.length - 1; i++) {
      const [a, ai] = loop[i];
      const [b, bi] = loop[i + 1];
      if (a.distanceToSquared(b) < 1e-8) continue;
      const a2 = a.clone().add(ai.clone().sub(a).setLength(GAP));
      const b2 = b.clone().add(bi.clone().sub(b).setLength(GAP));
      const n = b.clone().sub(a).cross(a2.clone().sub(a)).normalize();
      const outward = new THREE.Vector3(a.x, a.y - 0.45, 0);
      const flip = n.dot(outward) < 0;
      if (flip) n.negate();
      n.multiplyScalar(0.002);
      const [p, q, r2, s] = [a, b, b2, a2].map((x) => x.clone().add(n));
      for (const t of flip ? [p, r2, q, p, s, r2] : [p, q, r2, p, r2, s]) pos.push(t.x, t.y, t.z);
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}
