/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 20 (ICE), Chapter 25 (Electric Drive), Chapter 30 (Transmission) Metrology Models
 * Pure deterministic physics and thermodynamic calculation engines.
 */

export interface CylinderIndicatorPVResult {
  crankAngleDeg: number;
  engineRPM: number;
  strokeMM: number;
  boreMM: number;
  conRodMM: number;
  compressionRatio: number;
  displacedVolumeCM3: number;
  clearanceVolumeCM3: number;
  pistonPositionMM: number;
  instantaneousVolumeCM3: number;
  pistonVelocityMPS: number;
  meanPistonSpeedMPS: number;
  pistonAccelMPS2: number;
  cylinderPressureBar: number;
  thermodynamicState: 'Intake' | 'Compression' | 'Combustion & Expansion' | 'Exhaust Blowdown';
  imepBar: number;
  bmepBar: number;
}

export function calculateCylinderIndicatorPV(
  crankAngleDeg = 360,
  engineRPM = 6000,
  boreMM = 102.0,
  strokeMM = 81.5,
  conRodMM = 130.0,
  compressionRatio = 13.3,
  manifoldPressureBar = 1.0
): CylinderIndicatorPVResult {
  const normTheta = ((crankAngleDeg % 720) + 720) % 720;
  const thetaRad = (normTheta * Math.PI) / 180;

  const rMM = strokeMM / 2;
  const lambda = rMM / conRodMM;
  const omega = (2 * Math.PI * engineRPM) / 60;

  // Displaced volume per cylinder (cm3)
  const displacedVolumeCM3 = Number(((Math.PI / 4) * Math.pow(boreMM / 10, 2) * (strokeMM / 10)).toFixed(1));
  const clearanceVolumeCM3 = Number((displacedVolumeCM3 / (compressionRatio - 1)).toFixed(1));

  // Kinematic piston position from TDC (mm)
  // s(theta) = r * [ (1 - cos theta) + (1/lambda) * (1 - sqrt(1 - lambda^2 * sin^2 theta)) ]
  const sinTheta = Math.sin(thetaRad);
  const cosTheta = Math.cos(thetaRad);
  const sqrtTerm = Math.sqrt(Math.max(0.001, 1 - Math.pow(lambda * sinTheta, 2)));
  const pistonPositionMM = Number((rMM * ((1 - cosTheta) + (1 / lambda) * (1 - sqrtTerm))).toFixed(2));

  // Instantaneous cylinder volume (cm3)
  const instantaneousVolumeCM3 = Number((clearanceVolumeCM3 + (Math.PI / 4) * Math.pow(boreMM / 10, 2) * (pistonPositionMM / 10)).toFixed(1));

  // Piston velocity (m/s)
  const vMPS = (rMM / 1000) * omega * (sinTheta + (lambda * Math.sin(2 * thetaRad)) / (2 * sqrtTerm));
  const pistonVelocityMPS = Number(vMPS.toFixed(2));
  const meanPistonSpeedMPS = Number(((2 * (strokeMM / 1000) * engineRPM) / 60).toFixed(2));

  // Piston acceleration (m/s2)
  const aMPS2 = (rMM / 1000) * omega * omega * (cosTheta + lambda * Math.cos(2 * thetaRad));
  const pistonAccelMPS2 = Math.round(aMPS2);

  // 4-Stroke Thermodynamic Pressure Profile (bar)
  let cylinderPressureBar = 1.0;
  let thermodynamicState: 'Intake' | 'Compression' | 'Combustion & Expansion' | 'Exhaust Blowdown' = 'Intake';

  if (normTheta < 180) {
    // Stroke 1: Intake (0 - 180 deg)
    thermodynamicState = 'Intake';
    cylinderPressureBar = Number((manifoldPressureBar * (0.96 + 0.04 * Math.sin(thetaRad))).toFixed(2));
  } else if (normTheta < 360) {
    // Stroke 2: Compression (180 - 360 deg)
    thermodynamicState = 'Compression';
    const compRatioLocal = (clearanceVolumeCM3 + displacedVolumeCM3) / instantaneousVolumeCM3;
    let baseCompP = manifoldPressureBar * Math.pow(compRatioLocal, 1.34);

    // Ignition advance starting around 335 deg
    if (normTheta > 335) {
      const ignitionProgress = (normTheta - 335) / 25;
      baseCompP += ignitionProgress * 35;
    }
    cylinderPressureBar = Number(baseCompP.toFixed(1));
  } else if (normTheta < 540) {
    // Stroke 3: Combustion & Expansion (360 - 540 deg)
    thermodynamicState = 'Combustion & Expansion';
    const peakP = 142.0 * manifoldPressureBar; // 142 bar peak for high-compression racing engine

    if (normTheta <= 372) {
      // Rapid combustion flame front propagation to peak at ~12 deg ATDC (372 deg)
      const flameProgress = (normTheta - 360) / 12;
      cylinderPressureBar = Number((75 + flameProgress * (peakP - 75)).toFixed(1));
    } else {
      // Polytropic expansion
      const expProgress = (normTheta - 372) / (540 - 372);
      cylinderPressureBar = Number((peakP * Math.pow(1 - expProgress * 0.72, 3.2)).toFixed(1));
      cylinderPressureBar = Math.max(4.2, cylinderPressureBar);
    }
  } else {
    // Stroke 4: Exhaust Blowdown & Scavenge (540 - 720 deg)
    thermodynamicState = 'Exhaust Blowdown';
    const exhaustProgress = (normTheta - 540) / 180;
    cylinderPressureBar = Number((3.5 * Math.exp(-exhaustProgress * 3.5) + 1.15).toFixed(2));
  }

  // Mean Effective Pressures
  const imepBar = Number((15.4 * manifoldPressureBar).toFixed(1));
  const bmepBar = Number((imepBar * 0.88).toFixed(1)); // 88% mechanical efficiency

  return {
    crankAngleDeg: normTheta,
    engineRPM,
    strokeMM,
    boreMM,
    conRodMM,
    compressionRatio,
    displacedVolumeCM3,
    clearanceVolumeCM3,
    pistonPositionMM,
    instantaneousVolumeCM3,
    pistonVelocityMPS,
    meanPistonSpeedMPS,
    pistonAccelMPS2,
    cylinderPressureBar,
    thermodynamicState,
    imepBar,
    bmepBar,
  };
}

export interface TransmissionGearsResult {
  gearNumber: number;
  engineRPM: number;
  tireRadiusM: number;
  currentGearRatio: number;
  finalDriveRatio: number;
  overallRatio: number;
  vehicleSpeedKMH: number;
  redlineSpeedsKMH: number[];
  shiftHandoverOverlapPct: number;
  activeClutch: 'Clutch 1 (Odd: 1,3,5,7)' | 'Clutch 2 (Even: 2,4,6)';
  preselectedNextGear: number;
}

export function calculateDualClutchTransmissionGears(
  gearNumber = 3,
  engineRPM = 6500,
  tireRadiusM = 0.335,
  gearRatios = [3.91, 2.29, 1.58, 1.18, 0.94, 0.79, 0.62],
  finalDriveRatio = 4.19,
  redlineRPM = 9000
): TransmissionGearsResult {
  const gIdx = Math.max(1, Math.min(gearRatios.length, gearNumber)) - 1;
  const currentGearRatio = gearRatios[gIdx];
  const overallRatio = Number((currentGearRatio * finalDriveRatio).toFixed(3));

  // Vehicle speed calculation: v = (2 * pi * r * RPM) / (60 * i_gear * i_final) * 3.6 km/h
  const vMPS = (2 * Math.PI * tireRadiusM * engineRPM) / (60 * overallRatio);
  const vehicleSpeedKMH = Number((vMPS * 3.6).toFixed(1));

  // Redline top speeds in every gear
  const redlineSpeedsKMH = gearRatios.map((ratio) => {
    const vRedMPS = (2 * Math.PI * tireRadiusM * redlineRPM) / (60 * ratio * finalDriveRatio);
    return Math.round(vRedMPS * 3.6);
  });

  const isOdd = gearNumber % 2 !== 0;
  const activeClutch = isOdd ? 'Clutch 1 (Odd: 1,3,5,7)' : 'Clutch 2 (Even: 2,4,6)';
  const preselectedNextGear = gearNumber < gearRatios.length ? gearNumber + 1 : gearNumber - 1;
  const shiftHandoverOverlapPct = 96.5; // 96.5% torque handover continuity (sub-40ms shift)

  return {
    gearNumber,
    engineRPM,
    tireRadiusM,
    currentGearRatio,
    finalDriveRatio,
    overallRatio,
    vehicleSpeedKMH,
    redlineSpeedsKMH,
    shiftHandoverOverlapPct,
    activeClutch,
    preselectedNextGear,
  };
}

export interface ElectricPowertrainHVResult {
  throttlePct: number;
  regenBrakingPct: number;
  batterySoCPct: number;
  nominalVoltageV: number;
  openCircuitVoltageV: number;
  terminalVoltageV: number;
  currentAmps: number;
  powerKW: number;
  inverterEfficiencyPct: number;
  inverterPowerLossKW: number;
  motorTorqueNM: number;
  regenRecoveredKW: number;
  operatingMode: 'Propulsion (Discharge)' | 'Regenerative Braking' | 'Standby Neutral';
}

export function calculateElectricPowertrainHV(
  throttlePct = 80,
  regenBrakingPct = 0,
  batterySoCPct = 85,
  nominalVoltageV = 800,
  cellInternalResistanceOhms = 0.075,
  maxPowerKW = 450
): ElectricPowertrainHVResult {
  const socFrac = Math.max(0.1, Math.min(1.0, batterySoCPct / 100));
  // OCV scales slightly with SoC
  const openCircuitVoltageV = Number((nominalVoltageV * (0.92 + 0.12 * socFrac)).toFixed(1));

  let operatingMode: 'Propulsion (Discharge)' | 'Regenerative Braking' | 'Standby Neutral' = 'Standby Neutral';
  let powerKW = 0;
  let currentAmps = 0;
  let terminalVoltageV = openCircuitVoltageV;
  let motorTorqueNM = 0;
  let regenRecoveredKW = 0;

  if (regenBrakingPct > 0) {
    operatingMode = 'Regenerative Braking';
    const regenFraction = Math.min(1.0, regenBrakingPct / 100);
    regenRecoveredKW = Number((220 * regenFraction).toFixed(1)); // Up to 220 kW regen
    powerKW = -regenRecoveredKW;
    currentAmps = Number((-regenRecoveredKW * 1000 / openCircuitVoltageV).toFixed(1));
    terminalVoltageV = Number((openCircuitVoltageV - currentAmps * cellInternalResistanceOhms).toFixed(1)); // Terminal voltage rises during charging
    motorTorqueNM = Number((-450 * regenFraction).toFixed(1));
  } else if (throttlePct > 0) {
    operatingMode = 'Propulsion (Discharge)';
    const throtFrac = Math.min(1.0, throttlePct / 100);
    powerKW = Number((maxPowerKW * throtFrac).toFixed(1));
    // Approximate current I = P / V
    currentAmps = Number(((powerKW * 1000) / openCircuitVoltageV).toFixed(1));
    // Terminal voltage drop V_term = V_oc - I * R_i
    terminalVoltageV = Number((openCircuitVoltageV - currentAmps * cellInternalResistanceOhms).toFixed(1));
    motorTorqueNM = Number((680 * throtFrac).toFixed(1));
  }

  const inverterEfficiencyPct = 98.6;
  const inverterPowerLossKW = Number((Math.abs(powerKW) * (1 - inverterEfficiencyPct / 100)).toFixed(2));

  return {
    throttlePct,
    regenBrakingPct,
    batterySoCPct,
    nominalVoltageV,
    openCircuitVoltageV,
    terminalVoltageV,
    currentAmps,
    powerKW,
    inverterEfficiencyPct,
    inverterPowerLossKW,
    motorTorqueNM,
    regenRecoveredKW,
    operatingMode,
  };
}
