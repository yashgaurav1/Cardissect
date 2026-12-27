export interface TrackSample {
  s: number; // normalized 0..1
  x: number;
  z: number;
  tx: number; // unit forward tangent X
  tz: number; // unit forward tangent Z
  nx: number; // unit right normal X
  nz: number; // unit right normal Z
  curvature: number; // signed 1/R
  widthHalf: number;
  barrierHalf: number;
}

export interface TrackDefinition {
  id: string;
  name: string;
  lengthM: number;
  roadHalfM: number;
  barrierHalfM: number;
  checkpointCount: number;
  samples: TrackSample[];
}

// Smooth closed-loop CarDissect Automotive Test Circuit (~1.65 km)
const CONTROL_POINTS: [number, number][] = [
  [0, -140],
  [0, 0],
  [0, 140],
  [36, 215],
  [125, 240],
  [210, 190],
  [235, 95],
  [185, 25],
  [145, -45],
  [195, -135],
  [160, -225],
  [65, -235],
  [8, -195],
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function buildCircuit(): TrackDefinition {
  const N = 260;
  const pts: [number, number][] = [];
  const M = CONTROL_POINTS.length;
  for (let i = 0; i < N; i++) {
    const u = (i / N) * M;
    const seg = Math.floor(u) % M;
    const t = u - Math.floor(u);
    const p0 = CONTROL_POINTS[(seg - 1 + M) % M];
    const p1 = CONTROL_POINTS[seg];
    const p2 = CONTROL_POINTS[(seg + 1) % M];
    const p3 = CONTROL_POINTS[(seg + 2) % M];
    pts.push([catmullRom(p0[0], p1[0], p2[0], p3[0], t), catmullRom(p0[1], p1[1], p2[1], p3[1], t)]);
  }

  let lengthM = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % N];
    lengthM += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }

  const roadHalfM = 7.5;
  const barrierHalfM = 11.2;
  const samples: TrackSample[] = [];
  for (let i = 0; i < N; i++) {
    const prev = pts[(i - 1 + N) % N];
    const cur = pts[i];
    const next = pts[(i + 1) % N];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.max(1e-5, Math.hypot(dx, dz));
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;

    const v1x = cur[0] - prev[0];
    const v1z = cur[1] - prev[1];
    const v2x = next[0] - cur[0];
    const v2z = next[1] - cur[1];
    const cross = v1x * v2z - v1z * v2x;
    const d1 = Math.max(0.1, Math.hypot(v1x, v1z));
    const d2 = Math.max(0.1, Math.hypot(v2x, v2z));
    const curvature = cross / (d1 * d2 * Math.max(d1, d2) * 0.5);

    samples.push({ s: i / N, x: cur[0], z: cur[1], tx, tz, nx, nz, curvature, widthHalf: roadHalfM, barrierHalf: barrierHalfM });
  }

  return { id: 'test-circuit', name: 'CarDissect Proving Circuit', lengthM: Math.round(lengthM), roadHalfM, barrierHalfM, checkpointCount: 4, samples };
}

export const PROVING_CIRCUIT: TrackDefinition = buildCircuit();

export function sampleTrackAt(track: TrackDefinition, sNorm: number): TrackSample {
  const s = ((sNorm % 1) + 1) % 1;
  const idx = Math.floor(s * track.samples.length) % track.samples.length;
  return track.samples[idx];
}

export function projectOntoTrack(track: TrackDefinition, x: number, z: number) {
  let bestIdx = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < track.samples.length; i++) {
    const sp = track.samples[i];
    const dx = x - sp.x;
    const dz = z - sp.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }
  const sp = track.samples[bestIdx];
  const dx = x - sp.x;
  const dz = z - sp.z;
  const lateral = dx * sp.nx + dz * sp.nz;
  return { index: bestIdx, s: sp.s, sample: sp, lateral, dist: Math.sqrt(bestD2) };
}

export function gridSpawnPose(track: TrackDefinition, slotIndex: number): { x: number; z: number; yaw: number } {
  const row = Math.floor(slotIndex / 2);
  const col = slotIndex % 2 === 0 ? -1 : 1;
  // Spawn cleanly on the main straight just past start/finish (facing +Z along the 280m straight)
  const sStart = (0.045 - row * 0.008 + 1) % 1;
  const sp = sampleTrackAt(track, sStart);
  const lat = col * 2.2;
  return {
    x: sp.x + sp.nx * lat,
    z: sp.z + sp.nz * lat,
    yaw: Math.atan2(sp.tx, sp.tz),
  };
}
