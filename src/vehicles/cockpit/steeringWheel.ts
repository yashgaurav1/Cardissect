import * as THREE from 'three';
import type { WheelKind } from './cockpitStyle';
import { loft, placed, plate, tube, type Finish, type Piece, type V3 } from './cabinSurfaces';

const smoothstep = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** Distance from the hub to the middle of the rim at angle a (0 right, anticlockwise). */
function rimAt(kind: WheelKind, r: number, a: number): number {
  if (kind === 'yoke') { // wide, with a level top and bottom
    const e = 3.6;
    return 1 / (Math.abs(Math.cos(a) / (r * 1.0)) ** e + Math.abs(Math.sin(a) / (r * 0.74)) ** e) ** (1 / e);
  }
  if (kind !== 'flat') return r;
  const down = -Math.sin(a);
  return down > 0.8 ? THREE.MathUtils.lerp(r, (r * 0.84) / down, smoothstep((down - 0.8) / 0.06)) : r;
}

/** A steering wheel facing the driver (+z), centred on its hub. */
export function steeringWheel(kind: WheelKind, r = 0.18, switches = true): Piece[] {
  const out: Piece[] = [];
  const add = (finish: Finish, geometry: THREE.BufferGeometry) => out.push({ finish, part: 'wheel', geometry });
  const thick = kind === 'vintage' ? 0.0105 : kind === 'grand' ? 0.0125 : 0.0155;
  const rows: V3[][] = [];
  // A yoke has no top, so the display stays in full view
  const [a0, turn] = kind === 'yoke' ? [Math.PI * 0.73, Math.PI * 1.54] : [0, Math.PI * 2];
  for (let i = 0; i <= 96; i++) {
    const a = a0 + (i / 96) * turn;
    const end = kind === 'yoke' ? Math.sqrt(Math.max(0.02, 1 - Math.max(0, 1 - Math.min(i, 96 - i) / 2.5) ** 2)) : 1;
    const mid = rimAt(kind, r, a);
    // Thumb rests at ten to two
    const grip = kind === 'vintage' || kind === 'grand' ? 0 : 0.0035 * Math.exp(-(((Math.abs(Math.cos(a)) - 0.94) / 0.05) ** 2)) * (Math.sin(a) > 0 ? 1 : 0);
    const t = (thick + grip) * end;
    rows.push(Array.from({ length: 16 }, (_, j): V3 => {
      const b = (j / 16) * Math.PI * 2;
      const q = mid + Math.cos(b) * t;
      return [Math.cos(a) * q, Math.sin(a) * q, Math.sin(b) * t * 1.08];
    }).reverse());
  }
  add('rim', loft(rows, true));
  // Stitching round the inside of the rim
  const seam = Array.from({ length: 72 }, (_, i): V3 => { const a = a0 + 0.03 + (i / 71) * (turn - 0.06); const q = rimAt(kind, r, a) - thick * 1.0; return [Math.cos(a) * q, Math.sin(a) * q, thick * 0.25]; });
  add('stitch', tube(seam, 0.0011, 144, 5));

  /** A flat spoke from the hub to the rim: wide at the hub, slimmer outside, dished towards the dashboard. */
  const spoke = (a: number, w0: number, w1: number, finish: Finish, t = 0.006, dish = -0.02) => {
    const end = rimAt(kind, r, a) - thick * 0.5;
    const line: V3[][] = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const q = 0.03 + (end - 0.03) * k;
      const half = THREE.MathUtils.lerp(w0, w1, smoothstep(k * 1.15)) / 2;
      const z = dish * (1 - smoothstep(k));
      const edge: [number, number][] = [[-half, 0], [-half * 0.9, t / 2], [half * 0.9, t / 2], [half, 0], [half * 0.9, -t / 2], [-half * 0.9, -t / 2]];
      line.push(edge.map(([s, d]): V3 => [Math.cos(a) * q - Math.sin(a) * s, Math.sin(a) * q + Math.cos(a) * s, z + d]));
    }
    add(finish, loft(line, true).toNonIndexed());
  };
  const disc = (finish: Finish, radius: number, z: number, t: number, x = 0, y = 0) => add(finish, placed(new THREE.CylinderGeometry(radius * 0.94, radius, t, 40), [x, y, z], [Math.PI / 2, 0, 0]));

  if (kind === 'vintage') {
    for (const a of [0, Math.PI, -Math.PI / 2]) {
      spoke(a, 0.034, 0.022, 'metal', 0.003);
      for (const q of [0.075, 0.1, 0.125]) disc('dark', 0.0062, -0.0095 - 0.002 * (q < 0.1 ? 1 : 0), 0.008, Math.cos(a) * q, Math.sin(a) * q);
    }
    disc('lower', 0.036, -0.004, 0.026);
    disc('metal', 0.018, 0.0105, 0.004);
    return out;
  }
  const level = kind === 'yoke' ? 0 : kind === 'grand' ? -0.1 : 0.08;
  const side = kind === 'grand' ? 0.05 : 0.04;
  for (const a of [level, Math.PI - level]) {
    spoke(a, side + 0.022, side * 0.72, 'lower', 0.014);
    spoke(a, side * 0.55, side * 0.3, kind === 'sport' ? 'metal' : 'trim', 0.0185);
  }
  if (kind === 'sport') spoke(-Math.PI / 2, 0.046, 0.032, 'metal', 0.008);
  else if (kind === 'grand') for (const a of [-Math.PI / 2 - 0.32, -Math.PI / 2 + 0.32]) spoke(a, 0.026, 0.02, 'metal', 0.008);
  else if (kind === 'flat') for (const a of [-Math.PI / 2 - 0.2, -Math.PI / 2 + 0.2]) spoke(a, 0.03, 0.02, 'trim', 0.01);

  // Padded centre
  if (kind === 'grand' || kind === 'sport') {
    const pad = new THREE.SphereGeometry(kind === 'grand' ? 0.062 : 0.05, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2);
    pad.scale(1, 0.42, 1);
    add('lower', placed(pad, [0, 0, -0.008], [Math.PI / 2, 0, 0]));
    add('metal', placed(new THREE.TorusGeometry(kind === 'grand' ? 0.063 : 0.0505, 0.0018, 8, 56), [0, 0, -0.007]));
  } else {
    const [w, h] = kind === 'yoke' ? [0.15, 0.1] : [0.118, 0.098];
    add('lower', placed(plate(w, h, 0.03, 0.03, 0.008), [0, kind === 'yoke' ? 0 : 0.002, -0.006]));
    add('trim', placed(plate(w * 0.62, 0.012, 0.006, 0.004), [0, -h * 0.28, 0.0175]));
  }
  // Thumb controls and, on recent cars, a turning switch on either side
  if (switches) for (const sx of [-1, 1]) {
    const x = sx * r * 0.56;
    add('gloss', placed(plate(0.034, 0.026, 0.006, 0.008), [x, 0.012, 0.006]));
    for (const dy of [-0.0065, 0, 0.0065]) add('metal', placed(plate(0.02, 0.0024, 0.0011, 0.002, 0.0003), [x, 0.012 + dy, 0.0112]));
    if (kind === 'flat' || kind === 'yoke') {
      disc('metal', 0.0115, 0.01, 0.014, sx * 0.05, -0.052);
      disc('dark', 0.0075, 0.0178, 0.002, sx * 0.05, -0.052);
    }
  }
  if (kind === 'flat' || kind === 'sport') add('stitch', placed(new THREE.CylinderGeometry(thick * 1.03, thick * 1.03, 0.009, 28, 1, true).scale(1.08, 1, 1), [0, r, 0], [0, Math.PI / 2, Math.PI / 2]));
  return out.map((p) => (p.finish === 'lower' && kind !== 'grand' ? { ...p, finish: 'rim' as const } : p));
}

/** Gear paddles behind the rim. They stay on the column as the wheel turns, so they never cross the dials. */
export function paddles(kind: WheelKind, r = 0.18): Piece[] {
  return [-1, 1].map((sx) => ({ finish: kind === 'grand' ? 'metal' : 'trim', part: 'wheel', geometry: placed(plate(0.032, kind === 'grand' ? 0.058 : 0.084, 0.012, 0.004), [sx * r * 0.7, -0.004, -0.036], [0, -sx * 0.18, sx * 0.1]) }));
}
