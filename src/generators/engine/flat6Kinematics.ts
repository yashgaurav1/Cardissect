import { firingPhases, pistonPinDistance, rodAngle } from '../engineKinematics';

/**
 * Pure 4-stroke flat-6 kinematic helpers for the Porsche 911 GT3 RS (992) 20.glb system.
 * Uses the published firing order 1-6-2-4-3-5 and the generator's bore/stroke/rod dimensions.
 * Clearly labelled as an educational kinematic demonstration (not a manufacturer dynamic FEA sim).
 */
export const FLAT6_FIRING_ORDER = [1, 6, 2, 4, 3, 5];
export const FLAT6_PHASES_DEG = firingPhases(FLAT6_FIRING_ORDER);
export const FLAT6_STROKE_M = 0.0815;
export const FLAT6_THROW_R = FLAT6_STROKE_M / 2;
export const FLAT6_ROD_LEN = 0.130;
export const FLAT6_VALVE_MAX_LIFT_M = 0.0115;

export interface CylinderPose {
  /** Radial displacement along the cylinder bank axis from TDC (<= 0, toward crank) in metres. */
  pistonTravelM: number;
  /** Crankpin position relative to crank axis in the bank's local XY plane (x outward along bank). */
  crankPinOutwardM: number;
  /** Crankpin vertical coordinate in metres (y = throwR * sin(alpha)). */
  crankPinYM: number;
  /** Wrist pin radial distance from crank axis in metres (x = crankPinOutward + sqrt(L^2 - y^2)). */
  wristPinOutwardM: number;
  /** Connecting rod swing angle around Z in radians relative to horizontal TDC. */
  rodSwingRad: number;
  /** Intake valve lift in metres (0 = seated, >0 = open into chamber). */
  intakeLiftM: number;
  /** Exhaust valve lift in metres (0 = seated, >0 = open into chamber). */
  exhaustLiftM: number;
}

/** Smooth cosine-squared cam lobe lift inside [startDeg, endDeg) over a 720-degree 4-stroke cycle. */
export function camLobeLift(cycleDeg: number, startDeg: number, endDeg: number, maxLift = FLAT6_VALVE_MAX_LIFT_M): number {
  const c = ((cycleDeg % 720) + 720) % 720;
  const span = endDeg - startDeg;
  if (span <= 0) return 0;
  const rel = ((c - startDeg) % 720 + 720) % 720;
  if (rel > span) return 0;
  const s = Math.sin((rel / span) * Math.PI);
  return maxLift * s * s;
}

/** Evaluates slider-crank + 4-stroke cam lift for cylinder 1..6 at crank angle `crankDeg` (0..720). */
export function evaluateFlat6Cylinder(cyl: number, crankDeg: number): CylinderPose {
  const phaseDeg = FLAT6_PHASES_DEG[cyl] ?? 0;
  // Cycle angle measured from firing TDC (0° = firing TDC, 180° = BDC power, 360° = TDC overlap, 540° = BDC intake)
  const cycleDeg = ((crankDeg - phaseDeg) % 720 + 720) % 720;
  const alphaRad = (cycleDeg * Math.PI) / 180;
  const restPin = FLAT6_THROW_R + FLAT6_ROD_LEN;
  const crankPinOutwardM = FLAT6_THROW_R * Math.cos(alphaRad);
  const crankPinYM = FLAT6_THROW_R * Math.sin(alphaRad);
  const wristPinOutwardM = pistonPinDistance(alphaRad, FLAT6_THROW_R, FLAT6_ROD_LEN);
  // Rest geometry in 20.glb sits cleanly at TDC (strokeM/2 + rodLengthM), so piston travels inward [0, -stroke].
  const pistonTravelM = wristPinOutwardM - restPin;
  const rodSwingRad = rodAngle(alphaRad, FLAT6_THROW_R, FLAT6_ROD_LEN);

  // Realistic 4-stroke valve windows with slight overlap near TDC (360°)
  const exhaustLiftM = camLobeLift(cycleDeg, 155, 385);
  const intakeLiftM = camLobeLift(cycleDeg, 345, 575);

  return {
    pistonTravelM,
    crankPinOutwardM,
    crankPinYM,
    wristPinOutwardM,
    rodSwingRad,
    intakeLiftM,
    exhaustLiftM,
  };
}
