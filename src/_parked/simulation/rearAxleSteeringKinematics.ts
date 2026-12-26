/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 60 (Steering Systems) / Chapter 65 (Active Chassis & Four-Wheel Steer)
 * Active Rear-Axle Steering (RAS / 4WS) Kinematics Calculation Engine
 *
 * Simulates:
 * - Electromechanical Spindle/Roller Screw Linear Actuator Stroke (±6.5 mm)
 * - Speed-Dependent Control Law (Counter-Phase Agility vs In-Phase Stability)
 * - Dynamic Virtual Wheelbase Modulation (-250 mm shortening to +490 mm extension)
 * - Turning Radius Contraction (up to 18.5% turning circle reduction)
 * - Vehicle Side-Slip Angle (Beta) Suppression for Zero-Lag Lane Changes
 * - Actuator Electrical Power Consumption (0 to 850 W)
 */

export type RASRegime =
  | 'COUNTER_PHASE_AGILITY'
  | 'NEUTRAL_TRANSITION'
  | 'IN_PHASE_STABILITY'
  | 'ON_CENTER_STRAIGHT';

export type RASManeuverScenario =
  | 'HAIRPIN_AGILITY'
  | 'SLALOM_TRANSITION'
  | 'HIGH_SPEED_LANE_CHANGE'
  | 'TRACK_ATTACK_SCHWEDENKREUZ'
  | 'MANUAL';

export interface RASInputParams {
  scenario?: RASManeuverScenario;
  vehicleSpeedKMH?: number; // 0 to 320 km/h
  frontSteerAngleDeg?: number; // -25 to +25 deg road wheel angle
  maxRasAngleDeg?: number; // OEM GT3 RS authority: ±2.0 deg
  physicalWheelbaseM?: number; // 2.457 m for Porsche 911 GT3 RS
  rearTrackWidthM?: number; // 1.632 m
  actuatorArmLengthMM?: number; // 186.0 mm from pivot to toe-link ball joint
}

export interface RASDynamicsResult {
  scenario: RASManeuverScenario;
  vehicleSpeedKMH: number;
  frontSteerAngleDeg: number;
  rearSteerAngleDeg: number;
  maxRasAngleDeg: number;
  steeringRegime: RASRegime;
  phaseRelation: 'Counter-Phase' | 'Same-Phase' | 'Neutral Tracking';
  phaseDescription: string;

  // Linear Actuator Kinematics
  actuatorStrokeMM: number; // -6.5 mm to +6.5 mm linear stroke
  actuatorStrokePct: number; // -100% to +100%
  actuatorSlewRateDegS: number; // Speed of actuation in deg/s
  actuatorElectricalPowerW: number; // 0 to 850 W
  actuatorNormalLoadN: number; // Force on actuator tie-rod

  // Virtual Wheelbase & Maneuver Geometry
  physicalWheelbaseM: number;
  virtualWheelbaseM: number;
  wheelbaseDeltaMM: number; // e.g. -240 mm (shorter) or +420 mm (longer)
  standardTurningRadiusM: number;
  effective4WSTurningRadiusM: number;
  turningRadiusReductionPct: number; // e.g. 18.4% agility gain

  // Vehicle Dynamics & Side-Slip Suppression
  chassisSideSlipBetaDeg: number; // Body slip angle β (suppressed under in-phase)
  yawRateGainPct: number; // Yaw agility relative to 2WS
  lateralResponseLagMs: number; // Transient delay (drops from 120ms to 18ms in-phase)

  // Backward-compatible UI aliases
  turningRadiusM: number;
  radiusReductionPct: number;
  steeringMode: string;
}

export const OEM_GT3RS_WHEELBASE_M = 2.457;
export const OEM_GT3RS_REAR_TRACK_M = 1.632;
export const OEM_GT3RS_MAX_RAS_DEG = 2.0;
export const OEM_GT3RS_ACTUATOR_ARM_MM = 186.0;
export const MAX_ACTUATOR_STROKE_MM = 6.5;

/**
 * Pure calculation engine for Active Rear-Axle Steering (RAS / 4WS) Kinematics.
 */
export function calculateRearAxleSteeringKinematics(
  params: RASInputParams
): RASDynamicsResult {
  const {
    scenario = 'HAIRPIN_AGILITY',
    vehicleSpeedKMH: inputSpeed,
    frontSteerAngleDeg: inputFrontSteer,
    maxRasAngleDeg = OEM_GT3RS_MAX_RAS_DEG,
    physicalWheelbaseM = OEM_GT3RS_WHEELBASE_M,
    rearTrackWidthM = OEM_GT3RS_REAR_TRACK_M,
    actuatorArmLengthMM = OEM_GT3RS_ACTUATOR_ARM_MM,
  } = params;

  // Resolve Speed and Front Steer based on scenario or input
  let speedKMH = inputSpeed ?? 45;
  let frontSteer = inputFrontSteer ?? 18.0;

  if (scenario === 'HAIRPIN_AGILITY') {
    speedKMH = inputSpeed ?? 25;
    frontSteer = inputFrontSteer ?? 20.0;
  } else if (scenario === 'SLALOM_TRANSITION') {
    speedKMH = inputSpeed ?? 65;
    frontSteer = inputFrontSteer ?? 12.0;
  } else if (scenario === 'HIGH_SPEED_LANE_CHANGE') {
    speedKMH = inputSpeed ?? 140;
    frontSteer = inputFrontSteer ?? 4.5;
  } else if (scenario === 'TRACK_ATTACK_SCHWEDENKREUZ') {
    speedKMH = inputSpeed ?? 240;
    frontSteer = inputFrontSteer ?? 3.5;
  }

  const absFront = Math.abs(frontSteer);
  const signFront = frontSteer >= 0 ? 1 : -1;

  // If front steer is near zero, system tracks on-center
  if (absFront < 0.1) {
    return {
      scenario,
      vehicleSpeedKMH: speedKMH,
      frontSteerAngleDeg: 0.0,
      rearSteerAngleDeg: 0.0,
      maxRasAngleDeg,
      steeringRegime: 'ON_CENTER_STRAIGHT',
      phaseRelation: 'Neutral Tracking',
      phaseDescription: 'Zero Steering Demand: Rear wheels locked on-center (0.0° toe trim)',
      actuatorStrokeMM: 0.0,
      actuatorStrokePct: 0.0,
      actuatorSlewRateDegS: 0.0,
      actuatorElectricalPowerW: 0.0,
      actuatorNormalLoadN: 0.0,
      physicalWheelbaseM,
      virtualWheelbaseM: physicalWheelbaseM,
      wheelbaseDeltaMM: 0,
      standardTurningRadiusM: 999.0,
      effective4WSTurningRadiusM: 999.0,
      turningRadiusReductionPct: 0.0,
      chassisSideSlipBetaDeg: 0.0,
      yawRateGainPct: 100.0,
      lateralResponseLagMs: 0.0,
      turningRadiusM: 999.0,
      radiusReductionPct: 0.0,
      steeringMode: 'Neutral Tracking',
    };
  }

  // Active Rear Steer Angle Calculation:
  // v < 50 km/h: Counter-phase (Agility, parking, hairpins)
  // 50 <= v <= 80 km/h: Transition gradient window
  // v > 80 km/h: In-phase (High-speed stability, parallel translation)
  let rearSteerAngleDeg = 0.0;
  let steeringRegime: RASRegime = 'COUNTER_PHASE_AGILITY';
  let phaseRelation: 'Counter-Phase' | 'Same-Phase' | 'Neutral Tracking' = 'Counter-Phase';
  let phaseDescription = '';

  if (speedKMH < 50) {
    steeringRegime = 'COUNTER_PHASE_AGILITY';
    phaseRelation = 'Counter-Phase';
    const speedRatio = 1.0 - Math.pow(speedKMH / 50, 1.2) * 0.45;
    const steerDemand = Math.min(1.0, absFront / 15.0);
    // Rear wheels turn OPPOSITE to front wheels
    rearSteerAngleDeg = Number((-signFront * maxRasAngleDeg * steerDemand * speedRatio).toFixed(2));
    phaseDescription = 'Counter-Phase Agility Mode: Rear wheels turn opposite to front, virtually shrinking wheelbase for hairpin agility';
  } else if (speedKMH <= 80) {
    steeringRegime = 'NEUTRAL_TRANSITION';
    const t = (speedKMH - 50) / 30; // 0 to 1
    // Smooth transition curve from -1.0 to +0.8
    const blendFactor = -1.0 * (1 - t) + 0.8 * t;
    const steerDemand = Math.min(1.0, absFront / 15.0);
    rearSteerAngleDeg = Number((signFront * maxRasAngleDeg * steerDemand * blendFactor * 0.6).toFixed(2));
    phaseRelation = rearSteerAngleDeg * signFront > 0 ? 'Same-Phase' : Math.abs(rearSteerAngleDeg) < 0.05 ? 'Neutral Tracking' : 'Counter-Phase';
    phaseDescription = 'Neutral Transition Window (50-80 km/h): Rear steer blends through zero to match dynamic vehicle yaw resonance';
  } else {
    steeringRegime = 'IN_PHASE_STABILITY';
    phaseRelation = 'Same-Phase';
    const speedRatio = Math.min(1.0, 0.65 + ((speedKMH - 80) / 160) * 0.35);
    const steerDemand = Math.min(1.0, absFront / 10.0);
    // Rear wheels turn SAME DIRECTION as front wheels
    rearSteerAngleDeg = Number((signFront * maxRasAngleDeg * steerDemand * speedRatio).toFixed(2));
    phaseDescription = 'In-Phase Stability Mode: Rear wheels turn with front wheels, virtually extending wheelbase and eliminating yaw lag';
  }

  // Actuator Linear Stroke Kinematics:
  // Delta_s = L_arm * sin(delta_rear)
  const rearRad = (rearSteerAngleDeg * Math.PI) / 180;
  const actuatorStrokeMM = Number((actuatorArmLengthMM * Math.sin(rearRad)).toFixed(2));
  const actuatorStrokePct = Number(((actuatorStrokeMM / MAX_ACTUATOR_STROKE_MM) * 100).toFixed(1));
  const actuatorSlewRateDegS = Math.min(14.0, Math.abs(rearSteerAngleDeg) * 7.0);

  // Electrical Power & Mechanical Load
  const actuatorNormalLoadN = Math.round(Math.abs(actuatorStrokeMM / MAX_ACTUATOR_STROKE_MM) * 4200);
  const actuatorElectricalPowerW = Math.round(
    Math.min(850, 45 + (Math.abs(actuatorStrokeMM) / MAX_ACTUATOR_STROKE_MM) * 680)
  );

  // Virtual Wheelbase Modulation & Turning Geometry
  const frontRad = (absFront * Math.PI) / 180;
  const absRearRad = Math.abs(rearRad);
  const isCounter = frontSteer * rearSteerAngleDeg < 0;
  const isSame = frontSteer * rearSteerAngleDeg > 0;

  let virtualWheelbaseM = physicalWheelbaseM;
  if (isCounter && absRearRad > 0.001) {
    virtualWheelbaseM = Number(
      (physicalWheelbaseM * (1 - Math.tan(absRearRad) / Math.tan(frontRad))).toFixed(3)
    );
  } else if (isSame && absRearRad > 0.001) {
    virtualWheelbaseM = Number(
      (physicalWheelbaseM * (1 + Math.tan(absRearRad) / Math.tan(frontRad))).toFixed(3)
    );
  }
  const wheelbaseDeltaMM = Math.round((virtualWheelbaseM - physicalWheelbaseM) * 1000);

  // Turning Radius Calculation
  const standardTurningRadiusM = Number((physicalWheelbaseM / Math.sin(frontRad)).toFixed(2));
  let effective4WSTurningRadiusM = standardTurningRadiusM;

  if (isCounter && (Math.tan(frontRad) + Math.tan(absRearRad)) > 0.001) {
    effective4WSTurningRadiusM = Number(
      (physicalWheelbaseM / (Math.tan(frontRad) + Math.tan(absRearRad))).toFixed(2)
    );
  } else if (isSame && Math.abs(Math.tan(frontRad) - Math.tan(absRearRad)) > 0.001) {
    effective4WSTurningRadiusM = Number(
      (physicalWheelbaseM / Math.abs(Math.tan(frontRad) - Math.tan(absRearRad))).toFixed(2)
    );
  }

  const turningRadiusReductionPct = isCounter
    ? Number(
        (
          ((standardTurningRadiusM - effective4WSTurningRadiusM) / standardTurningRadiusM) *
          100
        ).toFixed(1)
      )
    : 0.0;

  // Chassis Side-Slip Angle Beta (deg) & Transient Delay
  // Scaled by front steering demand and speed
  const baseBeta = Number((1.8 * Math.min(1.5, absFront / 15.0) * Math.sqrt(speedKMH / 100)).toFixed(2));
  let chassisSideSlipBetaDeg = baseBeta;
  let lateralResponseLagMs = 110; // Standard 2WS lag

  if (isSame) {
    const suppressionFactor = Math.max(0.15, 1.0 - (Math.abs(rearSteerAngleDeg) / maxRasAngleDeg) * 0.85);
    chassisSideSlipBetaDeg = Number((baseBeta * suppressionFactor).toFixed(2));
    lateralResponseLagMs = Math.round(110 * suppressionFactor);
  } else if (isCounter) {
    chassisSideSlipBetaDeg = Number((baseBeta * 1.15).toFixed(2));
    lateralResponseLagMs = 85;
  }

  const yawRateGainPct = isCounter
    ? Math.round(100 + turningRadiusReductionPct * 1.5)
    : Math.round(100 - (absRearRad / frontRad) * 40);

  return {
    scenario,
    vehicleSpeedKMH: speedKMH,
    frontSteerAngleDeg: frontSteer,
    rearSteerAngleDeg,
    maxRasAngleDeg,
    steeringRegime,
    phaseRelation,
    phaseDescription,

    actuatorStrokeMM,
    actuatorStrokePct,
    actuatorSlewRateDegS,
    actuatorElectricalPowerW,
    actuatorNormalLoadN,

    physicalWheelbaseM,
    virtualWheelbaseM,
    wheelbaseDeltaMM,
    standardTurningRadiusM,
    effective4WSTurningRadiusM,
    turningRadiusReductionPct,

    chassisSideSlipBetaDeg,
    yawRateGainPct,
    lateralResponseLagMs,

    turningRadiusM: effective4WSTurningRadiusM,
    radiusReductionPct: turningRadiusReductionPct,
    steeringMode: phaseDescription,
  };
}
