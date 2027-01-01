import * as THREE from 'three';
import type { CockpitStyle } from './cockpitStyle';
import { loft, placed, plate, smooth, tube, type Finish, type Piece, type V2, type V3 } from './cabinSurfaces';

/** Where the live picture goes: a flat panel in the car's frame, with its corner of the picture. */
export interface LivePanel { part: string; w: number; h: number; at: V3; rot: V3; uv: [number, number, number, number]; round?: boolean }

/** Regions of the live picture, in shares of its width and height measured from the top left. */
export const PICTURE = {
  cluster: [0, 0, 1, 0.4] as const,
  gauge: (i: number) => [i * 0.11, 0.405, 0.11, 0.11] as const,
  wide: [0, 0.52, 1, 0.48] as const,
  tall: [0, 0.52, 0.345, 0.48] as const,
};
/** Size of the instrument panel, metres. */
export const CLUSTER = { w: 0.28, h: 0.112 };
/** Round dials on the instrument panel: centre and radius in metres from its middle. */
export const DIALS: Record<'vintage' | 'analog' | 'grand', [number, number, number][]> = {
  vintage: [[-0.066, 0, 0.05], [0.066, 0, 0.05]],
  analog: [[0, 0, 0.054], [-0.093, -0.006, 0.0375], [0.093, -0.006, 0.0375]],
  grand: [[-0.083, 0, 0.049], [0.083, 0, 0.049], [0, -0.012, 0.03]],
};

const live = (part: string, w: number, h: number, at: V3, rot: V3, uv: readonly [number, number, number, number], round = false): LivePanel =>
  ({ part, w, h, at, rot, uv: [...uv] as LivePanel['uv'], round });

export interface DashPlace { dash: string; cluster: string; screen: string; x: number; y: number; z: number; w: number; driverX: number; electric: boolean; /** Foot of the windscreen and top of the tunnel, from the dashboard's own origin. */ screenFoot: V2; tunnelTop: number }

/** The dashboard: a soft top that wraps into the doors, a trim band, vents, the instrument hood and the centre screen or dials. +z is towards the driver. */
export function dashboard(s: CockpitStyle, at: DashPlace): { pieces: Piece[]; panels: LivePanel[] } {
  const pieces: Piece[] = [];
  const panels: LivePanel[] = [];
  const put = (finish: Finish, g: THREE.BufferGeometry, part = at.dash) => pieces.push({ finish, part, geometry: placed(g, [at.x, at.y, at.z]) });
  const classic = s.form === 'classic';
  const low = s.form === 'low';
  const bare = s.form === 'race';
  const grand = s.form === 'grand';
  const half = at.w / 2;
  const dx = at.driverX - at.x;
  /** Recent dashboards curve back into the doors; old ones run straight across. */
  const bow = (x: number) => (classic || bare ? 0.015 : low ? 0.09 : 0.06) * Math.abs(x / half) ** 3.5;
  const across = Array.from({ length: 49 }, (_, i) => -half + (i / 48) * at.w);
  const sweep = (line: V2[], from = -half, to = half) => {
    const xs = from === -half && to === half ? across : Array.from({ length: 33 }, (_, i) => from + (i / 32) * (to - from));
    return loft(xs.map((x) => line.map(([z, y]): V3 => [x, y, z + bow(x)])));
  };

  // Low: a thin brow over an open slot, with a shelf below. Race: one flat sheet.
  const face: V2[] = classic ? [[0.118, 0.046], [0.108, 0.034], [0.108, -0.055], [0.1, -0.07]]
    : bare ? [[0.082, 0.042], [0.0815, 0.03], [0.0815, -0.06], [0.08, -0.085]]
    : low ? [[0.108, 0.036], [0.085, 0.03], [0.07, 0.016], [0.078, -0.008], [0.112, -0.016], [0.126, -0.024], [0.118, -0.05]]
    : [[0.13, 0.052], [0.112, 0.036], [0.1, 0.012], [0.104, -0.03], [0.118, -0.05]];
  // The soft top runs forward to the foot of the windscreen
  const [fz0, fy0] = at.screenFoot;
  const reach: V2[] = [[fz0, fy0], [fz0 * 0.55 - 0.045, Math.max(0.05, 0.055 + (fy0 - 0.055) * 0.62)]];
  const top: V2[] = classic
    ? [...reach, [-0.1, 0.066], [0.03, 0.072], [0.098, 0.07], [0.12, 0.06], [0.118, 0.046]]
    : bare ? [...reach, [-0.1, 0.05], [0.02, 0.053], [0.07, 0.052], [0.082, 0.049], [0.082, 0.042]]
    : low ? [...reach, [-0.1, 0.058], [0.02, 0.063], [0.085, 0.056], [0.11, 0.045], [0.108, 0.036]]
    : [...reach, [-0.1, 0.068], [0.02, 0.079], [0.1, 0.076], [0.134, 0.066], [0.13, 0.052]];
  const under: V2[] = bare ? [[0.08, -0.085], [0.06, -0.095], [-0.02, -0.1], [-0.16, -0.1]] : classic ? [[0.1, -0.07], [0.07, -0.1], [-0.04, -0.12], [-0.16, -0.1]] : [[0.118, -0.05], [0.116, -0.075], [0.075, -0.13], [-0.03, -0.15], [-0.16, -0.12]];
  put('upper', sweep(smooth(top, 8)));
  put(classic || bare ? 'trim' : 'lower', sweep(smooth(face, 7)));
  put('lower', sweep(smooth(under, 7)));
  // Stitched edge along the brow
  const brow = across.map((x): V3 => (low ? [x, 0.0545, 0.09 + bow(x)] : [x, 0.0795 - 0.0035, 0.1 + bow(x)]));
  if (!classic && !bare) put('stitch', tube(brow, 0.0011, 120, 5));

  // Trim band across the face, clear of the instrument hood
  const hood = s.dials === 'race' ? 0.15 : 0.172;
  const spans: [number, number][] = ([[-half + 0.015, dx - hood - 0.012], [dx + hood + 0.012, half - 0.015]] as [number, number][]).filter(([a, b]) => b - a > 0.08);
  for (const [a, b] of spans) {
    if (classic || bare) continue;
    const band = low ? smooth([[0.108, -0.0135], [0.1295, -0.022], [0.1245, -0.038]], 6) : grand ? smooth([[0.1265, 0.048], [0.112, 0.034], [0.104, 0.008], [0.1085, -0.034]], 7) : s.trim === 'wood' ? smooth([[0.1165, 0.036], [0.106, 0.012], [0.1085, -0.03]], 6) : smooth([[0.108, 0.016], [0.1055, 0.003], [0.1075, -0.018]], 5);
    put('trim', sweep(band, a, b));
    for (const [z, y] of [band[0], band[band.length - 1]]) put('metal', tube(Array.from({ length: 13 }, (_, i): V3 => { const x = a + (i / 12) * (b - a); return [x, y, z + bow(x)]; }), 0.0014, 48, 6));
  }

  // Vents: at both ends and either side of the middle
  const centre = Math.abs(dx) < 0.1;
  const vent = (x: number) => {
    const z = bow(x) - (low ? 0.028 : 0);
    if (s.vents === 'round') {
      put('metal', placed(new THREE.TorusGeometry(0.0335, 0.0038, 10, 44), [x, -0.002, 0.117 + z]));
      put('dark', placed(new THREE.CircleGeometry(0.033, 36), [x, -0.002, 0.1115 + z]));
      for (const a of [-0.016, 0, 0.016]) put('metal', placed(plate(Math.sqrt(0.033 ** 2 - a * a) * 1.94, 0.0024, 0.001, 0.007, 0.0004), [x, -0.002 + a, 0.114 + z], [-0.25, 0, 0]));
      put('metal', placed(new THREE.CylinderGeometry(0.0055, 0.0055, 0.009, 20), [x, -0.002, 0.117 + z], [Math.PI / 2, 0, 0]));
      return;
    }
    put('dark', placed(plate(0.118, 0.03, 0.009, 0.006), [x, -0.002, 0.1085 + z]));
    for (const a of [-0.0075, 0, 0.0075]) put('gloss', placed(plate(0.108, 0.0022, 0.001, 0.008, 0.0004), [x, -0.002 + a, 0.112 + z], [-0.3, 0, 0]));
    put('metal', placed(plate(0.118, 0.0026, 0.0012, 0.004, 0.0004), [x, -0.0185, 0.1125 + z]));
  };
  const ends = half - (s.vents === 'round' ? 0.065 : 0.085);
  const inner = s.vents === 'round' ? 0.045 : 0.0;
  const middle = centre || classic ? [] : inner ? [-inner, inner] : s.screen === 'tall' ? [] : [0.02];
  if (!bare) for (const x of [-ends, ends, ...middle]) if (Math.abs(x - dx) > hood + 0.035) vent(x);

  // Instrument hood: an arched cowl with a dark recess behind the dials
  const cy = 0.142;
  const shape = (k: number, w: number, lift: number): V2[] => Array.from({ length: 29 }, (_, i) => {
    const a = Math.PI - (i / 28) * Math.PI;
    const e = classic ? 0.72 : 0.5;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    return [dx + Math.sign(c) * Math.abs(c) ** e * w * k, 0.06 + n ** e * (lift - 0.06) * k];
  });
  const lift = cy + CLUSTER.h / 2 + 0.018;
  const arch = (k: number, z: number, w = hood, l = lift): V3[] => shape(k, w, l).map(([x, y]): V3 => [x, y, z + (y - 0.06) * -0.16]);
  const race = s.dials === 'race';
  if (!race) {
    put('upper', loft([arch(0.55, -0.12), arch(0.84, -0.07), arch(0.97, -0.01), arch(1, 0.05), arch(1, 0.104), arch(0.985, 0.115), arch(0.955, 0.116), arch(0.93, 0.107)]), at.cluster);
    put('dark', loft([arch(0.93, 0.107), arch(0.915, 0.066)]), at.cluster);
    if (!classic) put('stitch', tube(arch(1.004, 0.092), 0.0011, 90, 5), at.cluster);
  }
  const tilt = -0.16;
  const fz = 0.075;
  const face3 = (x: number, y: number, z = 0): V3 => [dx + x, cy + y * Math.cos(tilt) - z * Math.sin(tilt), fz + y * Math.sin(tilt) + z * Math.cos(tilt)];
  const back = race ? plate(CLUSTER.w * 0.74, CLUSTER.h + 0.012, 0.012, 0.016) : plate(hood * 1.9, CLUSTER.h + 0.05, 0.03, 0.004);
  put('dark', placed(back, face3(0, race ? 0 : -0.012, race ? -0.0095 : -0.004), [tilt, 0, 0]), at.cluster);
  if (race) put('metal', placed(plate(0.03, 0.09, 0.004, 0.008), [dx, 0.085, 0.07]), at.cluster);
  const [u, v, du, dv] = PICTURE.cluster;
  // The race display is a smaller screen: the middle of the same picture
  panels.push(live(at.cluster, race ? CLUSTER.w * 0.7 : CLUSTER.w, CLUSTER.h, face3(0, 0).map((n, i) => n + [at.x, at.y, at.z][i]) as V3, [tilt, 0, 0], race ? [u + du * 0.15, v, du * 0.7, dv] : [u, v, du, dv]));
  if (s.dials === 'vintage' || s.dials === 'analog' || s.dials === 'grand') {
    for (const [x, y, r] of DIALS[s.dials]) {
      const ring = new THREE.LatheGeometry([[r + 0.0005, 0], [r + 0.001, 0.008], [r + 0.0035, 0.0095], [r + 0.0055, 0.006], [r + 0.006, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 56);
      put(s.dials === 'analog' ? 'dark' : 'metal', placed(ring, face3(x, y), [Math.PI / 2 + tilt, 0, 0]), at.cluster);
      if (s.dials === 'analog') put('metal', placed(new THREE.TorusGeometry(r + 0.003, 0.0009, 6, 56), face3(x, y, 0.0095), [tilt, 0, 0]), at.cluster);
    }
  }

  // Centre of the dashboard: a screen, or a row of small round gauges on cars that had no screen
  const cz = bow(0);
  if (!centre && s.screen === 'wide') {
    const [w, h] = [0.262, 0.126];
    put('gloss', placed(plate(w + 0.012, h + 0.012, 0.01, 0.01), [0.02, 0.118, 0.085], [-0.14, 0, 0]), at.screen);
    put('metal', placed(plate(0.08, 0.05, 0.006, 0.012), [0.02, 0.058, 0.07]), at.screen);
    panels.push(live(at.screen, w, h, [at.x + 0.02, at.y + 0.1188, at.z + 0.0905], [-0.14, 0, 0], PICTURE.wide));
  } else if (!centre && s.screen === 'tall') {
    const [w, h] = [0.15, 0.21];
    put('gloss', placed(plate(w + 0.014, h + 0.014, 0.012, 0.014), [0, -0.022, 0.135 + cz], [-0.42, 0, 0]), at.screen);
    put('metal', placed(plate(w + 0.018, h + 0.018, 0.014, 0.008), [0, -0.0235, 0.1315 + cz], [-0.42, 0, 0]), at.screen);
    panels.push(live(at.screen, w, h, [at.x, at.y - 0.0186, at.z + 0.1428 + cz], [-0.42, 0, 0], PICTURE.tall));
  } else if (!centre && s.dials !== 'race') {
    const row = classic ? [-0.1, -0.03, 0.04, 0.11] : [-0.062, 0, 0.062];
    const y = classic ? -0.004 : 0.105;
    const z = classic ? 0.116 : 0.088;
    const modern = s.dials === 'screen';
    if (!modern) {
      if (!classic) put('upper', placed(plate(0.225, 0.07, 0.03, 0.11, 0.012), [0, y - 0.006, z - 0.064], [-0.12, 0, 0]));
      row.forEach((x, i) => {
        const shift = classic ? 0.06 + x : x;
        put('metal', placed(new THREE.TorusGeometry(0.0268, 0.0026, 10, 40), [shift, y, z + 0.0035], [classic ? 0 : -0.12, 0, 0]));
        panels.push(live(at.dash, 0.052, 0.052, [at.x + shift, at.y + y, at.z + z + 0.002], [classic ? 0 : -0.12, 0, 0], PICTURE.gauge(i), true));
      });
    }
  }

  // A racing car has a row of toggles in the bare panel, and nothing below it
  if (bare) {
    const from = centre ? dx + hood + 0.05 : Math.max(-0.05, dx + hood + 0.05);
    for (let i = 0; i < 6; i++) {
      const x = from + i * 0.036;
      if (x > half - 0.05) break;
      put('dark', placed(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 24), [x, -0.012, 0.0835 + bow(x)], [Math.PI / 2, 0, 0]));
      put('metal', placed(new THREE.CylinderGeometry(0.0022, 0.0034, 0.022, 12), [x, -0.008, 0.095 + bow(x)], [Math.PI / 2 - 0.35, 0, 0]));
      put('gloss', placed(plate(0.024, 0.007, 0.001, 0.001, 0.0003), [x, -0.034, 0.0825 + bow(x)]));
    }
    for (let i = 0; i <= 10; i++) for (const y of [0.03, -0.072]) { const x = -half + 0.03 + (i / 10) * (at.w - 0.06); put('metal', placed(new THREE.SphereGeometry(0.0034, 10, 6).scale(1, 1, 0.5), [x, y, 0.082 + bow(x)])); }
  }
  // Centre stack down to the tunnel, with its row of controls
  if (!centre && !bare) {
    const stack: V2[] = [[0.11, -0.04], [0.124, -0.075], [0.128, -0.12], [0.138, Math.min(-0.15, (at.tunnelTop - 0.12) * 0.55)], [0.15, Math.min(-0.19, at.tunnelTop - 0.03)]];
    const w = 0.108;
    put('lower', loft(smooth(stack, 6).map(([z, y]) => Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * 2 - 1; return [a * w, y, z + cz - 0.05 * Math.abs(a) ** 6]; })).reverse()));
    const ctl = s.screen === 'tall' ? -0.15 : -0.085;
    const cz2 = (s.screen === 'tall' ? 0.14 : 0.13) + cz;
    if (classic || s.dials === 'analog' || s.dials === 'grand') {
      for (const x of [-0.05, 0, 0.05]) {
        put('metal', placed(new THREE.CylinderGeometry(0.0135, 0.0155, 0.018, 36), [x, ctl, cz2 + 0.006], [Math.PI / 2, 0, 0]));
        put('dark', placed(new THREE.CylinderGeometry(0.0095, 0.0095, 0.002, 28), [x, ctl, cz2 + 0.0155], [Math.PI / 2, 0, 0]));
      }
    } else {
      put('gloss', placed(plate(0.17, 0.026, 0.006, 0.01), [0, ctl, cz2 + 0.002], [-0.1, 0, 0]));
      for (let i = 0; i < 6; i++) put('metal', placed(plate(0.02, 0.016, 0.003, 0.006), [-0.0675 + i * 0.027, ctl, cz2 + 0.006], [-0.1, 0, 0]));
    }
  }
  return { pieces, panels };
}
