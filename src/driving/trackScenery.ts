import * as THREE from 'three';
import type { TrackDefinition } from './trackModel';

/** A place beside the track: `lat` metres right of the centre, facing along the road. */
function beside(track: TrackDefinition, i: number, lat: number, y: number, size: [number, number, number] = [1, 1, 1]): THREE.Matrix4 {
  const sp = track.samples[((i % track.samples.length) + track.samples.length) % track.samples.length];
  const d = new THREE.Object3D();
  d.position.set(sp.x + sp.nx * lat, sp.y + y, sp.z + sp.nz * lat);
  d.rotation.set(0, Math.atan2(sp.tx, sp.tz), 0);
  d.scale.set(...size);
  d.updateMatrix();
  return d.matrix.clone();
}

export function buildScenery(track: TrackDefinition) {
  const n = track.samples.length;
  const step = track.lengthM / n;
  const posts: THREE.Matrix4[] = [];
  const tyres: THREE.Matrix4[] = [];
  const fence: THREE.Matrix4[] = [];
  const boards: { at: THREE.Matrix4; label: string }[] = [];
  track.samples.forEach((sp, i) => {
    for (const side of [-1, 1]) posts.push(beside(track, i, side * (sp.barrierHalf + 0.06), 0.6));
    // Tyre walls where a car running wide would arrive
    if (Math.abs(sp.curvature) > 0.009) {
      const out = -Math.sign(sp.curvature) * (sp.barrierHalf - 0.42);
      for (const y of [0.17, 0.47, 0.77]) for (const f of [-0.33, 0, 0.33]) {
        const m = beside(track, i, out, y);
        m.elements[12] += sp.tx * step * f;
        m.elements[14] += sp.tz * step * f;
        tyres.push(m);
      }
    }
    if (i * step < 220 || i * step > track.lengthM - 260) for (const side of [-1, 1]) fence.push(beside(track, i, side * (sp.barrierHalf + 0.1), 2.5));
  });
  // Distance boards before each real braking point
  for (let i = 0; i < n; i++) {
    const bend = (k: number) => Math.abs(track.samples[(i + k + n) % n].lineCurvature);
    if (!(bend(0) > 0.0085 && bend(-1) <= 0.0085)) continue;
    const back = (m: number) => i - Math.round(m / step);
    if (Math.abs(track.samples[(back(70) + n) % n].curvature) > 0.004) continue;
    const side = Math.sign(track.samples[i].curvature) || 1;
    for (const m of [150, 100, 50]) {
      const sp = track.samples[(back(m) + n) % n];
      if (m === 150 && Math.abs(sp.curvature) > 0.004) continue;
      boards.push({ at: beside(track, back(m), -side * (sp.barrierHalf - 1.1), 1.05), label: String(m) });
    }
  }
  return { posts, tyres, fence, boards };
}
