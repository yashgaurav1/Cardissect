import type { TrackDefinition, TrackSample } from './trackModel';

/** Repeatable noise, so the same hills and trees grow on every visit. */
export function seeded(seed: number): () => number {
  let v = seed;
  return () => {
    v = (v * 16807) % 2147483647;
    return (v - 1) / 2147483646;
  };
}

function corner(ix: number, iz: number): number {
  const v = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Smooth value noise, 0..1. */
export function noise(x: number, z: number): number {
  const [ix, iz] = [Math.floor(x), Math.floor(z)];
  const [fx, fz] = [x - ix, z - iz];
  const [u, w] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
  const near = corner(ix, iz) * (1 - u) + corner(ix + 1, iz) * u;
  const far = corner(ix, iz + 1) * (1 - u) + corner(ix + 1, iz + 1) * u;
  return near * (1 - w) + far * w;
}

export function nearestSample(track: TrackDefinition, x: number, z: number): { sample: TrackSample; dist: number } {
  let sample = track.samples[0];
  let best = Infinity;
  for (const s of track.samples) {
    const d = (x - s.x) ** 2 + (z - s.z) ** 2;
    if (d < best) {
      best = d;
      sample = s;
    }
  }
  return { sample, dist: Math.sqrt(best) };
}

/** The land mesh: a square of cells round the middle of the track. */
export const LAND = { x: 310, z: 0, size: 2900, cells: 150 };
const CENTRE: [number, number] = [LAND.x, LAND.z];

/** Height of the open land: level with the road beside it, rolling away from it, and rising to hills round the whole site. */
export function landHeight(track: TrackDefinition, x: number, z: number): number {
  let sum = 0;
  let weight = 0;
  let dist = Infinity;
  // Blend the road heights nearby, so land between two legs of the track joins both
  for (let i = 0; i < track.samples.length; i += 3) {
    const s = track.samples[i];
    const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
    const w = 1 / (d2 * d2 + 400);
    sum += s.y * w;
    weight += w;
    dist = Math.min(dist, d2);
  }
  dist = Math.sqrt(dist);
  const away = Math.min(1, Math.max(0, (dist - 30) / 130));
  const ease = away * away * (3 - 2 * away);
  const rolling = (noise(x / 95 + 7, z / 95 + 3) - 0.42) * 16 + (noise(x / 34, z / 34) - 0.5) * 3.5;
  const out = Math.max(0, Math.hypot(x - CENTRE[0], z - CENTRE[1]) - 620);
  const hills = Math.min(1, out / 520) ** 1.5 * (60 + 120 * noise(x / 330 + 11, z / 330 + 5) + 34 * noise(x / 120, z / 120));
  return sum / weight + ease * rolling + hills;
}

/** Heights at the corners of the land mesh, worked out once per track. */
const corners: Record<string, Float32Array> = {};

/** Height of the land as it is drawn, between the corners of its cells, so what stands on it touches it. */
export function drawnHeight(track: TrackDefinition, x: number, z: number): number {
  const cell = LAND.size / LAND.cells;
  const [gx, gz] = [(x - LAND.x + LAND.size / 2) / cell, (z - LAND.z + LAND.size / 2) / cell];
  const [ix, iz] = [Math.floor(gx), Math.floor(gz)];
  const [fx, fz] = [gx - ix, gz - iz];
  const wide = LAND.cells + 1;
  const known = (corners[track.id] ??= new Float32Array(wide * wide).fill(NaN));
  const at = (i: number, k: number) => {
    const j = Math.min(LAND.cells, Math.max(0, k)) * wide + Math.min(LAND.cells, Math.max(0, i));
    if (Number.isNaN(known[j])) known[j] = landHeight(track, LAND.x - LAND.size / 2 + i * cell, LAND.z - LAND.size / 2 + k * cell);
    return known[j];
  };
  const [a, b, c, d] = [at(ix, iz), at(ix + 1, iz), at(ix, iz + 1), at(ix + 1, iz + 1)];
  return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
