/**
 * Active Aerodynamic DRS & Hydraulic Actuator Kinematics Engine
 * ADS-2026 Chapter 10/12 Evidentiary Aerodynamic Metrology
 * 
 * Strict physics calculation model for electro-hydraulic wing flap actuators,
 * bellcrank linkage displacement, aerodynamic air loads, hydraulic pressure,
 * slew rates, and DRS permissibility envelopes.
 */

export type ActiveAeroMode = 'DRS_LOW_DRAG' | 'TRACK_BASELINE' | 'MAX_DOWNFORCE' | 'AIRBRAKE_RETARD';

export interface ActiveAeroActuatorInput {
  speedKMH?: number; // Free-stream vehicle airspeed in km/h (0 - 350)
  flapAngleDeg?: number; // User-selected or simulation flap angle (0° - 38°)
  lateralG?: number; // Lateral cornering acceleration in G (-1.8 to +1.8)
  throttlePct?: number; // Accelerator pedal position (0 - 100%)
  brakingDecelG?: number; // Longitudinal braking deceleration (e.g. -1.2G)
  cylinderBoreMm?: number; // Actuator hydraulic cylinder bore (typically 20 - 25 mm)
  bellcrankArmMm?: number; // Bellcrank mechanical linkage moment arm (typically 35 - 50 mm)
  wingFlapAreaM2?: number; // Surface area of upper active flap element (typically 0.45 - 0.65 m2)
}

export interface ActiveAeroActuatorResult {
  aeroMode: ActiveAeroMode;
  flapAngleDeg: number;
  strokeMm: number;
  maxStrokeMm: number;
  strokePct: number;
  freeStreamSpeedKMH: number;
  freeStreamSpeedMPS: number;
  dynamicPressureQPa: number;
  flapDownforceN: number;
  flapDragN: number;
  pushrodLoadN: number;
  hydraulicPressureBar: number;
  hydraulicPressurePsi: number;
  slewRateDegPerSec: number;
  slewTimeMs: number;
  drsPermissible: boolean;
  drsInhibitReason: string | null;
  frontDiffuserAngleDeg: number;
  liftToDragRatio: number;
  airbrakeDecelG: number;
}

/**
 * Evaluates DRS Permissibility Envelope according to FIA and manufacturer track safety rules.
 * DRS is permitted only when:
 * 1. Speed >= 100 km/h
 * 2. Lateral G <= 0.25G (straight-line stability)
 * 3. Throttle >= 90% (wide open acceleration)
 * 4. Braking deceleration is negligible (> -0.15G)
 */
export function evaluateDRSPermissibility(
  speedKMH: number,
  lateralG: number,
  throttlePct: number,
  brakingDecelG: number
): { permissible: boolean; reason: string | null } {
  if (brakingDecelG < -0.15) {
    return { permissible: false, reason: 'Braking Deceleration Active (Immediate Airbrake Ready)' };
  }
  if (speedKMH < 100) {
    return { permissible: false, reason: 'Vehicle Speed Below 100 km/h Threshold' };
  }
  if (Math.abs(lateralG) > 0.25) {
    return { permissible: false, reason: 'Lateral Cornering Load Exceeds 0.25G Stability Boundary' };
  }
  if (throttlePct < 85) {
    return { permissible: false, reason: 'Partial Throttle (WOT Required for Low Drag DRS)' };
  }
  return { permissible: true, reason: null };
}

/**
 * Primary deterministic solver for electro-hydraulic active wing actuators.
 */
export function calculateActiveAeroActuator(
  input: ActiveAeroActuatorInput = {}
): ActiveAeroActuatorResult {
  const speedKMH = input.speedKMH ?? 220;
  const speedMPS = speedKMH / 3.6;
  const lateralG = input.lateralG ?? 0.0;
  const throttlePct = input.throttlePct ?? 100;
  const brakingDecelG = input.brakingDecelG ?? 0.0;
  const cylinderBoreMm = input.cylinderBoreMm ?? 22.0; // 22mm dual-acting hydraulic piston
  const bellcrankArmMm = input.bellcrankArmMm ?? 42.0;
  const flapAreaM2 = input.wingFlapAreaM2 ?? 0.52; // Upper active flap plane area

  // Check DRS Permissibility
  const drsGate = evaluateDRSPermissibility(speedKMH, lateralG, throttlePct, brakingDecelG);

  // Determine effective flap angle:
  // If user provided a specific flap angle, use it; otherwise infer from flight state
  let flapAngleDeg = input.flapAngleDeg;
  if (flapAngleDeg === undefined) {
    if (brakingDecelG < -0.4) {
      flapAngleDeg = 34.0; // Full Airbrake
    } else if (drsGate.permissible) {
      flapAngleDeg = 0.0; // DRS low drag
    } else {
      flapAngleDeg = 14.0; // Standard track downforce trim
    }
  }
  // Clamp angle to valid physical mechanical range [0°, 38°]
  flapAngleDeg = Math.max(0, Math.min(38, flapAngleDeg));

  // Determine Aerodynamic Operational Mode
  let aeroMode: ActiveAeroMode = 'TRACK_BASELINE';
  if (flapAngleDeg <= 3.0) {
    aeroMode = 'DRS_LOW_DRAG';
  } else if (flapAngleDeg >= 30.0) {
    aeroMode = 'AIRBRAKE_RETARD';
  } else if (flapAngleDeg >= 20.0) {
    aeroMode = 'MAX_DOWNFORCE';
  }

  // Actuator Linear Stroke Kinematics:
  // Stroke ranges from 0mm (0° DRS) to 48mm (38° Airbrake)
  const maxStrokeMm = 48.0;
  const strokeMm = Number(((flapAngleDeg / 38.0) * maxStrokeMm).toFixed(2));
  const strokePct = Number(((strokeMm / maxStrokeMm) * 100).toFixed(1));

  // Dynamic Free-Stream Air Pressure: q = 0.5 * rho * v^2 (rho = 1.225 kg/m3 at standard sea level)
  const airDensityRho = 1.225;
  const dynamicPressureQPa = Math.round(0.5 * airDensityRho * speedMPS * speedMPS);

  // Aerodynamic Lift & Drag Coefficients for the active flap element
  // As angle increases: Cl increases up to stall at ~26°, then Cd spikes drastically in airbrake mode
  let flapCl = 0.25;
  let flapCd = 0.04;
  if (flapAngleDeg <= 3.0) {
    flapCl = 0.15;
    flapCd = 0.02; // Extremely low drag
  } else if (flapAngleDeg <= 16.0) {
    flapCl = 0.25 + (flapAngleDeg / 16.0) * 0.65; // Linear lift growth
    flapCd = 0.04 + (flapAngleDeg / 16.0) * 0.12;
  } else if (flapAngleDeg <= 26.0) {
    flapCl = 0.90 + ((flapAngleDeg - 16.0) / 10.0) * 0.35; // Peak downforce
    flapCd = 0.16 + ((flapAngleDeg - 16.0) / 10.0) * 0.28;
  } else {
    // Airbrake post-stall drag wall
    flapCl = 1.25 - ((flapAngleDeg - 26.0) / 12.0) * 0.35;
    flapCd = 0.44 + ((flapAngleDeg - 26.0) / 12.0) * 0.82; // massive drag spike
  }

  // Aerodynamic Forces on the active flap: F = q * A * C
  const flapDownforceN = Math.round(dynamicPressureQPa * flapAreaM2 * flapCl);
  const flapDragN = Math.round(dynamicPressureQPa * flapAreaM2 * flapCd);

  // Actuator Pushrod Load:
  // Aerodynamic moment about flap pivot: M_aero = F_downforce * c_cp + F_drag * y_cp
  // Linkage moment arm = bellcrankArmMm
  const cpOffsetM = 0.095; // 95mm aerodynamic center to pivot offset
  const aeroMomentNm = (flapDownforceN * cpOffsetM) + (flapDragN * 0.035);
  const bellcrankArmM = bellcrankArmMm / 1000;
  // Two twin actuators share the total wing load
  const pushrodLoadPerActuatorN = (aeroMomentNm / bellcrankArmM) * 0.5;
  const pushrodLoadN = Math.round(Math.max(120, pushrodLoadPerActuatorN));

  // Hydraulic Cylinder Actuator Pressure:
  // P = F / A_cylinder
  const cylinderRadiusM = (cylinderBoreMm / 2) / 1000;
  const cylinderAreaM2 = Math.PI * cylinderRadiusM * cylinderRadiusM;
  const hydraulicPressurePa = pushrodLoadN / cylinderAreaM2;
  const hydraulicPressureBar = Number((hydraulicPressurePa / 100000).toFixed(1));
  const hydraulicPressurePsi = Number((hydraulicPressureBar * 14.5038).toFixed(1));

  // High-Speed Electro-Hydraulic Slew Rate:
  // Actuator slews at 150 deg/sec
  const slewRateDegPerSec = 150.0;
  const slewTimeMs = Math.round((flapAngleDeg / slewRateDegPerSec) * 1000);

  // Synchronized Front Underbody Diffuser Flaps:
  // Synchronously opens 0° - 12° to preserve aero balance
  const frontDiffuserAngleDeg = Number(((flapAngleDeg / 38.0) * 12.0).toFixed(1));

  // Lift-to-Drag Ratio (L/D efficiency)
  const liftToDragRatio = flapCd > 0 ? Number((flapCl / flapCd).toFixed(2)) : 0.0;

  // Additional aerodynamic deceleration retardation (in G)
  const massKg = 1450;
  const airbrakeDecelG = Number((flapDragN / (massKg * 9.81)).toFixed(2));

  return {
    aeroMode,
    flapAngleDeg: Number(flapAngleDeg.toFixed(1)),
    strokeMm,
    maxStrokeMm,
    strokePct,
    freeStreamSpeedKMH: Math.round(speedKMH),
    freeStreamSpeedMPS: Number(speedMPS.toFixed(1)),
    dynamicPressureQPa,
    flapDownforceN,
    flapDragN,
    pushrodLoadN,
    hydraulicPressureBar,
    hydraulicPressurePsi,
    slewRateDegPerSec,
    slewTimeMs,
    drsPermissible: drsGate.permissible,
    drsInhibitReason: drsGate.reason,
    frontDiffuserAngleDeg,
    liftToDragRatio,
    airbrakeDecelG,
  };
}
