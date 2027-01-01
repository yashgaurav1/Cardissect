import type { Rec, Vec3 } from './fleetTypes';
import { hasMechanics } from './blenderBodies';

/**
 * Slider-crank maths in the engine's own plane. Angles run from +Y toward +X (the way bank angles do),
 * so a crank pin at angle p sits at r(sin p, cos p) and a bank leaning by a points along (sin a, cos a).
 */
export function wristDistance(q: number, r: number, l: number): number {
  return r * Math.cos(q) + Math.sqrt(Math.max(0, l * l - r * r * Math.sin(q) ** 2));
}

/** Rotation about Z that points a rod (big end at local +X) from the wrist pin to the crank pin. */
export function rodAngle(crank: number, phase: number, bank: number, r: number, l: number): number {
  const pin = crank + phase + bank;
  const s = wristDistance(crank + phase, r, l);
  return Math.atan2(r * Math.cos(pin) - s * Math.cos(bank), r * Math.sin(pin) - s * Math.sin(bank));
}

const T = (Math.PI * 2) / 360;
const THROWS: Record<number, number[]> = {
  3: [0, 120, 240],
  4: [0, 90, 270, 180], // cross-plane V8
  5: [0, 144, 288, 72, 216],
  6: [0, 120, 240, 240, 120, 0],
  8: [0, 90, 270, 180, 180, 270, 90, 0],
};

/** Crank pins that bring every cylinder to the top of its stroke as the record's firing order reaches it, from the left bank's turns. */
function throwsFromOrder(order: unknown, perBank: number): number[] | null {
  const seq = String(order ?? '').split('-').map(Number);
  if (seq.length !== perBank * 2 || new Set(seq).size !== seq.length) return null;
  return Array.from({ length: perBank }, (_, k) => (720 - (seq.indexOf(k + 1) * 720) / seq.length) % 360);
}

/** A V8 that fires left, right, left, right all the way round has a flat-plane crank; a cross-plane one fires twice running on a bank. */
export function firesSideToSide(order: unknown): boolean {
  const left = String(order ?? '').split('-').map((n) => Number(n) <= 4);
  return left.length === 8 && left.every((l, i) => l !== left[(i + 1) % 8]);
}

/** Half the crank angle a valve stays open for. */
const HALF_OPEN = (125 * Math.PI) / 180;

/** How far a valve is open at a crank angle, as a share of its full lift. The cam lobes in Blender are cut to the same curve. */
export function valveOpening(crank: number, peak: number): number {
  const cycle = Math.PI * 4;
  const off = ((((crank - peak + cycle / 2) % cycle) + cycle) % cycle) - cycle / 2;
  return Math.abs(off) < HALF_OPEN ? Math.cos((off / HALF_OPEN) * (Math.PI / 2)) ** 2 : 0;
}

/** Crank pin angles along the shaft, one per cylinder in a bank. Opposite cylinders of a V share a pin. */
export function crankThrows(perBank: number, record: Rec): number[] {
  const own = hasMechanics(record.id) ? throwsFromOrder(record.engine?.firingOrder, perBank) : null;
  const flatPlane = perBank === 4 && /flat.?plane/i.test(JSON.stringify([record.engine, record.partsTree]));
  const t = own ?? (flatPlane ? [0, 180, 180, 0] : THROWS[perBank] ?? Array.from({ length: perBank }, (_, i) => (360 / perBank) * i));
  return t.map((d) => d * T);
}

/** On-screen crank speed in radians per second: slow motion that still rises with rpm (about 0.4 to 1.6 turns a second). */
export function displayCrankSpeed(rpm: number): number {
  return (0.4 + 1.2 * Math.min(1, Math.max(0, rpm) / 9000)) * Math.PI * 2;
}

/** Turns a rest rotation (Euler XYZ) by `yaw` about the vertical, for engines mounted across the car. */
export function yawEuler([x, y, z]: Vec3, yaw: number): Vec3 {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  const m = [
    [c * e, -c * f, d],
    [a * f + b * e * d, a * e - b * f * d, -b * c],
    [b * f - a * e * d, b * e + a * f * d, a * c],
  ];
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const r = [0, 1, 2].map((k) => [cy * m[0][k] + sy * m[2][k], m[1][k], -sy * m[0][k] + cy * m[2][k]]); // columns
  const m13 = Math.min(1, Math.max(-1, r[2][0]));
  const ey = Math.asin(m13);
  return Math.abs(m13) < 0.99999 ? [Math.atan2(-r[2][1], r[2][2]), ey, Math.atan2(-r[1][0], r[0][0])] : [Math.atan2(r[1][2], r[1][1]), ey, 0];
}

/** Unity-style critically damped follow: eases in and out, never overshoots. Returns the new value; `vel` is updated. */
export function smoothDamp(cur: number, target: number, vel: { v: number }, time: number, dt: number): number {
  const o = 2 / Math.max(1e-4, time);
  const x = o * dt;
  const k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel.v + o * change) * dt;
  vel.v = (vel.v - o * temp) * k;
  return target + (change + temp) * k;
}
