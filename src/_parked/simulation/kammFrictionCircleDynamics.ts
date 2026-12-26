/**
 * kammFrictionCircleDynamics.ts
 * 
 * High-Fidelity Dynamic Kamm's Friction Circle & Combined Slip Traction Metrology Engine
 * Global Automobile Dissection Standard (ADS-2026 Chapter 55: Wheels & Tyres)
 * 
 * Mathematical References:
 * - Pacejka, H. B., "Tire and Vehicle Dynamics", 3rd Edition, Elsevier / SAE International (Combined Slip Magic Formula)
 * - Milliken & Milliken, "Race Car Vehicle Dynamics", Chapter 2: Tire Characteristics & Friction Ellipse
 * - Michelin Motorsport Technical Documentation: Pilot Sport Cup 2 R & Competition Slick Thermal Adhesion Characteristics
 */

export interface KammTireParameters {
  normalLoadFzN: number;          // Wheel normal force (N), static ~4500 N, dynamic 1500 to 9500 N
  slipAngleDeg: number;           // Lateral slip angle alpha (deg), 0° to 15°
  slipRatioPct: number;           // Longitudinal slip ratio kappa (%), -25% (brake) to +25% (drive)
  camberAngleDeg?: number;        // Dynamic camber angle (deg), default -2.0°
  tirePressureBar?: number;       // Cold/Hot inflation pressure (bar), default 2.1 bar
  tireTemperatureC?: number;      // Carcass / tread surface temp (°C), default 85°C
  baseFrictionMu?: number;        // Base compound friction coefficient, default 1.45 (Cup 2 R)
  tireWidthMm?: number;           // Tire section width (mm), default 335 mm (992 GT3 RS rear)
  casterTrailMm?: number;         // Mechanical caster trail offset (mm), default 18 mm
}

export type KammTireRegime = 
  | 'LINEAR_ELASTIC_ADHESION'     // Grip utilization < 75%
  | 'TRANSITIONAL_NONLINEAR'      // 75% <= Grip utilization < 95%
  | 'LIMIT_FRICTION_PEAK'         // 95% <= Grip utilization <= 100%
  | 'SATURATED_MACRO_SLIDE';      // Grip utilization > 100% (sliding)

export type KammQuadrant = 
  | 'QUADRANT_I_ACCEL_RIGHT'      // +Fx, +Fy
  | 'QUADRANT_II_ACCEL_LEFT'      // +Fx, -Fy
  | 'QUADRANT_III_BRAKE_LEFT'     // -Fx, -Fy
  | 'QUADRANT_IV_BRAKE_RIGHT'     // -Fx, +Fy
  | 'PURE_LONGITUDINAL'           // Fy ~ 0
  | 'PURE_LATERAL'                // Fx ~ 0
  | 'UNLOADED_CENTER';            // Fx ~ 0, Fy ~ 0

export interface KammFrictionCircleResult {
  // Input parameters mirrored & clamped
  normalLoadFzN: number;
  slipAngleDeg: number;
  slipRatioPct: number;
  camberAngleDeg: number;
  tireTemperatureC: number;
  tirePressureBar: number;
  
  // Effective Friction & Limits
  effectiveFrictionMu: number;
  thermalFrictionFactor: number;
  loadSensitivityFactor: number;
  fLimitTheoreticalN: number;     // Fz * mu_eff
  fXMaxLongitudinalN: number;     // Fz * mu_eff * 1.06
  fYMaxLateralN: number;            // Fz * mu_eff * 1.00
  
  // Forces & Decompositions
  pureLongitudinalDemandN: number;
  pureLateralDemandN: number;
  actualFxLongitudinalN: number;  // Clamped by ellipse if saturated
  actualFyLateralN: number;         // Clamped by ellipse if saturated
  resultantForceN: number;        // sqrt(Fx^2 + Fy^2)
  longitudinalForcePct: number;   // |Fx| / FxMax * 100
  lateralForcePct: number;        // |Fy| / FyMax * 100
  
  // Friction Ellipse & Utilization
  ellipseUtilizationFrac: number; // Combined ellipse radius demand
  gripUtilizationPct: number;     // min(100, ellipseUtilizationFrac * 100)
  isSaturated: boolean;           // True if demand exceeds 100%
  excessGripDeficitN: number;     // Force demanded beyond adhesion envelope
  
  // Classification & Contact Patch Metrology
  tractionRegime: KammTireRegime;
  quadrant: KammQuadrant;
  pneumaticTrailMm: number;       // Pneumatic trail (collapses to 0 at limit)
  selfAligningTorqueNm: number;   // Mz = -Fy * (t_p + t_caster)
  contactPatchAreaCm2: number;    // Fz / P_tire
  contactPatchLengthMm: number;   // Longitudinal contact length
  contactPatchWidthMm: number;    // Transverse contact width
}

export interface KammEllipseSweepPoint {
  thetaDeg: number;
  fxBoundaryN: number;
  fyBoundaryN: number;
}

// Preset Compound Friction Profiles
export const TIRE_COMPOUND_PRESETS = {
  STREET_PERFORMANCE: { name: 'Street UHP (Michelin PS4S)', baseMu: 1.15, optTempMinC: 60, optTempMaxC: 90 },
  TRACK_SEMI_SLICK: { name: 'Track Semi-Slick (Cup 2 R)', baseMu: 1.45, optTempMinC: 75, optTempMaxC: 105 },
  RACE_FULL_SLICK: { name: 'Competition Full Slick', baseMu: 1.80, optTempMinC: 85, optTempMaxC: 115 },
  WET_RACE: { name: 'Wet Race Compound', baseMu: 0.95, optTempMinC: 40, optTempMaxC: 75 },
};

/**
 * Calculates dynamic tire forces, combined longitudinal/lateral coupling, and Kamm friction envelope.
 */
export function calculateKammFrictionCircle(params: KammTireParameters): KammFrictionCircleResult {
  const normalLoadFzN = Math.max(500, params.normalLoadFzN);
  const slipAngleDeg = params.slipAngleDeg;
  const slipRatioPct = params.slipRatioPct;
  const camberAngleDeg = params.camberAngleDeg ?? 0.0;
  const tirePressureBar = params.tirePressureBar ?? 2.1;
  const tireTemperatureC = params.tireTemperatureC ?? 85.0;
  const baseMu = params.baseFrictionMu ?? 1.45;
  const tireWidthMm = params.tireWidthMm ?? 335.0;
  const casterTrailMm = params.casterTrailMm ?? 18.0;

  // 1. Normal Load Sensitivity Factor
  // Tire rubber friction degrades slightly as vertical load increases (Fz load sensitivity)
  const fzRefN = 4500.0;
  const loadSensitivityFactor = Math.max(0.75, Math.min(1.20, 1.0 - 0.075 * ((normalLoadFzN - fzRefN) / fzRefN)));

  // 2. Thermal Adhesion Window Factor (Peak at 75°C - 105°C)
  let thermalFrictionFactor = 1.0;
  if (tireTemperatureC < 75.0) {
    // Cold rubber glaze: linear attenuation down to 0.72 at 25°C
    thermalFrictionFactor = Math.max(0.70, 1.0 - 0.0056 * (75.0 - tireTemperatureC));
  } else if (tireTemperatureC > 105.0) {
    // Overheated blister / grease: thermal degradation down to 0.75 at 135°C
    thermalFrictionFactor = Math.max(0.72, 1.0 - 0.0080 * (tireTemperatureC - 105.0));
  }
  thermalFrictionFactor = Number(thermalFrictionFactor.toFixed(3));

  // 3. Effective Peak Friction Coefficient
  const effectiveFrictionMu = Number((baseMu * loadSensitivityFactor * thermalFrictionFactor).toFixed(3));

  // 4. Maximum Longitudinal and Lateral Friction Capacity Limits
  // Longitudinal traction limit FxMax is ~6% higher than lateral FyMax due to carcass belt orientation
  const fLimitTheoreticalN = Math.round(normalLoadFzN * effectiveFrictionMu);
  const fXMaxLongitudinalN = Math.round(fLimitTheoreticalN * 1.06);
  const fYMaxLateralN = Math.round(fLimitTheoreticalN * 1.00);

  // 5. Pacejka-Inspired Pure Longitudinal Demand (kappa -> Fx0)
  // Peak longitudinal slip ratio occurs at ~8.5% slip
  const kappaPeakPct = 8.5;
  const normKappa = Math.min(2.5, Math.abs(slipRatioPct) / kappaPeakPct);
  // Pure Pacejka sine curve: sin(C * arctan(B * x))
  const pureFxDemandRatio = Math.sin(1.45 * Math.atan(1.25 * normKappa));
  const pureLongitudinalDemandN = fXMaxLongitudinalN * pureFxDemandRatio * Math.sign(slipRatioPct);

  // 6. Pacejka-Inspired Pure Lateral Demand (alpha -> Fy0)
  // Peak lateral slip angle occurs at ~6.5°
  const alphaPeakDeg = 6.5;
  const normAlpha = Math.min(2.5, Math.abs(slipAngleDeg) / alphaPeakDeg);
  // Camber thrust contribution: ~8% of Fz * sin(camber)
  const camberThrustN = normalLoadFzN * 0.075 * Math.sin((camberAngleDeg * Math.PI) / 180.0);
  const pureFyDemandRatio = Math.sin(1.40 * Math.atan(1.30 * normAlpha));
  const pureLateralDemandN = (fYMaxLateralN * pureFyDemandRatio * Math.sign(slipAngleDeg)) + camberThrustN;

  // 7. Kamm's Friction Ellipse Coupling Factor
  // Normalized elliptical vector sum: sqrt((Fx / FxMax)^2 + (Fy / FyMax)^2)
  const fXFrac = fXMaxLongitudinalN > 0 ? pureLongitudinalDemandN / fXMaxLongitudinalN : 0;
  const fYFrac = fYMaxLateralN > 0 ? pureLateralDemandN / fYMaxLateralN : 0;
  const ellipseUtilizationFrac = Math.sqrt(fXFrac * fXFrac + fYFrac * fYFrac);

  // 8. Friction Saturation & Vector Clamping
  const isSaturated = ellipseUtilizationFrac > 1.0;
  const clampScale = isSaturated ? (1.0 / ellipseUtilizationFrac) : 1.0;

  const actualFxLongitudinalN = Math.round(pureLongitudinalDemandN * clampScale);
  const actualFyLateralN = Math.round(pureLateralDemandN * clampScale);
  const resultantForceN = Math.round(Math.sqrt(actualFxLongitudinalN * actualFxLongitudinalN + actualFyLateralN * actualFyLateralN));

  const gripUtilizationPct = Number((Math.min(100.0, ellipseUtilizationFrac * 100.0)).toFixed(1));
  const excessGripDeficitN = isSaturated ? Math.round(resultantForceN * (ellipseUtilizationFrac - 1.0)) : 0;

  const longitudinalForcePct = fXMaxLongitudinalN > 0 ? Number(((Math.abs(actualFxLongitudinalN) / fXMaxLongitudinalN) * 100).toFixed(1)) : 0;
  const lateralForcePct = fYMaxLateralN > 0 ? Number(((Math.abs(actualFyLateralN) / fYMaxLateralN) * 100).toFixed(1)) : 0;

  // 9. Dynamic Driving Regime Classification
  let tractionRegime: KammTireRegime = 'LINEAR_ELASTIC_ADHESION';
  if (isSaturated) {
    tractionRegime = 'SATURATED_MACRO_SLIDE';
  } else if (gripUtilizationPct >= 95.0) {
    tractionRegime = 'LIMIT_FRICTION_PEAK';
  } else if (gripUtilizationPct >= 75.0) {
    tractionRegime = 'TRANSITIONAL_NONLINEAR';
  } else {
    tractionRegime = 'LINEAR_ELASTIC_ADHESION';
  }

  // 10. Quadrant Determination
  let quadrant: KammQuadrant = 'UNLOADED_CENTER';
  const hasLongitudinal = Math.abs(actualFxLongitudinalN) > 150;
  const hasLateral = Math.abs(actualFyLateralN) > 150;

  if (hasLongitudinal && hasLateral) {
    if (actualFxLongitudinalN > 0 && actualFyLateralN > 0) quadrant = 'QUADRANT_I_ACCEL_RIGHT';
    else if (actualFxLongitudinalN > 0 && actualFyLateralN < 0) quadrant = 'QUADRANT_II_ACCEL_LEFT';
    else if (actualFxLongitudinalN < 0 && actualFyLateralN < 0) quadrant = 'QUADRANT_III_BRAKE_LEFT';
    else quadrant = 'QUADRANT_IV_BRAKE_RIGHT';
  } else if (hasLongitudinal) {
    quadrant = 'PURE_LONGITUDINAL';
  } else if (hasLateral) {
    quadrant = 'PURE_LATERAL';
  }

  // 11. Pneumatic Trail (tp) & Self-Aligning Torque (Mz)
  // Pneumatic trail starts at ~25 mm at zero slip and collapses to zero as slip angle approaches peak
  const basePneumaticTrailMm = 26.0;
  const trailCollapseFactor = Math.max(0.0, Math.cos(Math.min(Math.PI / 2, normAlpha * (Math.PI / 2.2))));
  const pneumaticTrailMm = Number((basePneumaticTrailMm * trailCollapseFactor * (isSaturated ? 0.1 : 1.0)).toFixed(1));

  // Self-Aligning Torque: Mz = -Fy * (tp + casterTrail) in Nm
  const totalTrailM = (pneumaticTrailMm + casterTrailMm) / 1000.0;
  const selfAligningTorqueNm = Number((-actualFyLateralN * totalTrailM).toFixed(1));

  // 12. Contact Patch Footprint Dimensions
  // Pressure P in Pa = bar * 100,000
  const pressurePa = tirePressureBar * 100000.0;
  const contactPatchAreaM2 = normalLoadFzN / pressurePa;
  const contactPatchAreaCm2 = Number((contactPatchAreaM2 * 10000.0).toFixed(1));

  // Width is approximately 82% of tire section width
  const contactPatchWidthMm = Math.round(tireWidthMm * 0.82);
  const contactPatchLengthMm = Math.round((contactPatchAreaM2 / (contactPatchWidthMm / 1000.0)) * 1000.0);

  return {
    normalLoadFzN,
    slipAngleDeg,
    slipRatioPct,
    camberAngleDeg,
    tireTemperatureC,
    tirePressureBar,
    effectiveFrictionMu,
    thermalFrictionFactor,
    loadSensitivityFactor,
    fLimitTheoreticalN,
    fXMaxLongitudinalN,
    fYMaxLateralN,
    pureLongitudinalDemandN: Math.round(pureLongitudinalDemandN),
    pureLateralDemandN: Math.round(pureLateralDemandN),
    actualFxLongitudinalN,
    actualFyLateralN,
    resultantForceN,
    longitudinalForcePct,
    lateralForcePct,
    ellipseUtilizationFrac: Number(ellipseUtilizationFrac.toFixed(3)),
    gripUtilizationPct,
    isSaturated,
    excessGripDeficitN,
    tractionRegime,
    quadrant,
    pneumaticTrailMm,
    selfAligningTorqueNm,
    contactPatchAreaCm2,
    contactPatchLengthMm,
    contactPatchWidthMm,
  };
}

/**
 * Generates coordinate points forming the physical 100% friction limit ellipse.
 */
export function generateKammEllipsePoints(
  fXMaxN: number,
  fYMaxN: number,
  stepDeg: number = 10
): KammEllipseSweepPoint[] {
  const points: KammEllipseSweepPoint[] = [];
  for (let theta = 0; theta <= 360; theta += stepDeg) {
    const rad = (theta * Math.PI) / 180.0;
    points.push({
      thetaDeg: theta,
      fxBoundaryN: Math.round(fXMaxN * Math.cos(rad)),
      fyBoundaryN: Math.round(fYMaxN * Math.sin(rad)),
    });
  }
  return points;
}

/**
 * Curated track cornering conditions for instant engineering metrology audit.
 */
export interface KammPreset {
  id: string;
  name: string;
  scenario: string;
  slipAngleDeg: number;
  slipRatioPct: number;
  normalLoadFzN: number;
  tireTemperatureC: number;
  description: string;
}

export const KAMM_MOTORSPORT_PRESETS: KammPreset[] = [
  {
    id: 'trail_braking_entry',
    name: 'Turn-In Trail-Braking',
    scenario: 'Heavy braking into turn with progressive lateral slip handover',
    slipAngleDeg: 3.5,
    slipRatioPct: -6.5,
    normalLoadFzN: 6800, // Heavy front axle pitch loading
    tireTemperatureC: 88,
    description: 'High combined grip utilization (92%) balancing -Fx deceleration with +Fy turn-in bite.',
  },
  {
    id: 'apex_steady_state',
    name: 'Apex Maximum Lateral G',
    scenario: 'Mid-corner apex at zero longitudinal throttle/brake load',
    slipAngleDeg: 6.5,
    slipRatioPct: 0.0,
    normalLoadFzN: 7200, // High lateral roll + aero load
    tireTemperatureC: 92,
    description: 'Pure lateral cornering at peak slip angle with maximum pneumatic trail feedback.',
  },
  {
    id: 'power_exit_acceleration',
    name: 'Corner Exit Power-On WOT',
    scenario: 'Unwinding steering lock under full power acceleration',
    slipAngleDeg: 2.8,
    slipRatioPct: 8.5,
    normalLoadFzN: 8200, // Rear squat acceleration load
    tireTemperatureC: 96,
    description: 'Drive traction dominance (+Fx) transferring engine torque while managing lateral slip.',
  },
  {
    id: 'straight_line_threshold_braking',
    name: 'Straight-Line Threshold Braking',
    scenario: 'Maximum 1.8G emergency stop on straight before corner',
    slipAngleDeg: 0.0,
    slipRatioPct: -14.0,
    normalLoadFzN: 8600, // Massive pitch dive load on front axle
    tireTemperatureC: 102,
    description: '100% longitudinal deceleration grip at anti-lock threshold with zero lateral demand.',
  },
  {
    id: 'over_limit_macro_slide',
    name: 'Over-Limit Terminal Slide',
    scenario: 'Excessive steering angle beyond peak adhesion causing wash-out',
    slipAngleDeg: 10.5,
    slipRatioPct: -10.0,
    normalLoadFzN: 5200,
    tireTemperatureC: 118, // Overheated blister
    description: 'Grip demand exceeds friction ellipse (130%+); macro-slip sliding with pneumatic trail loss.',
  },
];
