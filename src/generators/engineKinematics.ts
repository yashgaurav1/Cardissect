/**
 * Pure kinematics for the procedural engine. No three.js, so it is unit-tested directly.
 * Angles in degrees unless noted; lengths in metres.
 */

/** L3 motion is shown slowed down so individual strokes are readable. */
export const DISPLAY_TIME_SCALE = 1 / 60;

/** Distance from crank axis to gudgeon pin for crank angle `alphaRad` from top dead centre. */
export function pistonPinDistance(alphaRad: number, crankRadius: number, rodLength: number): number {
  const s = crankRadius * Math.sin(alphaRad);
  return crankRadius * Math.cos(alphaRad) + Math.sqrt(rodLength * rodLength - s * s);
}

/** Piston travel below TDC (0 at TDC, 2r at BDC). */
export function pistonDrop(alphaRad: number, crankRadius: number, rodLength: number): number {
  return crankRadius + rodLength - pistonPinDistance(alphaRad, crankRadius, rodLength);
}

/** Rod angle from the cylinder axis (radians) for crank angle `alphaRad`. */
export function rodAngle(alphaRad: number, crankRadius: number, rodLength: number): number {
  return Math.asin((crankRadius * Math.sin(alphaRad)) / rodLength);
}

/** Parse "1-6-2-4-3-5" into [1, 6, 2, 4, 3, 5]. */
export function parseFiringOrder(order: string | null | undefined): number[] | null {
  if (!order) return null;
  const nums = order.split(/[^0-9]+/).filter(Boolean).map(Number);
  return nums.length > 0 ? nums : null;
}

/**
 * Four-stroke phase of each cylinder (1-based keys): the crank angle, within 0..720,
 * at which that cylinder reaches firing TDC. Cylinders fire evenly in firing-order sequence.
 */
export function firingPhases(firingOrder: number[]): Record<number, number> {
  const interval = 720 / firingOrder.length;
  const out: Record<number, number> = {};
  firingOrder.forEach((cyl, i) => (out[cyl] = i * interval));
  return out;
}

/** Crank angle advance for an engine speed over a frame, at the display time scale. */
export function advanceCrank(prevDeg: number, rpm: number, dtSeconds: number, timeScale = DISPLAY_TIME_SCALE): number {
  return (prevDeg + rpm * 6 * dtSeconds * timeScale) % 720;
}

/** Output shaft speed for an engine speed through a gear ratio and final drive. */
export function shaftRpm(engineRpm: number, gearRatio: number, finalDrive = 1): number {
  if (gearRatio <= 0 || finalDrive <= 0) return 0;
  return engineRpm / gearRatio / finalDrive;
}
