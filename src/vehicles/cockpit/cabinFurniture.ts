import * as THREE from 'three';
import type { CockpitStyle } from './cockpitStyle';
import { loft, placed, plate, smooth, tube, type Finish, type Piece, type V2, type V3 } from './cabinSurfaces';

const ramp = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** A seat facing -z with its origin on the floor: cushion and back in one line, raised sides, a stitched centre panel and a headrest. */
export function seat(part: string, style: CockpitStyle, w: number, base: number, back: number): Piece[] {
  const out: Piece[] = [];
  const add = (finish: Finish, geometry: THREE.BufferGeometry) => out.push({ finish, part, geometry });
  const race = style.lever === 'race';
  const soft = style.wheel === 'grand' || style.wheel === 'vintage';
  const f = -base / 2;
  const r = base / 2;
  const top = race ? back * 1.14 : back * 0.95;
  // Middle line of the padding, from the front edge of the cushion to the top of the back
  const line = smooth([[f - 0.015, 0.07], [f + 0.012, 0.145], [f + 0.1, 0.178], [0, 0.152], [r - 0.085, 0.13], [r - 0.005, 0.17], [r + 0.045, 0.3], [r + 0.085, top * 0.72], [r + 0.14, top]], 7);
  const n = line.length - 1;
  const frame = line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { p, out: [-(b[1] - a[1]) / len, (b[0] - a[0]) / len] as V2, v: i / n };
  });
  const half = (v: number) => (w / 2) * (v < 0.5 ? 0.97 + 0.03 * v : 1 - 0.3 * ramp(0.7, 1, v) + (race ? 0.06 * Math.exp(-(((v - 0.94) / 0.05) ** 2)) : 0)) * (1 - 0.5 * ramp(0.965, 1, v));
  const side = (v: number) => (soft ? 0.45 : race ? 1.35 : 1) * (0.045 * (1 - ramp(0.36, 0.5, v)) * ramp(0, 0.16, v) + 0.075 * Math.exp(-(((v - 0.72) / 0.14) ** 2)));
  const at = (i: number, x: number, off: number): V3 => { const { p, out: o } = frame[i]; return [x, p[1] + o[1] * off, p[0] + o[0] * off]; };
  const rise = (v: number, a: number) => side(v) * ramp(0.52, 0.86, Math.abs(a)) - 0.022 * ramp(0.88, 1, Math.abs(a));
  const rows = frame.map(({ v }, i) => {
    const h = half(v);
    const thick = 0.075 * ramp(0, 0.1, v) + 0.012 + 0.02 * (1 - ramp(0.55, 1, v));
    const near = Array.from({ length: 25 }, (_, j) => { const a = (j / 24) * 2 - 1; return at(i, a * h, rise(v, a)); });
    const far = Array.from({ length: 9 }, (_, j) => { const a = 1 - ((j + 1) / 10) * 2; return at(i, a * h * 1.0, -thick); });
    return [...near, ...far];
  });
  add('hide', loft(rows, true));
  // Centre panels: pleated on recent cars, plain on race seats
  const pleat = race ? 0 : soft ? 0.003 : 0.0035;
  for (const [from, to] of [[0.1, 0.4], [0.49, 0.9]]) {
    const ids = frame.map((_, i) => i).filter((i) => frame[i].v >= from && frame[i].v <= to);
    const strip = ids.map((i, k) => Array.from({ length: 41 }, (_, j): V3 => {
      const a = (j / 40) * 2 - 1;
      const edge = Math.min(1, (1 - Math.abs(a)) * 9) * Math.min(1, Math.min(k, ids.length - 1 - k) / 1.5);
      return at(i, a * half(frame[i].v) * 0.53, -0.003 + edge * (0.0075 + pleat * Math.abs(Math.sin(a * Math.PI * 3.5)) ** 0.7));
    }));
    add('accent', loft(strip));
    for (const sx of [-1, 1]) add('stitch', tube(ids.map((i) => at(i, sx * half(frame[i].v) * 0.55, 0.0015)), 0.0012, 60, 5));
  }
  if (race) {
    for (const sx of [-1, 1]) add('dark', placed(plate(0.07, 0.032, 0.014, 0.02), [sx * w * 0.19, top * 0.78, r + 0.075], [-0.16, 0, 0]));
  } else if (!(style.wheel === 'vintage')) {
    const [hz, hy] = [r + 0.155, top + 0.085];
    const pad = [0, 0.18, 0.5, 0.82, 1].flatMap((_, i, all) => (i < all.length - 1 ? [0, 0.5] : [0]).map((m) => (i + m) / (all.length - 1))).map((t) => {
      const y = (t * 2 - 1) * 0.075;
      const k = Math.sqrt(Math.max(0.04, 1 - Math.abs(t * 2 - 1) ** 3.2));
      return Array.from({ length: 28 }, (_, j): V3 => {
        const a = (j / 28) * Math.PI * 2;
        const [c, q] = [Math.cos(a), Math.sin(a)];
        return [Math.sign(c) * Math.abs(c) ** 0.55 * w * 0.27 * (0.75 + 0.25 * k), hy + y, hz + y * 0.2 + Math.sign(q) * Math.abs(q) ** 0.7 * 0.038 * k];
      }).reverse();
    });
    add('hide', loft(pad, true));
    for (const sx of [-1, 1]) add('metal', placed(new THREE.CylinderGeometry(0.0055, 0.0055, 0.09, 12), [sx * 0.05, top - 0.01, hz - 0.01], [0.18, 0, 0]));
  }
  // Runners
  for (const sx of [-1, 1]) add('dark', placed(plate(0.03, 0.03, 0.006, base * 0.9), [sx * w * 0.34, 0.03, 0]));
  return out;
}

/** Inside of one door: rolled top, armrest, pocket, trim strip and a pull handle. side is -1 on the left. x is its inner face. */
export function door(part: string, style: CockpitStyle, side: number, x: number, y: number, z: number, h: number, d: number): Piece[] {
  const out: Piece[] = [];
  const bare = style.lever === 'race';
  // (height 0..1, how far it stands into the cabin)
  const upper: V2[] = [[1.01, -0.1], [1.012, -0.03], [1.005, 0.006], [0.985, 0.024], [0.9, 0.022], [0.8, 0.012]];
  const lower: V2[] = bare ? [[0.8, 0.012], [0.5, 0.008], [0.2, 0.006], [0, 0]] : [[0.8, 0.012], [0.66, 0.006], [0.57, 0.012], [0.535, 0.05], [0.5, 0.058], [0.46, 0.048], [0.4, 0.014], [0.26, 0.012], [0.22, 0.026], [0.08, 0.024], [0, 0.0]];
  const panel = (line: V2[], from = 0, to = 1, lift = 0) => loft(Array.from({ length: 25 }, (_, i) => {
    const t = from + (i / 24) * (to - from);
    const fade = ramp(-0.02, 0.2, t) * (1 - ramp(0.86, 1.02, t)); // the armrest dies away towards both ends
    const row = smooth(line, 5).map(([v, s]): V3 => [x - side * (lift + Math.min(s, 0.024) + Math.max(0, s - 0.024) * fade), y + (v - 0.5) * h, z + (t - 0.5) * d]);
    return side > 0 ? row : row.reverse();
  }));
  const add = (finish: Finish, geometry: THREE.BufferGeometry) => out.push({ finish, part, geometry });
  add('upper', panel(upper));
  add('lower', panel(lower));
  const rail = (v: number, s: number, r: number, finish: Finish, a = 0.04, b = 0.96) => add(finish, tube(Array.from({ length: 9 }, (_, i): V3 => [x - side * s, y + (v - 0.5) * h, z + (a + (i / 8) * (b - a) - 0.5) * d]), r, 40, 6));
  rail(0.805, 0.0145, 0.0011, 'stitch');
  if (bare) { // a pull strap is enough
    rail(0.55, 0.03, 0.006, 'accent', 0.3, 0.55);
    return out;
  }
  add('trim', panel([[0.765, 0.0125], [0.72, 0.0095], [0.68, 0.0085]], 0.05, 0.9, 0.0016));
  rail(0.77, 0.0145, 0.0014, 'metal', 0.05, 0.9);
  // Pull handle ahead of the armrest
  const handle = Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8; return [x - side * (0.012 + 0.034 * Math.sin(Math.PI * t) ** 0.5), y + 0.12 * h, z + (-0.3 + t * 0.15) * d]; });
  add('metal', tube(handle, 0.0062, 30, 10));
  return out;
}

/** Tunnel between the seats with its gear lever or switches. */
export function tunnel(part: string, leverPart: string, style: CockpitStyle, at: V3, w: number, h: number, d: number, electric: boolean): Piece[] {
  const out: Piece[] = [];
  const add = (finish: Finish, g: THREE.BufferGeometry, p = part) => out.push({ finish, part: p, geometry: placed(g, at) });
  const front = -d / 2;
  const height = (t: number) => h / 2 + 0.035 * (1 - ramp(0, 0.5, t)) - 0.01 * ramp(0.5, 1, t);
  const rows = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const y = height(t);
    return Array.from({ length: 29 }, (_, j): V3 => {
      const a = Math.PI - (j / 28) * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return [Math.sign(c) * Math.abs(c) ** 0.36 * (w / 2), -h / 2 + s ** 0.3 * (y + h / 2), front + t * d];
    });
  });
  add('lower', loft(rows.reverse()));
  const race = style.lever === 'race';
  const topAt = (t: number, lift = 0): V3 => [0, height(t) + lift, front + t * d];
  const plane = (ww: number, dd: number, t: number, finish: Finish, lift = 0.001, thick = 0.005, p = part, x = 0) => {
    const slope = Math.atan2(height(t + 0.03) - height(t - 0.03), 0.06 * d);
    const [, y, z] = topAt(t, lift);
    add(finish, placed(plate(ww, dd, Math.min(0.02, ww * 0.2), thick), [x, y, z], [-Math.PI / 2 - slope, 0, 0]), p);
  };
  if (!race) {
    plane(w * 0.8, d * 0.5, 0.34, 'trim', 0);
    plane(w * 0.8, d * 0.3, 0.83, 'hide', 0.006, 0.03);
    for (const sx of [-1, 1]) add('stitch', tube([0.69, 0.76, 0.83, 0.9, 0.97].map((t): V3 => [sx * w * 0.35, height(t) + 0.0195, front + t * d]), 0.0011, 24, 5));
  }
  const t0 = 0.36;
  const [, ty, tz] = topAt(t0);
  const kind = electric ? 'rocker' : style.lever;
  if (kind === 'gate') {
    plane(0.084, 0.105, t0, 'metal', 0.003, 0.005, leverPart);
    for (const x of [-0.022, 0, 0.022]) plane(0.0075, 0.074, t0, 'dark', 0.0062, 0.003, leverPart, x);
    plane(0.051, 0.0075, t0, 'dark', 0.0062, 0.003, leverPart);
    add('metal', placed(new THREE.CylinderGeometry(0.0045, 0.0055, 0.1, 18), [0, ty + 0.052, tz]), leverPart);
    add('metal', placed(new THREE.SphereGeometry(0.0205, 30, 22), [0, ty + 0.114, tz]), leverPart);
  } else if (kind === 'stick') {
    const boot = [[0.046, 0], [0.041, 0.012], [0.034, 0.02], [0.03, 0.032], [0.021, 0.042], [0.018, 0.052], [0.01, 0.06]].map(([r, y]) => new THREE.Vector2(r, y));
    add('hide', placed(new THREE.LatheGeometry(boot, 36), [0, ty, tz]), leverPart);
    add('metal', placed(new THREE.TorusGeometry(0.046, 0.0028, 8, 44), [0, ty + 0.002, tz], [Math.PI / 2, 0, 0]), leverPart);
    add('metal', placed(new THREE.CylinderGeometry(0.0055, 0.0065, 0.05, 18), [0, ty + 0.08, tz - 0.003], [0.08, 0, 0]), leverPart);
    const knob = new THREE.SphereGeometry(0.0225, 32, 24);
    knob.scale(1, 1.15, 1.1);
    add(style.trim === 'wood' ? 'trim' : 'upper', placed(knob, [0, ty + 0.116, tz - 0.006]), leverPart);
    add('metal', placed(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 28), [0, ty + 0.1415, tz - 0.006]), leverPart);
  } else if (kind === 'rocker') {
    plane(0.06, 0.13, t0, 'gloss', 0.004, 0.008, leverPart);
    for (const k of [-0.085, 0, 0.085]) plane(0.034, 0.026, t0 + k * (0.45 / d), 'metal', 0.0095, 0.006, leverPart);
  } else {
    add('metal', placed(plate(0.05, 0.05, 0.006, 0.012), [0, ty + 0.01, tz]), leverPart);
    add('metal', placed(new THREE.CylinderGeometry(0.006, 0.0075, 0.17, 18), [0, ty + 0.09, tz], [0.12, 0, 0]), leverPart);
    add('dark', placed(new THREE.SphereGeometry(0.019, 28, 20), [0, ty + 0.18, tz + 0.011]), leverPart);
    for (let i = 0; i < 4; i++) { // a plate of toggles
      add('metal', placed(new THREE.CylinderGeometry(0.0032, 0.0022, 0.022, 10), [-0.045 + i * 0.03, ty + 0.012, tz + 0.1], [-0.35, 0, 0]));
      add('metal', placed(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 6), [-0.045 + i * 0.03, ty + 0.002, tz + 0.1]));
    }
    plane(0.13, 0.05, t0 + 0.1 / d, 'metal', -0.002, 0.004);
  }
  if (kind !== 'race') { // a turning switch behind the lever
    add('metal', placed(new THREE.CylinderGeometry(0.0195, 0.0215, 0.016, 40), [0, height(0.56) + 0.01, front + 0.56 * d]));
    add('dark', placed(new THREE.CylinderGeometry(0.0145, 0.0145, 0.002, 36), [0, height(0.56) + 0.0185, front + 0.56 * d]));
  }
  return out;
}

/** Hung pedals: two on cars that change gear by themselves, three with a clutch. */
export function pedals(part: string, at: V3, three: boolean): Piece[] {
  const out: Piece[] = [];
  const set: [number, number, number][] = three ? [[-0.1, 0.055, 0.062], [0, 0.06, 0.062], [0.1, 0.045, 0.12]] : [[-0.03, 0.085, 0.062], [0.09, 0.046, 0.125]];
  for (const [x, w, h] of set) {
    out.push({ finish: 'metal', part, geometry: placed(plate(w, h, 0.008, 0.008), [at[0] + x, at[1], at[2]], [-0.5, 0, 0]) });
    for (const k of [-0.3, 0, 0.3]) out.push({ finish: 'dark', part, geometry: placed(plate(w * 0.76, 0.006, 0.003, 0.004), [at[0] + x, at[1] + k * h * 0.88 + 0.002, at[2] + 0.004 - k * h * 0.48], [-0.5, 0, 0]) });
    out.push({ finish: 'dark', part, geometry: placed(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 10), [at[0] + x, at[1] + 0.085, at[2] - 0.055], [0.5, 0, 0]) });
  }
  return out;
}
