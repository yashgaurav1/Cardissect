import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drawnHeight, nearestSample, noise, seeded } from './ground';
import type { TrackDefinition } from './trackModel';

/** Each tree is a trunk with a cloud of leaf cards whose normals point outwards, so light wraps round the crown. */
function leafCloud(kind: 'broad' | 'tall'): THREE.BufferGeometry {
  const rand = seeded(kind === 'broad' ? 5 : 8);
  const cards: THREE.BufferGeometry[] = [];
  const count = kind === 'broad' ? 30 : 26;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const a = i * 2.39996;
    const [r, y] = kind === 'broad'
      ? [2.5 * Math.sin(Math.acos(1 - 2 * t)) * (0.7 + 0.3 * rand()), 5.2 + 2.1 * (1 - 2 * t) * -1 + rand() * 0.5]
      : [1.25 * (1 - t) ** 0.7 * (0.6 + 0.4 * rand()), 1.6 + t * 8.6];
    const size = kind === 'broad' ? 2.5 + rand() * 1.2 : 2.5 * (1 - t) + 1;
    const card = new THREE.PlaneGeometry(size, size);
    card.rotateZ(rand() * 6.28);
    card.rotateX((rand() - 0.5) * 1.6);
    card.rotateY(a);
    card.translate(Math.cos(a) * r, y, Math.sin(a) * r);
    const [p, n] = [card.getAttribute('position'), card.getAttribute('normal')];
    const out = new THREE.Vector3();
    const col = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      out.set(p.getX(k), (p.getY(k) - (kind === 'broad' ? 4.4 : 3)) * (kind === 'broad' ? 1 : 0.35), p.getZ(k)).normalize();
      n.setXYZ(k, out.x, out.y * 0.8 + 0.35, out.z);
      const shade = 0.5 + 0.5 * Math.min(1, Math.max(0, (p.getY(k) - 2) / 6)) + 0.1 * rand();
      col.set([shade, shade, shade], k * 3);
    }
    card.setAttribute('color', new THREE.BufferAttribute(col, 3));
    cards.push(card);
  }
  return mergeGeometries(cards);
}

export interface Planting { leaves: THREE.BufferGeometry; trunk: THREE.BufferGeometry; at: THREE.Matrix4[]; tint: THREE.Color[] }

/** Woods in clumps, thicker towards the hills, clear of the road and the pit straight. */
function plant(track: TrackDefinition): Planting[] {
  const rand = seeded(1337);
  const kinds: Planting[] = (['broad', 'tall'] as const).map((k) => {
    const trunk = new THREE.CylinderGeometry(0.12, 0.26, k === 'broad' ? 4.6 : 7, 6, 1, true);
    trunk.translate(0, k === 'broad' ? 2.1 : 3.2, 0);
    return { leaves: leafCloud(k), trunk, at: [], tint: [] };
  });
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 14000 && kinds[0].at.length + kinds[1].at.length < 3200; i++) {
    const [x, z] = [310 + (rand() - 0.5) * 2500, (rand() - 0.5) * 2500];
    const { dist, sample } = nearestSample(track, x, z);
    if (dist < sample.barrierHalf + 9 || dist > 900) continue;
    if (Math.abs(x) < 62 && z > -240 && z < 190) continue; // pits and grandstands
    if (noise(x / 62 + 40, z / 62) < 0.5 - Math.min(0.42, dist / 1100)) continue;
    const kind = kinds[noise(x / 150 + 3, z / 150 + 9) > 0.52 ? 0 : 1];
    const size = 0.9 + rand() * 0.8 + Math.min(0.7, dist / 700);
    dummy.position.set(x, drawnHeight(track, x, z) - 0.25, z);
    dummy.rotation.set(0, rand() * 6.28, 0);
    dummy.scale.set(size, size * (0.9 + rand() * 0.3), size);
    dummy.updateMatrix();
    kind.at.push(dummy.matrix.clone());
    const v = 0.75 + rand() * 0.4;
    kind.tint.push(new THREE.Color().setRGB(0.12 * v, 0.19 * v * (0.94 + rand() * 0.1), 0.045 * v));
  }
  return kinds;
}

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
  const trees = plant(track);
  return {
    trees, posts, tyres, fence, boards,
    dispose: () => trees.forEach((t) => { t.leaves.dispose(); t.trunk.dispose(); }),
  };
}
