/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 20 (Internal Combustion Engine) - Valvetrain & Firing Order Dynamics
 * Models DOHC camshaft rotation, cam lobe lift profiles, and firing order sequencing.
 */

export interface FiringOrderEvent {
  cylinderIndex: number;
  firingAngleDeg: number;
  isFiring: boolean;
  intensity: number;
}

export interface ValvetrainLiftMetrics {
  crankAngleDeg: number;
  camAngleDeg: number;
  intakeValveLiftMM: number;
  exhaustValveLiftMM: number;
  maxLiftMM: number;
  activeValvePhase: 'Intake' | 'Exhaust' | 'Overlap' | 'Seated Closed';
}

export function getEngineFiringOrder(architecture = 'Flat-6'): number[] {
  switch (architecture) {
    case 'Flat-6':
      // Porsche 911 Flat-6 Firing Order: 1 - 6 - 2 - 4 - 3 - 5
      return [0, 5, 1, 3, 2, 4];
    case 'V8':
      // Ferrari / McLaren 180° Flat-Plane V8: 1 - 8 - 3 - 6 - 4 - 5 - 2 - 7
      return [0, 7, 2, 5, 3, 4, 1, 6];
    case 'V10':
      // Carrera GT / LFA / Huracan V10: 1 - 6 - 5 - 10 - 2 - 7 - 3 - 8 - 4 - 9
      return [0, 5, 4, 9, 1, 6, 2, 7, 3, 8];
    case 'V12':
      // Ferrari / Aston Martin 60° V12: 1 - 12 - 5 - 8 - 3 - 10 - 6 - 7 - 2 - 11 - 4 - 9
      return [0, 11, 4, 7, 2, 9, 5, 6, 1, 10, 3, 8];
    case 'W16':
    case 'V16':
      // Bugatti Chiron W16 / Tourbillon V16 (16 cylinders, firing every 45°)
      return [0, 8, 2, 10, 4, 12, 6, 14, 1, 9, 3, 11, 5, 13, 7, 15];
    default:
      // Standard V6 (Ferrari 296, Artura)
      return [0, 3, 1, 4, 2, 5];
  }
}

export function calculateCylinderFiringStates(
  crankAngleDeg: number,
  cylinderCount = 6,
  architecture = 'Flat-6'
): FiringOrderEvent[] {
  const normCrank = ((crankAngleDeg % 720) + 720) % 720;
  const firingInterval = 720 / cylinderCount;
  const firingOrder = getEngineFiringOrder(architecture);

  return firingOrder.map((cylIdx, orderPos) => {
    // Each cylinder fires at: orderPos * firingInterval
    const targetFiringAngle = orderPos * firingInterval;
    // Calculate angular distance to target firing angle in 720° cycle
    let delta = normCrank - targetFiringAngle;
    if (delta < -360) delta += 720;
    if (delta > 360) delta -= 720;

    // Firing flash window: starts at ignition spark (~15° before TDC, i.e., -15°) and lasts until ~35° ATDC (50° window)
    const isFiring = delta >= -15 && delta <= 35;
    let intensity = 0;
    if (isFiring) {
      // Gaussian-shaped flame flash peaking at ~10° ATDC
      const peakDist = Math.abs(delta - 10);
      intensity = Math.max(0, 1.0 - peakDist / 25);
    }

    return {
      cylinderIndex: cylIdx,
      firingAngleDeg: targetFiringAngle,
      isFiring,
      intensity: Number(intensity.toFixed(3)),
    };
  });
}

export function calculateValvetrainLift(
  crankAngleDeg: number,
  maxLiftMM = 12.5,
  intakeOpenDeg = 345, // Opens 15° BTDC on exhaust stroke
  intakeCloseDeg = 600, // Closes 60° ABDC on compression stroke
  exhaustOpenDeg = 135, // Opens 45° BBDC on power stroke
  exhaustCloseDeg = 375 // Closes 15° ATDC on intake stroke
): ValvetrainLiftMetrics {
  const normCrank = ((crankAngleDeg % 720) + 720) % 720;
  const camAngleDeg = Number(((normCrank / 2) % 360).toFixed(1));

  // Intake valve lift calculation
  let intakeLift = 0;
  if (normCrank >= intakeOpenDeg && normCrank <= intakeCloseDeg) {
    const duration = intakeCloseDeg - intakeOpenDeg;
    const progress = (normCrank - intakeOpenDeg) / duration;
    // Sinusoidal cam lobe lift curve
    intakeLift = maxLiftMM * Math.sin(progress * Math.PI);
  }

  // Exhaust valve lift calculation
  let exhaustLift = 0;
  if (normCrank >= exhaustOpenDeg && normCrank <= exhaustCloseDeg) {
    const duration = exhaustCloseDeg - exhaustOpenDeg;
    const progress = (normCrank - exhaustOpenDeg) / duration;
    exhaustLift = maxLiftMM * Math.sin(progress * Math.PI);
  }

  const intakeValveLiftMM = Number(Math.max(0, intakeLift).toFixed(2));
  const exhaustValveLiftMM = Number(Math.max(0, exhaustLift).toFixed(2));

  let activeValvePhase: 'Intake' | 'Exhaust' | 'Overlap' | 'Seated Closed' = 'Seated Closed';
  if (intakeValveLiftMM > 0.5 && exhaustValveLiftMM > 0.5) {
    activeValvePhase = 'Overlap';
  } else if (intakeValveLiftMM > 0.5) {
    activeValvePhase = 'Intake';
  } else if (exhaustValveLiftMM > 0.5) {
    activeValvePhase = 'Exhaust';
  }

  return {
    crankAngleDeg: normCrank,
    camAngleDeg,
    intakeValveLiftMM,
    exhaustValveLiftMM,
    maxLiftMM,
    activeValvePhase,
  };
}
