/**
 * Brake Caliper Hydraulic Line Pressure & Multi-Piston Clamping Kinematics
 * ADS-2026 Chapter 40/42 Evidentiary Braking Metrology
 * 
 * Strict physics calculation engine for master cylinder hydraulic amplification,
 * differential multi-piston caliper clamping force, pad friction dynamics,
 * and high-temperature hydraulic fluid vapor lock margins.
 */

export interface CaliperPistonSpec {
  diametersMm: number[]; // Leading, center, trailing piston diameters (mm)
  countPerCaliper: number;
}

export interface BrakeHydraulicsInput {
  pedalForceN?: number; // Driver foot effort (0 - 800 N)
  pedalRatio?: number; // Mechanical pedal leverage ratio (e.g. 4.8:1)
  boosterRatio?: number; // Electro-mechanical / vacuum booster amplification (e.g. 4.0:1)
  masterCylinderDiamMm?: number; // Master cylinder bore diameter (typically 25.4 - 27.0 mm)
  frontPistons?: number[]; // Front caliper piston diameters in mm (e.g. [30, 34, 38] for 6-piston monobloc)
  rearPistons?: number[]; // Rear caliper piston diameters in mm (e.g. [30, 32] for 4-piston monobloc)
  frontRotorDiamMm?: number; // Front disc diameter (e.g. 408 mm for PCCB)
  rearRotorDiamMm?: number; // Rear disc diameter (e.g. 380 mm for PCCB)
  brakeBiasFrontRatio?: number; // Front brake hydraulic bias (0.50 - 0.75, default 0.62)
  rotorTempC?: number; // Current rotor temperature in °C
  fluidTempC?: number; // Brake fluid temperature in °C
  dryBoilingPointC?: number; // Fluid dry boiling point (e.g. 310°C for Castrol SRF / Brembo HTC 64T)
  decelG?: number; // Longitudinal deceleration in G (e.g. -1.45G for GT3 RS threshold braking)
}

export interface BrakeHydraulicsResult {
  pedalForceN: number;
  boostedPedalForceN: number;
  masterLinePressureBar: number;
  masterLinePressurePsi: number;
  frontLinePressureBar: number;
  rearLinePressureBar: number;
  frontTotalPistonAreaCm2: number;
  rearTotalPistonAreaCm2: number;
  frontClampingForceKN: number;
  rearClampingForceKN: number;
  padFrictionMu: number;
  frontBrakingTorqueNm: number;
  rearBrakingTorqueNm: number;
  totalBrakingTorqueNm: number;
  brakeBiasFrontPct: number;
  pistonStrokeDisplacementMm: number;
  fluidBoilingMarginC: number;
  fluidStatus: 'Optimal Safety Margin' | 'Thermal Stress' | 'Vapor Lock Risk';
  padStatus: 'Cold Pad Under-Temperature' | 'Optimal Track Operating Window' | 'Thermal Fade Inception';
}

/**
 * Calculates dynamic pad friction coefficient mu as a function of rotor temperature
 * based on high-performance carbon-ceramic / sintered track compound curves.
 */
export function calculatePadFrictionMu(rotorTempC: number): number {
  if (rotorTempC < 120) {
    // Cold pad friction: 0.36 - 0.42
    return Number((0.36 + (rotorTempC / 120) * 0.08).toFixed(3));
  } else if (rotorTempC <= 650) {
    // Optimal track operating plateau: 0.44 - 0.52
    const factor = Math.sin(((rotorTempC - 120) / (650 - 120)) * Math.PI);
    return Number((0.44 + factor * 0.07).toFixed(3));
  } else {
    // Thermal fade zone: decay from 0.50 down to 0.26 at extreme temps (> 850°C)
    const decay = Math.min(1.0, (rotorTempC - 650) / 250);
    return Number(Math.max(0.24, 0.48 - decay * 0.22).toFixed(3));
  }
}

/**
 * Calculates total piston area for a multi-piston caliper (both sides of rotor).
 * In an opposed-piston monobloc caliper, total clamping area per caliper = 2 * sum(pi/4 * d^2)
 */
export function calculateCaliperPistonAreaCm2(pistonDiametersMm: number[]): number {
  const singleSideAreaMm2 = pistonDiametersMm.reduce((acc, d) => acc + (Math.PI / 4) * d * d, 0);
  // Both sides of monobloc caliper clamp equally against rotor
  const totalAreaMm2 = singleSideAreaMm2 * 2;
  return Number((totalAreaMm2 / 100).toFixed(2)); // convert mm2 to cm2
}

/**
 * Primary deterministic brake hydraulic line pressure and caliper clamping solver.
 */
export function calculateBrakeHydraulicClamping(
  input: BrakeHydraulicsInput
): BrakeHydraulicsResult {
  const pedalRatio = input.pedalRatio ?? 4.8;
  const boosterRatio = input.boosterRatio ?? 4.2;
  const masterDiamMm = input.masterCylinderDiamMm ?? 25.4;
  const frontPistons = input.frontPistons ?? [30, 34, 38]; // 6-piston monobloc (3 per side)
  const rearPistons = input.rearPistons ?? [30, 32]; // 4-piston monobloc (2 per side)
  const frontRotorDiamMm = input.frontRotorDiamMm ?? 408;
  const rearRotorDiamMm = input.rearRotorDiamMm ?? 380;
  const biasFrontRatio = input.brakeBiasFrontRatio ?? 0.625;
  const rotorTempC = input.rotorTempC ?? 420;
  const fluidTempC = input.fluidTempC ?? 145;
  const dryBoilingPointC = input.dryBoilingPointC ?? 310;

  // Determine effective pedal force from input or longitudinal deceleration (G)
  let pedalForceN = input.pedalForceN ?? 0;
  if (input.pedalForceN === undefined && input.decelG !== undefined) {
    const absG = Math.max(0, -input.decelG);
    // 0 to 1.5G deceleration maps realistically to 0 to 650N driver pedal force
    pedalForceN = Math.min(750, absG * 430);
  }

  // Boosted pedal pushrod force entering master cylinder
  const boostedPedalForceN = pedalForceN * pedalRatio * boosterRatio;

  // Master cylinder piston area: A_mc = pi/4 * d_mc^2 (in m^2)
  const masterDiamM = masterDiamMm / 1000;
  const masterAreaM2 = (Math.PI / 4) * masterDiamM * masterDiamM;

  // Master hydraulic line pressure: P = F / A (in Pa -> bar)
  // 1 bar = 100,000 Pa
  const masterLinePressurePa = masterAreaM2 > 0 ? boostedPedalForceN / masterAreaM2 : 0;
  const masterLinePressureBar = Number((masterLinePressurePa / 100000).toFixed(1));
  const masterLinePressurePsi = Number((masterLinePressureBar * 14.5038).toFixed(1));

  // Front & Rear circuit split based on brake bias valve
  // Total pressure is split such that P_front = P_master * 2 * biasFrontRatio, etc.
  const frontLinePressureBar = Number((masterLinePressureBar * biasFrontRatio * 1.6).toFixed(1));
  const rearLinePressureBar = Number((masterLinePressureBar * (1 - biasFrontRatio) * 1.6).toFixed(1));

  // Caliper Piston Areas (cm2)
  const frontTotalPistonAreaCm2 = calculateCaliperPistonAreaCm2(frontPistons);
  const rearTotalPistonAreaCm2 = calculateCaliperPistonAreaCm2(rearPistons);

  // Clamping force per caliper:
  // F_clamp = P_line (Pa) * Area_single_side (m^2)
  // Note: For opposed-piston calipers, clamping force is pressure * single-side area
  const frontSingleSideAreaM2 = (frontTotalPistonAreaCm2 * 0.5) / 10000;
  const rearSingleSideAreaM2 = (rearTotalPistonAreaCm2 * 0.5) / 10000;

  const frontClampingForceN = (frontLinePressureBar * 100000) * frontSingleSideAreaM2;
  const rearClampingForceN = (rearLinePressureBar * 100000) * rearSingleSideAreaM2;

  const frontClampingForceKN = Number((frontClampingForceN / 1000).toFixed(2));
  const rearClampingForceKN = Number((rearClampingForceN / 1000).toFixed(2));

  // Pad friction coefficient
  const padFrictionMu = calculatePadFrictionMu(rotorTempC);

  // Effective rotor radius: r_eff approx 0.82 * (D_outer / 2)
  const frontReffM = (frontRotorDiamMm / 2000) * 0.82;
  const rearReffM = (rearRotorDiamMm / 2000) * 0.82;

  // Braking torque per axle: T = 2 * mu * F_clamp * r_eff * 2_calipers
  const frontBrakingTorqueNm = Number((2 * padFrictionMu * frontClampingForceN * frontReffM * 2).toFixed(0));
  const rearBrakingTorqueNm = Number((2 * padFrictionMu * rearClampingForceN * rearReffM * 2).toFixed(0));
  const totalBrakingTorqueNm = frontBrakingTorqueNm + rearBrakingTorqueNm;

  // Piston stroke displacement under line pressure (pad compression & fluid displacement)
  // Elastic pad compliance is approx 0.012 mm per bar of line pressure
  const pistonStrokeDisplacementMm = Number((Math.min(2.8, (masterLinePressureBar * 0.015))).toFixed(2));

  // Fluid boiling safety margin
  const fluidBoilingMarginC = Math.max(0, dryBoilingPointC - fluidTempC);
  let fluidStatus: BrakeHydraulicsResult['fluidStatus'] = 'Optimal Safety Margin';
  if (fluidBoilingMarginC < 40) {
    fluidStatus = 'Vapor Lock Risk';
  } else if (fluidBoilingMarginC < 90) {
    fluidStatus = 'Thermal Stress';
  }

  // Pad status
  let padStatus: BrakeHydraulicsResult['padStatus'] = 'Optimal Track Operating Window';
  if (rotorTempC < 120) {
    padStatus = 'Cold Pad Under-Temperature';
  } else if (rotorTempC > 680) {
    padStatus = 'Thermal Fade Inception';
  }

  return {
    pedalForceN: Number(pedalForceN.toFixed(1)),
    boostedPedalForceN: Number(boostedPedalForceN.toFixed(1)),
    masterLinePressureBar,
    masterLinePressurePsi,
    frontLinePressureBar,
    rearLinePressureBar,
    frontTotalPistonAreaCm2,
    rearTotalPistonAreaCm2,
    frontClampingForceKN,
    rearClampingForceKN,
    padFrictionMu,
    frontBrakingTorqueNm,
    rearBrakingTorqueNm,
    totalBrakingTorqueNm,
    brakeBiasFrontPct: Number((biasFrontRatio * 100).toFixed(1)),
    pistonStrokeDisplacementMm,
    fluidBoilingMarginC: Number(fluidBoilingMarginC.toFixed(0)),
    fluidStatus,
    padStatus,
  };
}
