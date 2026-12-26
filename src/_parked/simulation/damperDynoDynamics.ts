/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 45 (Damping & Suspension Kinematics)
 * Dynamic Damper Force-Velocity (F vs v) Dyno Curve & High/Low-Speed Valving Model
 *
 * Grounded in:
 * - Porsche Active Suspension Management (PASM) 4-way independent rotary valving (Front/Rear Bump & Rebound -4 to +4)
 * - 46mm high-pressure inverted monotube damper with internal floating piston (IFP) and 25 bar N2 gas precharge
 * - Low-speed needle orifice bleed (0 to 0.05-0.10 m/s) governing chassis heave, pitch, and roll
 * - Digressive shim stack blow-off knee governing curb strikes, bumps, and road surface compliance
 * - Compression vs Rebound asymmetry (rebound forces ~2.0-3.5x higher than bump)
 * - Fluid thermal viscosity fade (mu(T)) and cavitation pressure threshold
 */

export type DamperCalibrationMode =
  | 'STREET_COMFORT'
  | 'SPORT_BALANCED'
  | 'TRACK_NORDSCHLEIFE'
  | 'SILVERSTONE_FLAT_CURB'
  | 'WET_CIRCUIT'
  | 'MANUAL_CUSTOM';

export type DamperAxle = 'FRONT' | 'REAR';

export interface DamperDynoPoint {
  velocityMPS: number; // m/s (-1.0 to +1.0)
  velocityMMPS: number; // mm/s
  forceN: number; // N (positive = compression, negative = rebound)
}

export interface DamperInputParams {
  calibrationMode?: DamperCalibrationMode;
  selectedAxle?: DamperAxle;
  compressionSetting?: number; // -4 to +4 (0 is baseline)
  reboundSetting?: number; // -4 to +4 (0 is baseline)
  shaftVelocityMPS?: number; // -1.5 m/s to +1.5 m/s
  fluidTemperatureC?: number; // Ambient 25°C to 120°C
  gasPrechargeBar?: number; // OEM: 25.0 bar N2
  springRateNPerM?: number; // Front 140 kN/m, Rear 210 kN/m
  cornerMassKg?: number; // Front ~326 kg, Rear ~399 kg
}

export interface DamperDynoResult {
  calibrationMode: DamperCalibrationMode;
  selectedAxle: DamperAxle;
  compressionSetting: number;
  reboundSetting: number;
  shaftVelocityMPS: number;
  shaftVelocityMMPS: number;
  strokeDirection: 'Compression (Bump)' | 'Rebound (Droop)' | 'Static Neutral';
  activeRegime: string;

  // Instantaneous Damping Forces & Pressures
  dampingForceN: number; // Current active force (N)
  hydraulicPressureDropBar: number; // Pressure differential across piston face (bar)
  powerDissipationWatts: number; // Instantaneous mechanical-to-thermal dissipation: F * v (W)
  fluidViscosityFactor: number; // Thermal attenuation factor (1.0 at 25°C, ~0.88 at 100°C)

  // Coefficients & Valving Rates
  lsCompressionRateNsM: number; // Low-speed bump rate (N·s/m)
  hsCompressionRateNsM: number; // High-speed bump blow-off rate (N·s/m)
  lsReboundRateNsM: number; // Low-speed droop rate (N·s/m)
  hsReboundRateNsM: number; // High-speed droop blow-off rate (N·s/m)
  kneeVelocityMPS: number; // Transition velocity (e.g. 0.050 to 0.075 m/s)
  blowOffAttenuationPct: number; // Slope reduction percentage (e.g. -58% to -66%)

  // Damping Ratios & Vehicle Platform Dynamics
  criticalDampingRateNsM: number; // c_crit = 2 * sqrt(k * m)
  zetaCompression: number; // Compression damping ratio
  zetaRebound: number; // Rebound damping ratio
  zetaEffective: number; // Combined effective damping ratio
  platformControlEvaluation: string; // e.g. "Critically Poised Track Calibration"
  settlingTimeSeconds: number; // 2% settling time under transient input

  // Monotube Reservoir & Cavitation
  gasPrechargeBar: number;
  cavitationThresholdForceN: number; // F_cav = P_gas * A_piston
  cavitationRiskMarginN: number; // Margin before oil boiling under high rebound
  isCavitationWarning: boolean;

  // Multi-Curve Dyno Datasets (for SVG overlay rendering)
  activeDynoCurve: DamperDynoPoint[];
  streetDynoCurve: DamperDynoPoint[];
  sportDynoCurve: DamperDynoPoint[];
  trackDynoCurve: DamperDynoPoint[];

  // Backward-compatible UI properties
  vMPS: number;
  vMMPS: number;
  forceN: number;
  direction: string;
  regime: string;
  zeta: number;
  trimMode: string;
  profile: {
    lsComp: number;
    hsComp: number;
    lsReb: number;
    hsReb: number;
  };
}

// OEM Porsche 911 GT3 RS (992) Monotube Benchmark Constants
export const OEM_GT3RS_PISTON_DIA_MM = 46.0;
export const OEM_GT3RS_ROD_DIA_MM = 14.0;
export const OEM_GT3RS_GAS_PRECHARGE_BAR = 25.0;
export const OEM_GT3RS_KNEE_VELOCITY_MPS = 0.055; // 55 mm/s

export const OEM_GT3RS_SPRING_RATE_FRONT_N_M = 140000; // 140 N/mm
export const OEM_GT3RS_SPRING_RATE_REAR_N_M = 210000; // 210 N/mm

export const OEM_GT3RS_CORNER_MASS_FRONT_KG = 326.25;
export const OEM_GT3RS_CORNER_MASS_REAR_KG = 398.75;

// Baseline Damping Rates at dial position 0 (Track Baseline)
const BASELINE_DAMPING = {
  FRONT: {
    lsComp: 4800,
    hsComp: 1900,
    lsReb: 8600,
    hsReb: 3400,
  },
  REAR: {
    lsComp: 6200,
    hsComp: 2500,
    lsReb: 11500,
    hsReb: 4600,
  },
};

// Preset dial offsets: [Front Bump, Front Rebound, Rear Bump, Rear Rebound]
export const PASM_PRESET_SETTINGS: Record<DamperCalibrationMode, { frontComp: number; frontReb: number; rearComp: number; rearReb: number; desc: string }> = {
  STREET_COMFORT: {
    frontComp: -4,
    frontReb: -4,
    rearComp: -4,
    rearReb: -4,
    desc: 'Maximum compliance for rough city pavement and highway expansion joints',
  },
  SPORT_BALANCED: {
    frontComp: -2,
    frontReb: -2,
    rearComp: -2,
    rearReb: -2,
    desc: 'Firm, progressive secondary ride for spirited canyon driving and fast country roads',
  },
  TRACK_NORDSCHLEIFE: {
    frontComp: -1,
    frontReb: +1,
    rearComp: -2,
    rearReb: 0,
    desc: 'Optimized for the Nordschleife: compliant bump for Karussell kerbstones with tight rebound pitch control',
  },
  SILVERSTONE_FLAT_CURB: {
    frontComp: +2,
    frontReb: +2,
    rearComp: +3,
    rearReb: +2,
    desc: 'High-downforce aero platform rigidity for Maggotts & Becketts high-speed direction changes',
  },
  WET_CIRCUIT: {
    frontComp: -3,
    frontReb: -2,
    rearComp: -4,
    rearReb: -3,
    desc: 'Softened bump valving to maximize mechanical grip and delay aquaplaning breakaways',
  },
  MANUAL_CUSTOM: {
    frontComp: 0,
    frontReb: 0,
    rearComp: 0,
    rearReb: 0,
    desc: 'Independent 4-way rotary adjustment matching 992 GT3 RS steering wheel dials',
  },
};

/**
 * Calculates instantaneous damping force for a given velocity and valving rates.
 */
export function calculateDampingForceAtVelocity(
  velocityMPS: number,
  lsComp: number,
  hsComp: number,
  lsReb: number,
  hsReb: number,
  kneeV: number = OEM_GT3RS_KNEE_VELOCITY_MPS,
  tempFactor: number = 1.0
): number {
  const absV = Math.abs(velocityMPS);
  const isComp = velocityMPS >= 0;

  let rawForce = 0;
  if (isComp) {
    if (absV <= kneeV) {
      rawForce = lsComp * absV;
    } else {
      // Digressive knee with 0.85 exponent
      const overV = absV - kneeV;
      rawForce = lsComp * kneeV + hsComp * Math.pow(overV, 0.88);
    }
  } else {
    if (absV <= kneeV) {
      rawForce = -(lsReb * absV);
    } else {
      const overV = absV - kneeV;
      rawForce = -(lsReb * kneeV + hsReb * Math.pow(overV, 0.88));
    }
  }

  return Number((rawForce * tempFactor).toFixed(1));
}

/**
 * Generates an array of dyno points across -1.0 m/s to +1.0 m/s.
 */
export function generateDynoCurvePoints(
  lsComp: number,
  hsComp: number,
  lsReb: number,
  hsReb: number,
  kneeV: number,
  tempFactor: number
): DamperDynoPoint[] {
  const points: DamperDynoPoint[] = [];
  const velocities = [
    -1.0, -0.8, -0.6, -0.4, -0.3, -0.2, -0.15, -0.1, -0.075, -0.05, -0.025, 0.0,
    0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.3, 0.4, 0.6, 0.8, 1.0
  ];

  for (const v of velocities) {
    const f = calculateDampingForceAtVelocity(v, lsComp, hsComp, lsReb, hsReb, kneeV, tempFactor);
    points.push({
      velocityMPS: v,
      velocityMMPS: Math.round(v * 1000),
      forceN: f,
    });
  }

  return points;
}

/**
 * Pure calculation engine for Dynamic Damper Force-Velocity (F vs v) Dyno Studio.
 */
export function calculateDamperDynoDynamics(
  params: DamperInputParams
): DamperDynoResult {
  const {
    calibrationMode = 'TRACK_NORDSCHLEIFE',
    selectedAxle = 'FRONT',
    shaftVelocityMPS: inputVelocity = 0.065, // ~65 mm/s active motion
    fluidTemperatureC = 65, // Typical track damper temp
    gasPrechargeBar = OEM_GT3RS_GAS_PRECHARGE_BAR,
  } = params;

  // Resolve Dial Settings based on Mode or Manual Input
  let compSetting = params.compressionSetting ?? 0;
  let rebSetting = params.reboundSetting ?? 0;

  if (calibrationMode !== 'MANUAL_CUSTOM') {
    const preset = PASM_PRESET_SETTINGS[calibrationMode];
    if (selectedAxle === 'FRONT') {
      compSetting = preset.frontComp;
      rebSetting = preset.frontReb;
    } else {
      compSetting = preset.rearComp;
      rebSetting = preset.rearReb;
    }
  }

  // Clamp dials to [-4, +4]
  compSetting = Math.max(-4, Math.min(4, Math.round(compSetting)));
  rebSetting = Math.max(-4, Math.min(4, Math.round(rebSetting)));

  // Spring & Mass by Axle
  const springRate = selectedAxle === 'FRONT'
    ? (params.springRateNPerM ?? OEM_GT3RS_SPRING_RATE_FRONT_N_M)
    : (params.springRateNPerM ?? OEM_GT3RS_SPRING_RATE_REAR_N_M);

  const cornerMass = selectedAxle === 'FRONT'
    ? (params.cornerMassKg ?? OEM_GT3RS_CORNER_MASS_FRONT_KG)
    : (params.cornerMassKg ?? OEM_GT3RS_CORNER_MASS_REAR_KG);

  // Critical Damping Coefficient: c_crit = 2 * sqrt(k * m)
  const criticalDampingRateNsM = Math.round(2 * Math.sqrt(springRate * cornerMass));

  // Baseline Rates for Axle
  const base = BASELINE_DAMPING[selectedAxle];

  // Adjust rates via dial position:
  // Low-speed responds with ±7.5% per dial step
  // High-speed responds with ±4.0% per dial step
  const compLsFactor = 1 + compSetting * 0.075;
  const compHsFactor = 1 + compSetting * 0.040;
  const rebLsFactor = 1 + rebSetting * 0.075;
  const rebHsFactor = 1 + rebSetting * 0.040;

  const lsCompressionRateNsM = Math.round(base.lsComp * compLsFactor);
  const hsCompressionRateNsM = Math.round(base.hsComp * compHsFactor);
  const lsReboundRateNsM = Math.round(base.lsReb * rebLsFactor);
  const hsReboundRateNsM = Math.round(base.hsReb * rebHsFactor);

  const kneeVelocityMPS = OEM_GT3RS_KNEE_VELOCITY_MPS;
  const blowOffAttenuationPct = Math.round(((hsCompressionRateNsM - lsCompressionRateNsM) / lsCompressionRateNsM) * 100);

  // Fluid Viscosity Thermal Attenuation (1.0 at 25°C, down to ~0.85 at 120°C)
  const tempDelta = Math.max(0, fluidTemperatureC - 25);
  const fluidViscosityFactor = Number(Math.max(0.75, 1.0 - 0.0016 * tempDelta).toFixed(3));

  // Instantaneous Damping Force
  const v = inputVelocity;
  const absV = Math.abs(v);
  const isComp = v >= 0.001;
  const isReb = v <= -0.001;

  const strokeDirection: 'Compression (Bump)' | 'Rebound (Droop)' | 'Static Neutral' =
    isComp ? 'Compression (Bump)' : isReb ? 'Rebound (Droop)' : 'Static Neutral';

  const dampingForceN = calculateDampingForceAtVelocity(
    v,
    lsCompressionRateNsM,
    hsCompressionRateNsM,
    lsReboundRateNsM,
    hsReboundRateNsM,
    kneeVelocityMPS,
    fluidViscosityFactor
  );

  // Damping Regime Identification
  let activeRegime = 'On-Center Static Tracking (v = 0.0 mm/s)';
  if (isComp) {
    if (absV <= kneeVelocityMPS) {
      activeRegime = 'Low-Speed Compression: Body Heave, Roll & Brake Dive Control';
    } else {
      activeRegime = 'High-Speed Compression: Kerbstone Strike & Bump Blow-Off';
    }
  } else if (isReb) {
    if (absV <= kneeVelocityMPS) {
      activeRegime = 'Low-Speed Rebound: Chassis Attitude Settling & Weight Transfer';
    } else {
      activeRegime = 'High-Speed Rebound: Wheel Extension Control & Crest Droop';
    }
  }

  // Hydraulic Pressure Drop across 46mm Piston Face
  // A_piston = pi * (46mm / 2)^2 = 1661.9 mm^2 = 1.6619e-3 m^2
  const pistonAreaM2 = Math.PI * Math.pow(OEM_GT3RS_PISTON_DIA_MM / 2000, 2);
  const hydraulicPressureDropBar = Number((Math.abs(dampingForceN) / pistonAreaM2 / 100000).toFixed(1));

  // Instantaneous Power Dissipation: P = |F * v|
  const powerDissipationWatts = Number((Math.abs(dampingForceN * v)).toFixed(1));

  // Damping Ratios: zeta = c / c_crit
  const zetaCompression = Number((lsCompressionRateNsM / criticalDampingRateNsM).toFixed(2));
  const zetaRebound = Number((lsReboundRateNsM / criticalDampingRateNsM).toFixed(2));
  const zetaEffective = Number(((zetaCompression + zetaRebound) / 2).toFixed(2));

  // Platform Control Evaluation
  let platformControlEvaluation = 'Critically Poised Track Baseline (ζ ≈ 0.75-0.85)';
  if (zetaEffective < 0.45) {
    platformControlEvaluation = 'Street Compliant Underdamped (High Secondary Isolation)';
  } else if (zetaEffective < 0.65) {
    platformControlEvaluation = 'Sport Balanced (Progressive Road & Track Compliance)';
  } else if (zetaEffective > 0.90) {
    platformControlEvaluation = 'High-Stiffness Downforce Platform (Silverstone/Aero Lock)';
  }

  // 2% Transient Settling Time: t_settle ≈ 4 / (zeta * omega_n)
  const naturalFreqRadS = Math.sqrt(springRate / cornerMass);
  const settlingTimeSeconds = Number((4 / (Math.max(0.2, zetaEffective) * naturalFreqRadS)).toFixed(3));

  // Monotube Reservoir & Cavitation Threshold
  // Cavitation occurs if rebound tension exceeds gas precharge pressure:
  // F_cav = P_gas * A_piston
  const cavitationThresholdForceN = Math.round(gasPrechargeBar * 100000 * pistonAreaM2);
  const cavitationRiskMarginN = Math.round(cavitationThresholdForceN - Math.abs(dampingForceN));
  const isCavitationWarning = isReb && cavitationRiskMarginN < 300;

  // Generate Reference Curves for Graph Visualization
  const activeDynoCurve = generateDynoCurvePoints(
    lsCompressionRateNsM,
    hsCompressionRateNsM,
    lsReboundRateNsM,
    hsReboundRateNsM,
    kneeVelocityMPS,
    fluidViscosityFactor
  );

  const streetPreset = PASM_PRESET_SETTINGS.STREET_COMFORT;
  const streetCompFactor = 1 + (selectedAxle === 'FRONT' ? streetPreset.frontComp : streetPreset.rearComp) * 0.075;
  const streetCompHs = 1 + (selectedAxle === 'FRONT' ? streetPreset.frontComp : streetPreset.rearComp) * 0.040;
  const streetRebFactor = 1 + (selectedAxle === 'FRONT' ? streetPreset.frontReb : streetPreset.rearReb) * 0.075;
  const streetRebHs = 1 + (selectedAxle === 'FRONT' ? streetPreset.frontReb : streetPreset.rearReb) * 0.040;
  const streetDynoCurve = generateDynoCurvePoints(
    Math.round(base.lsComp * streetCompFactor),
    Math.round(base.hsComp * streetCompHs),
    Math.round(base.lsReb * streetRebFactor),
    Math.round(base.hsReb * streetRebHs),
    kneeVelocityMPS,
    1.0
  );

  const sportPreset = PASM_PRESET_SETTINGS.SPORT_BALANCED;
  const sportCompFactor = 1 + (selectedAxle === 'FRONT' ? sportPreset.frontComp : sportPreset.rearComp) * 0.075;
  const sportCompHs = 1 + (selectedAxle === 'FRONT' ? sportPreset.frontComp : sportPreset.rearComp) * 0.040;
  const sportRebFactor = 1 + (selectedAxle === 'FRONT' ? sportPreset.frontReb : sportPreset.rearReb) * 0.075;
  const sportRebHs = 1 + (selectedAxle === 'FRONT' ? sportPreset.frontReb : sportPreset.rearReb) * 0.040;
  const sportDynoCurve = generateDynoCurvePoints(
    Math.round(base.lsComp * sportCompFactor),
    Math.round(base.hsComp * sportCompHs),
    Math.round(base.lsReb * sportRebFactor),
    Math.round(base.hsReb * sportRebHs),
    kneeVelocityMPS,
    1.0
  );

  const trackDynoCurve = generateDynoCurvePoints(
    base.lsComp,
    base.hsComp,
    base.lsReb,
    base.hsReb,
    kneeVelocityMPS,
    1.0
  );

  return {
    calibrationMode,
    selectedAxle,
    compressionSetting: compSetting,
    reboundSetting: rebSetting,
    shaftVelocityMPS: Number(v.toFixed(3)),
    shaftVelocityMMPS: Math.round(v * 1000),
    strokeDirection,
    activeRegime,

    dampingForceN,
    hydraulicPressureDropBar,
    powerDissipationWatts,
    fluidViscosityFactor,

    lsCompressionRateNsM,
    hsCompressionRateNsM,
    lsReboundRateNsM,
    hsReboundRateNsM,
    kneeVelocityMPS,
    blowOffAttenuationPct,

    criticalDampingRateNsM,
    zetaCompression,
    zetaRebound,
    zetaEffective,
    platformControlEvaluation,
    settlingTimeSeconds,

    gasPrechargeBar,
    cavitationThresholdForceN,
    cavitationRiskMarginN,
    isCavitationWarning,

    activeDynoCurve,
    streetDynoCurve,
    sportDynoCurve,
    trackDynoCurve,

    // Backward-compatible UI properties
    vMPS: Number(v.toFixed(3)),
    vMMPS: Math.round(v * 1000),
    forceN: dampingForceN,
    direction: strokeDirection,
    regime: activeRegime,
    zeta: zetaEffective,
    trimMode: calibrationMode.toLowerCase().replace(/_/g, ' '),
    profile: {
      lsComp: lsCompressionRateNsM,
      hsComp: hsCompressionRateNsM,
      lsReb: lsReboundRateNsM,
      hsReb: hsReboundRateNsM,
    },
  };
}
