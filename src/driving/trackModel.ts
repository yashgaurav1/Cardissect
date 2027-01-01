export interface TrackSample {
  s: number; // share of the lap, 0..1, by distance
  x: number;
  y: number; // road surface height
  z: number;
  tx: number; // unit forward tangent
  tz: number;
  nx: number; // unit right normal
  nz: number;
  curvature: number; // signed 1/R
  slope: number; // rise per metre travelled
  widthHalf: number;
  barrierHalf: number;
  /** Racing line: metres to the right of the centre, and its own curvature. */
  line: number;
  lineCurvature: number;
  lineYaw: number;
}

export interface TrackDefinition {
  id: string;
  name: string;
  lengthM: number;
  roadHalfM: number;
  /** Widest run-off on the lap; each sample has its own. */
  barrierHalfM: number;
  checkpointCount: number;
  samples: TrackSample[];
}

/** A lap of our own, as straights that meet at corners: where each corner is, and its radius in metres. */
const CORNERS: [x: number, z: number, radius: number][] = [
  [0, 400, 85], [215, 490, 52], [300, 265, 95], [180, 85, 40], [350, -15, 70], [590, 130, 34],
  [625, -250, 130], [455, -350, 42], [335, -185, 48], [175, -235, 44], [215, -470, 60], [0, -520, 62],
];
const SPACING_M = 4;

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Hills, flat along the pit straight so the grandstand and garages stand level. */
function heightAt(s: number): number {
  const away = smoothstep(0.17, 0.27, s) * (1 - smoothstep(0.88, 0.965, s));
  return away * (7 + 9 * Math.sin(2 * Math.PI * (s * 1.5 - 0.18)) + 4.5 * Math.sin(2 * Math.PI * (s * 4 + 0.1)));
}

/** Evenly spaced points round the lap, each corner rounded to its radius. */
function evenPoints(): [number, number][] {
  const M = CORNERS.length;
  const fine: [number, number][] = [];
  CORNERS.forEach(([x, z, r], i) => {
    const [a, b] = [CORNERS[(i - 1 + M) % M], CORNERS[(i + 1) % M]];
    const [inX, inZ, outX, outZ] = [x - a[0], z - a[1], b[0] - x, b[1] - z];
    const [inL, outL] = [Math.hypot(inX, inZ), Math.hypot(outX, outZ)];
    const turn = Math.atan2((inX * outZ - inZ * outX) / (inL * outL), (inX * outX + inZ * outZ) / (inL * outL));
    const cut = r * Math.tan(Math.abs(turn) / 2);
    const heading = Math.atan2(inZ, inX);
    const side = Math.sign(turn);
    const [cx, cz] = [x - (inX / inL) * cut - Math.sin(heading) * r * side, z - (inZ / inL) * cut + Math.cos(heading) * r * side];
    for (let k = 0; k <= 48; k++) {
      const h = heading + (turn * k) / 48;
      fine.push([cx + Math.sin(h) * r * side, cz - Math.cos(h) * r * side]);
    }
  });
  fine.push(fine[0]);
  const along = [0];
  for (let i = 1; i < fine.length; i++) along.push(along[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const total = along[along.length - 1];
  const n = Math.round(total / SPACING_M);
  // The lap starts two thirds of the way back along the pit straight
  const start = total - 300;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const d = (start + (i / n) * total) % total;
    let j = 0;
    while (along[j + 1] < d) j++;
    const f = (d - along[j]) / Math.max(1e-9, along[j + 1] - along[j]);
    out.push([fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f, fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f]);
  }
  // Ease in and out of each corner, as a real road does
  const ease = (axis: 0 | 1) => smoothed(smoothed(out.map((p) => p[axis]), 3), 3);
  const [ex, ez] = [ease(0), ease(1)];
  return out.map((_, i) => [ex[i], ez[i]]);
}

function bend(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): number {
  const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
  const [l1, l2] = [Math.hypot(ux, uz), Math.hypot(vx, vz)];
  return (2 * (ux * vz - uz * vx)) / Math.max(1e-6, l1 * l2 * (l1 + l2));
}

/** Averages a closed list over a window, so one sample never jumps against the next. */
function smoothed(v: number[], reach: number): number[] {
  const n = v.length;
  return v.map((_, i) => {
    let sum = 0;
    for (let k = -reach; k <= reach; k++) sum += v[(i + k + n) % n];
    return sum / (2 * reach + 1);
  });
}

function buildCircuit(): TrackDefinition {
  const pts = evenPoints();
  const n = pts.length;
  const roadHalfM = 6.5;
  const wrap = (i: number) => (i + n) % n;
  const curvature = smoothed(pts.map((p, i) => bend(pts[wrap(i - 1)], p, pts[wrap(i + 1)])), 3);
  const sharp = smoothed(curvature.map((c) => smoothstep(0.004, 0.016, Math.abs(c))), 9);
  const samples: TrackSample[] = pts.map(([x, z], i) => {
    const [a, b] = [pts[wrap(i - 1)], pts[wrap(i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [tx, tz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const step = 0.5 / n;
    const slope = (heightAt(Math.min(1, i / n + step)) - heightAt(Math.max(0, i / n - step))) / SPACING_M;
    // Room to run wide where it is likely to happen
    return { s: i / n, x, y: heightAt(i / n), z, tx, tz, nx: -tz, nz: tx, curvature: curvature[i], slope, widthHalf: roadHalfM, barrierHalf: 11.5 + 6 * sharp[i], line: 0, lineCurvature: 0, lineYaw: 0 };
  });

  // Racing line: bend as gently as the road allows, so it swings wide, clips the inside and runs wide again
  const edge = roadHalfM - 1.35;
  const line = new Array<number>(n).fill(0);
  const point = (i: number): [number, number] => [samples[i].x + samples[i].nx * line[i], samples[i].z + samples[i].nz * line[i]];
  for (const reach of [16, 8, 4, 2, 1]) {
    for (let pass = 0; pass < 220; pass++) {
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [point(wrap(i - 2 * reach)), point(wrap(i - reach)), point(wrap(i + reach)), point(wrap(i + 2 * reach))];
        const [wx, wz] = [(4 * (b[0] + c[0]) - a[0] - d[0]) / 6, (4 * (b[1] + c[1]) - a[1] - d[1]) / 6];
        const pull = (wx - samples[i].x) * samples[i].nx + (wz - samples[i].z) * samples[i].nz;
        line[i] = Math.max(-edge, Math.min(edge, line[i] + (pull - line[i]) * 0.5));
      }
    }
  }
  const lineBend = smoothed(samples.map((_, i) => bend(point(wrap(i - 2)), point(i), point(wrap(i + 2)))), 2);
  samples.forEach((sp, i) => {
    const [a, b] = [point(wrap(i - 1)), point(wrap(i + 1))];
    sp.line = line[i];
    sp.lineCurvature = lineBend[i];
    sp.lineYaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  });

  return {
    id: 'test-circuit', name: 'CarDissect Proving Circuit', lengthM: n * SPACING_M, roadHalfM,
    barrierHalfM: Math.max(...samples.map((s) => s.barrierHalf)), checkpointCount: 8, samples,
  };
}

export const PROVING_CIRCUIT: TrackDefinition = buildCircuit();

export function sampleTrackAt(track: TrackDefinition, sNorm: number): TrackSample {
  const s = ((sNorm % 1) + 1) % 1;
  return track.samples[Math.floor(s * track.samples.length) % track.samples.length];
}

const mix = (a: number, b: number, f: number) => a + (b - a) * f;

/** The place on the track nearest to a point, read between samples so nothing steps as the car moves. */
export function projectOntoTrack(track: TrackDefinition, x: number, z: number) {
  const list = track.samples;
  const n = list.length;
  let index = 0;
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const d2 = (x - list[i].x) ** 2 + (z - list[i].z) ** 2;
    if (d2 < best) {
      best = d2;
      index = i;
    }
  }
  const near = list[index];
  const ahead = (x - near.x) * near.tx + (z - near.z) * near.tz >= 0;
  const a = ahead ? near : list[(index - 1 + n) % n];
  const b = ahead ? list[(index + 1) % n] : near;
  const [ex, ez] = [b.x - a.x, b.z - a.z];
  const f = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez)));
  const [rx, rz] = [mix(a.tx, b.tx, f), mix(a.tz, b.tz, f)];
  const len = Math.hypot(rx, rz);
  const [tx, tz] = [rx / len, rz / len];
  const s = (a.s + f / n) % 1;
  const sample: TrackSample = {
    s, x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f), tx, tz, nx: -tz, nz: tx,
    curvature: mix(a.curvature, b.curvature, f), slope: mix(a.slope, b.slope, f), widthHalf: a.widthHalf, barrierHalf: mix(a.barrierHalf, b.barrierHalf, f),
    line: mix(a.line, b.line, f), lineCurvature: mix(a.lineCurvature, b.lineCurvature, f), lineYaw: near.lineYaw,
  };
  const [dx, dz] = [x - sample.x, z - sample.z];
  return { index, s, sample, lateral: dx * sample.nx + dz * sample.nz, dist: Math.hypot(dx, dz) };
}

/** Grid slots behind the start line: two abreast, eight metres apart. */
export function gridSpawnPose(track: TrackDefinition, slotIndex: number): { x: number; y: number; z: number; yaw: number } {
  const row = Math.floor(slotIndex / 2);
  const sp = sampleTrackAt(track, 1 - (14 + row * 8) / track.lengthM);
  const lat = slotIndex % 2 === 0 ? -2.2 : 2.2;
  return { x: sp.x + sp.nx * lat, y: sp.y, z: sp.z + sp.nz * lat, yaw: Math.atan2(sp.tx, sp.tz) };
}
