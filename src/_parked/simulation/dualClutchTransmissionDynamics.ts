/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 25 / Chapter 30: Dual-Clutch Transmission (DCT / PDK) Metrology Model
 *
 * Simulates:
 * - Concentric Dual Input Shafts (Shaft 1: Odd gears 1,3,5,7; Shaft 2: Even gears 2,4,6)
 * - Wet Multi-Plate Clutches (K1 & K2) with electro-hydraulic clamping pressure (0-18 bar)
 * - 4-Phase Torque Handover (Torque Ramp, Clutch Crossover, Inertia Phase, Locked)
 * - ECU Ignition Cut & Spark Retard (-25 deg) for upshift torque smoothing / exhaust crackle
 * - Electronic Throttle Blip (+35% TPS) for downshift rev-matching
 * - Zero tractive torque interruption throughout shift handover
 */

export type DCTShiftPhase =
  | 'STEADY_IN_GEAR'
  | 'TORQUE_RAMP'
  | 'CLUTCH_CROSSOVER'
  | 'INERTIA_PHASE'
  | 'LOCKED';

export type ShiftForkStatus = 'DISENGAGED' | 'ENGAGED' | 'PRESELECTING';

export interface ShiftForkDetail {
  forkId: 'Fork_1_3' | 'Fork_5_7' | 'Fork_2_4' | 'Fork_6_R';
  associatedShaft: 1 | 2;
  assignedGears: [number, number | 'R'];
  position: -1 | 0 | 1; // -1 = lower gear, 0 = neutral, 1 = upper gear
  activeGear: number | 'R' | null;
  status: ShiftForkStatus;
}

export interface DualClutchDynamicsResult {
  // Operational gears
  currentGear: number;
  targetGear: number;
  preselectedGear: number;
  isShiftActive: boolean;
  shiftProgress: number; // 0.0 to 1.0
  shiftPhase: DCTShiftPhase;
  shiftType: 'UPSHIFT' | 'DOWNSHIFT' | 'NONE';
  shiftDurationMs: number;
  elapsedTimeMs: number;

  // Shaft Speeds & Kinematics
  engineRPM: number;
  instantaneousEngineRPM: number;
  shaft1RPM: number; // Solid inner shaft (Odd)
  shaft2RPM: number; // Hollow outer shaft (Even)
  shaft1Active: boolean;
  shaft2Active: boolean;
  shaft1Gear: number | null;
  shaft2Gear: number | null;

  // Wet Clutch Packs K1 (Shaft 1) and K2 (Shaft 2)
  k1PressureBar: number; // 0.0 to 18.0 bar
  k2PressureBar: number; // 0.0 to 18.0 bar
  k1ClampedPct: number; // 0 to 100%
  k2ClampedPct: number; // 0 to 100%
  k1SlipRadS: number; // Clutch slip angular velocity
  k2SlipRadS: number;
  k1SlipRPM: number;
  k2SlipRPM: number;

  // Torque Transfer & Continuity
  engineTorqueNm: number;
  shaft1TorqueNm: number;
  shaft2TorqueNm: number;
  totalTransmittedTorqueNm: number;
  torqueContinuityPct: number; // ~100% (zero torque drop)

  // ECU Ignition Cut & Rev-Matching
  ignitionRetardDeg: number; // e.g. -25 deg during upshift inertia phase
  isIgnitionCutActive: boolean;
  throttleBlipPct: number; // e.g. 35% during downshift
  isRevMatching: boolean;
  acousticEvent: 'NONE' | 'UPSHIFT_CRACKLE' | 'THROTTLE_BLIP';

  // Shift Forks
  shiftForks: ShiftForkDetail[];

  // Vehicle Output
  vehicleSpeedKMH: number;
  currentGearRatio: number;
  targetGearRatio: number;
  overallRatio: number;
}

export interface DualClutchInputParams {
  currentGear: number; // 1 to 7
  targetGear?: number; // 1 to 7 (if shifting)
  shiftProgress?: number | null; // 0.0 to 1.0 (null = steady in gear)
  engineRPM?: number; // 1000 to 9000
  engineTorqueNm?: number; // e.g. 465 Nm for GT3 RS
  gearRatios?: number[]; // [3.91, 2.29, 1.58, 1.18, 0.94, 0.79, 0.62]
  finalDriveRatio?: number; // 4.19
  tireRadiusM?: number; // 0.335 m
  nominalShiftTimeMs?: number; // 80 ms for high-performance PDK
}

export const DEFAULT_PDK_RATIOS = [3.91, 2.29, 1.58, 1.18, 0.94, 0.79, 0.62];
export const DEFAULT_FINAL_DRIVE = 4.19;
export const DEFAULT_TIRE_RADIUS = 0.335;
export const MAX_CLUTCH_PRESSURE_BAR = 18.0;
export const CLUTCH_TOUCH_POINT_BAR = 3.5;

/**
 * Pure calculation function for PDK Dual-Clutch Pre-Selection and Torque Handover.
 */
export function calculateDualClutchDynamics(
  params: DualClutchInputParams
): DualClutchDynamicsResult {
  const {
    currentGear = 3,
    targetGear: inputTargetGear,
    shiftProgress = null,
    engineRPM = 6500,
    engineTorqueNm = 465,
    gearRatios = DEFAULT_PDK_RATIOS,
    finalDriveRatio = DEFAULT_FINAL_DRIVE,
    tireRadiusM = DEFAULT_TIRE_RADIUS,
    nominalShiftTimeMs = 80,
  } = params;

  // Validate gear bounds
  const maxGears = gearRatios.length;
  const clampedCurrentGear = Math.max(1, Math.min(maxGears, Math.round(currentGear)));
  
  // Default target gear: next gear if shifting, or pre-selected next gear
  const isOddCurrent = clampedCurrentGear % 2 !== 0;
  const defaultPreselected = clampedCurrentGear < maxGears ? clampedCurrentGear + 1 : clampedCurrentGear - 1;
  const targetGear = inputTargetGear ? Math.max(1, Math.min(maxGears, Math.round(inputTargetGear))) : defaultPreselected;

  const isShiftActive = shiftProgress !== null && shiftProgress >= 0.0 && shiftProgress < 1.0;
  const progress = isShiftActive ? Math.max(0.0, Math.min(1.0, shiftProgress)) : 0.0;
  const elapsedTimeMs = isShiftActive ? Number((progress * nominalShiftTimeMs).toFixed(1)) : 0;

  const shiftType: 'UPSHIFT' | 'DOWNSHIFT' | 'NONE' = !isShiftActive
    ? 'NONE'
    : targetGear > clampedCurrentGear
    ? 'UPSHIFT'
    : targetGear < clampedCurrentGear
    ? 'DOWNSHIFT'
    : 'NONE';

  // Current and Target Gear Ratios
  const currentRatio = gearRatios[clampedCurrentGear - 1];
  const targetRatio = gearRatios[targetGear - 1];

  // Active shaft determination:
  // Shaft 1 = Odd gears (1, 3, 5, 7) via K1
  // Shaft 2 = Even gears (2, 4, 6) via K2
  const currentShaft = isOddCurrent ? 1 : 2;
  const targetShaft = targetGear % 2 !== 0 ? 1 : 2;

  // Vehicle road speed calculation based on current gear engagement
  // v (m/s) = (2 * pi * r * RPM) / (60 * i_gear * i_final)
  const currentOverallRatio = currentRatio * finalDriveRatio;
  const vehicleSpeedMPS = (2 * Math.PI * tireRadiusM * engineRPM) / (60 * currentOverallRatio);
  const vehicleSpeedKMH = Number((vehicleSpeedMPS * 3.6).toFixed(1));

  // Output shaft angular velocity
  const wheelAngularVel = vehicleSpeedMPS / tireRadiusM;
  const outputShaftRPM = (wheelAngularVel * finalDriveRatio * 60) / (2 * Math.PI);

  // Synchronous shaft RPMs when gears are mechanically engaged
  const shaft1GearNum = isOddCurrent ? clampedCurrentGear : (targetShaft === 1 ? targetGear : defaultPreselected);
  const shaft2GearNum = !isOddCurrent ? clampedCurrentGear : (targetShaft === 2 ? targetGear : defaultPreselected);

  const shaft1Ratio = gearRatios[shaft1GearNum - 1];
  const shaft2Ratio = gearRatios[shaft2GearNum - 1];

  const syncShaft1RPM = Math.round(outputShaftRPM * shaft1Ratio);
  const syncShaft2RPM = Math.round(outputShaftRPM * shaft2Ratio);

  // Shift Phase Partitioning:
  // 0.00 - 0.20: TORQUE_RAMP (Pressure buildup to kiss point)
  // 0.20 - 0.55: CLUTCH_CROSSOVER (Hydraulic torque cross-fade)
  // 0.55 - 0.90: INERTIA_PHASE (Engine RPM pull-down via spark cut or throttle blip)
  // 0.90 - 1.00: LOCKED (New gear fully clamped)
  let shiftPhase: DCTShiftPhase = 'STEADY_IN_GEAR';
  let offgoingPressure = MAX_CLUTCH_PRESSURE_BAR;
  let oncomingPressure = 0.0;
  let offgoingTorquePct = 1.0;
  let oncomingTorquePct = 0.0;
  let instantaneousEngineRPM = engineRPM;
  let ignitionRetardDeg = 0.0;
  let isIgnitionCutActive = false;
  let throttleBlipPct = 0.0;
  let isRevMatching = false;
  let acousticEvent: 'NONE' | 'UPSHIFT_CRACKLE' | 'THROTTLE_BLIP' = 'NONE';

  if (!isShiftActive) {
    shiftPhase = 'STEADY_IN_GEAR';
    offgoingPressure = MAX_CLUTCH_PRESSURE_BAR;
    oncomingPressure = 0.0;
    offgoingTorquePct = 1.0;
    oncomingTorquePct = 0.0;
    instantaneousEngineRPM = engineRPM;
  } else if (progress < 0.20) {
    // PHASE 1: TORQUE RAMP (Pre-charge oncoming clutch, prepare offgoing)
    shiftPhase = 'TORQUE_RAMP';
    const subProg = progress / 0.20;
    // Offgoing drops from 18 bar towards 12 bar (still fully holding torque)
    offgoingPressure = MAX_CLUTCH_PRESSURE_BAR - subProg * 6.0;
    // Oncoming fills from 0 to touch point (3.5 bar)
    oncomingPressure = subProg * CLUTCH_TOUCH_POINT_BAR;
    offgoingTorquePct = 1.0;
    oncomingTorquePct = 0.0;
    instantaneousEngineRPM = engineRPM;
  } else if (progress < 0.55) {
    // PHASE 2: CLUTCH CROSSOVER (Torque Handover)
    shiftPhase = 'CLUTCH_CROSSOVER';
    const subProg = (progress - 0.20) / 0.35;
    // Offgoing vents from 12 bar down to 0 bar
    offgoingPressure = 12.0 * (1.0 - subProg);
    // Oncoming clamps from 3.5 bar up to 14 bar
    oncomingPressure = CLUTCH_TOUCH_POINT_BAR + subProg * (14.0 - CLUTCH_TOUCH_POINT_BAR);

    // Continuous torque crossover: offgoing decreases, oncoming increases
    // S-curve interpolation for butter-smooth motorsport engagement
    const sCurve = Math.sin((subProg * Math.PI) / 2);
    offgoingTorquePct = 1.0 - sCurve;
    oncomingTorquePct = sCurve;
    instantaneousEngineRPM = engineRPM;
  } else if (progress < 0.90) {
    // PHASE 3: INERTIA PHASE (RPM synchronization)
    shiftPhase = 'INERTIA_PHASE';
    const subProg = (progress - 0.55) / 0.35;
    offgoingPressure = 0.0;
    // Oncoming ramps to full clamp
    oncomingPressure = 14.0 + subProg * (MAX_CLUTCH_PRESSURE_BAR - 14.0);
    offgoingTorquePct = 0.0;
    oncomingTorquePct = 1.0;

    // Target synchronous engine RPM for target gear
    const targetSyncRPM = Math.round(outputShaftRPM * targetRatio);

    if (shiftType === 'UPSHIFT') {
      // RPM must drop: targetSyncRPM < engineRPM
      instantaneousEngineRPM = Math.round(engineRPM - subProg * (engineRPM - targetSyncRPM));
      // ECU fires Ignition Cut / Spark Retard to pull inertia down without engine braking jerk
      ignitionRetardDeg = -25.0; // -25 deg retard
      isIgnitionCutActive = true;
      acousticEvent = 'UPSHIFT_CRACKLE';
    } else if (shiftType === 'DOWNSHIFT') {
      // RPM must rise: targetSyncRPM > engineRPM
      instantaneousEngineRPM = Math.round(engineRPM + subProg * (targetSyncRPM - engineRPM));
      // ECU fires electronic throttle blip to rev-match
      throttleBlipPct = 35.0; // +35% TPS throttle blip
      isRevMatching = true;
      acousticEvent = 'THROTTLE_BLIP';
    }
  } else {
    // PHASE 4: LOCKED
    shiftPhase = 'LOCKED';
    offgoingPressure = 0.0;
    oncomingPressure = MAX_CLUTCH_PRESSURE_BAR;
    offgoingTorquePct = 0.0;
    oncomingTorquePct = 1.0;
    const targetSyncRPM = Math.round(outputShaftRPM * targetRatio);
    instantaneousEngineRPM = targetSyncRPM;
  }

  // Assign pressures to K1 and K2 based on which is offgoing vs oncoming
  let k1PressureBar: number;
  let k2PressureBar: number;
  let k1TorqueFrac: number;
  let k2TorqueFrac: number;

  if (currentShaft === 1) {
    // K1 is offgoing (current), K2 is oncoming (target)
    k1PressureBar = offgoingPressure;
    k2PressureBar = oncomingPressure;
    k1TorqueFrac = offgoingTorquePct;
    k2TorqueFrac = oncomingTorquePct;
  } else {
    // K2 is offgoing (current), K1 is oncoming (target)
    k1PressureBar = oncomingPressure;
    k2PressureBar = offgoingPressure;
    k1TorqueFrac = oncomingTorquePct;
    k2TorqueFrac = offgoingTorquePct;
  }

  // Clamped percentage
  const k1ClampedPct = Math.round((k1PressureBar / MAX_CLUTCH_PRESSURE_BAR) * 100);
  const k2ClampedPct = Math.round((k2PressureBar / MAX_CLUTCH_PRESSURE_BAR) * 100);

  // Slip RPM calculation: difference between engine speed and shaft speed
  const k1SlipRPM = Math.abs(instantaneousEngineRPM - syncShaft1RPM);
  const k2SlipRPM = Math.abs(instantaneousEngineRPM - syncShaft2RPM);
  const k1SlipRadS = Number(((k1SlipRPM * 2 * Math.PI) / 60).toFixed(2));
  const k2SlipRadS = Number(((k2SlipRPM * 2 * Math.PI) / 60).toFixed(2));

  // Transmitted Torque
  const shaft1TorqueNm = Number((engineTorqueNm * k1TorqueFrac).toFixed(1));
  const shaft2TorqueNm = Number((engineTorqueNm * k2TorqueFrac).toFixed(1));
  const totalTransmittedTorqueNm = Number((shaft1TorqueNm + shaft2TorqueNm).toFixed(1));
  const torqueContinuityPct = Number(((totalTransmittedTorqueNm / engineTorqueNm) * 100).toFixed(1));

  // Shift Forks Detail:
  // Fork 1: Gears 1 & 3 (Shaft 1)
  // Fork 2: Gears 5 & 7 (Shaft 1)
  // Fork 3: Gears 2 & 4 (Shaft 2)
  // Fork 4: Gears 6 & R (Shaft 2)
  const shiftForks: ShiftForkDetail[] = [
    {
      forkId: 'Fork_1_3',
      associatedShaft: 1,
      assignedGears: [1, 3],
      position: shaft1GearNum === 1 ? -1 : shaft1GearNum === 3 ? 1 : 0,
      activeGear: shaft1GearNum === 1 ? 1 : shaft1GearNum === 3 ? 3 : null,
      status: currentShaft === 1 && (clampedCurrentGear === 1 || clampedCurrentGear === 3)
        ? 'ENGAGED'
        : shaft1GearNum === 1 || shaft1GearNum === 3
        ? 'PRESELECTING'
        : 'DISENGAGED',
    },
    {
      forkId: 'Fork_5_7',
      associatedShaft: 1,
      assignedGears: [5, 7],
      position: shaft1GearNum === 5 ? -1 : shaft1GearNum === 7 ? 1 : 0,
      activeGear: shaft1GearNum === 5 ? 5 : shaft1GearNum === 7 ? 7 : null,
      status: currentShaft === 1 && (clampedCurrentGear === 5 || clampedCurrentGear === 7)
        ? 'ENGAGED'
        : shaft1GearNum === 5 || shaft1GearNum === 7
        ? 'PRESELECTING'
        : 'DISENGAGED',
    },
    {
      forkId: 'Fork_2_4',
      associatedShaft: 2,
      assignedGears: [2, 4],
      position: shaft2GearNum === 2 ? -1 : shaft2GearNum === 4 ? 1 : 0,
      activeGear: shaft2GearNum === 2 ? 2 : shaft2GearNum === 4 ? 4 : null,
      status: currentShaft === 2 && (clampedCurrentGear === 2 || clampedCurrentGear === 4)
        ? 'ENGAGED'
        : shaft2GearNum === 2 || shaft2GearNum === 4
        ? 'PRESELECTING'
        : 'DISENGAGED',
    },
    {
      forkId: 'Fork_6_R',
      associatedShaft: 2,
      assignedGears: [6, 'R'],
      position: shaft2GearNum === 6 ? -1 : 0,
      activeGear: shaft2GearNum === 6 ? 6 : null,
      status: currentShaft === 2 && clampedCurrentGear === 6
        ? 'ENGAGED'
        : shaft2GearNum === 6
        ? 'PRESELECTING'
        : 'DISENGAGED',
    },
  ];

  return {
    currentGear: clampedCurrentGear,
    targetGear,
    preselectedGear: currentShaft === 1 ? shaft2GearNum : shaft1GearNum,
    isShiftActive,
    shiftProgress: progress,
    shiftPhase,
    shiftType,
    shiftDurationMs: nominalShiftTimeMs,
    elapsedTimeMs,

    engineRPM,
    instantaneousEngineRPM,
    shaft1RPM: syncShaft1RPM,
    shaft2RPM: syncShaft2RPM,
    shaft1Active: currentShaft === 1 || (isShiftActive && targetShaft === 1),
    shaft2Active: currentShaft === 2 || (isShiftActive && targetShaft === 2),
    shaft1Gear: shaft1GearNum,
    shaft2Gear: shaft2GearNum,

    k1PressureBar: Number(k1PressureBar.toFixed(2)),
    k2PressureBar: Number(k2PressureBar.toFixed(2)),
    k1ClampedPct,
    k2ClampedPct,
    k1SlipRadS,
    k2SlipRadS,
    k1SlipRPM,
    k2SlipRPM,

    engineTorqueNm,
    shaft1TorqueNm,
    shaft2TorqueNm,
    totalTransmittedTorqueNm,
    torqueContinuityPct,

    ignitionRetardDeg,
    isIgnitionCutActive,
    throttleBlipPct,
    isRevMatching,
    acousticEvent,

    shiftForks,

    vehicleSpeedKMH,
    currentGearRatio: currentRatio,
    targetGearRatio: targetRatio,
    overallRatio: Number(currentOverallRatio.toFixed(3)),
  };
}
