/**
 * epasSteeringDynamics.ts
 *
 * Global Automobile Dissection Coding System (ADS-2026 Chapter 45 - Steering System)
 * High-revving benchmark vehicle: Porsche 911 GT3 RS (992)
 *
 * Implements deterministic calculation of:
 * 1. Steering column torsion bar angular deflection & optical torque sensing.
 * 2. Variable-ratio rack and pinion kinematics (14.2:1 on-center to 11.8:1 at lock).
 * 3. Kingpin caster mechanical trail & tire pneumatic trail aligning torque (Mz).
 * 4. Front slip saturation aligning torque drop (tactile understeer road-feel collapse).
 * 5. EPAS brushless assist motor boost curve, ball-screw rack force & active damping.
 * 6. Tie rod steering arm loads & rack linear displacement.
 */

export interface EPASInputState {
  handwheelAngleDeg: number;       // Driver steering wheel angle [-450° to +450°]
  handwheelTorqueNm: number;      // Driver input torque [-15 Nm to +15 Nm]
  vehicleSpeedKmh: number;         // Longitudinal vehicle speed [0 to 350 km/h]
  lateralG: number;                // Cornering acceleration [0 to 1.8 G]
  frontAxleSlipAngleDeg: number;   // Front tire slip angle [0° to 12°]
  surfaceFrictionMu?: number;      // Surface grip [0.2 to 1.15, default 1.05]
  steeringMode?: 'comfort' | 'sport' | 'track_attack'; // EPAS assist profile
}

export interface EPASStationTelemetry {
  stationId: string;
  name: string;
  angularPositionDeg: number;
  torqueNm: number;
  linearVelocityMs: number;
  forceN: number;
  temperatureC: number;
}

export interface EPASDynoPoint {
  steerAngleDeg: number;
  pinionRatio: number;
  rackStrokeMm: number;
  mechanicalTrailMm: number;
  pneumaticTrailMm: number;
  aligningTorqueMzNm: number;
  driverTorqueNm: number;
  motorAssistForceN: number;
  roadFeelScorePct: number;
}

export interface EPASCalculationResult {
  // Column & Torsion Bar
  torsionBarDeflectionDeg: number;    // Angular twist across torsion bar
  torsionBarTorqueNm: number;         // Measured torsion bar torque
  torsionBarStressMPa: number;        // Shear stress in torsion bar
  dualHallSensorVoltageV: [number, number]; // Redundant dual-channel sensor voltages (0.5V - 4.5V)

  // Rack & Pinion Kinematics
  variableSteeringRatio: number;      // e.g. 14.2 on-center to 11.8 at lock
  rackLinearDisplacementMm: number;   // Travel of steering rack from center [-78mm to +78mm]
  roadWheelAngleDeg: number;          // Actual front tire steering angle [-38° to +38°]
  ackermannCorrectionAngleDeg: number;// Dynamic inside/outside wheel delta angle

  // Kingpin Trail & Tire Aligning Torque
  casterAngleDeg: number;             // Front suspension caster (e.g. 8.5°)
  mechanicalTrailMm: number;          // Mechanical caster trail at ground (e.g. 31.4 mm)
  pneumaticTrailMm: number;           // Elastic contact patch pneumatic trail (collapses past slip limit)
  totalSteeringTrailMm: number;       // Combined trail (nm + tp)
  tireCorneringForceFyN: number;      // Lateral cornering force on front axle
  selfAligningTorqueMzNm: number;     // Physical aligning torque resisting turn-in
  understeerFeedbackDropPct: number;  // Feedback reduction due to pneumatic trail collapse (0-100%)

  // EPAS Assist Motor & Ball-Screw Dynamics
  motorAssistTorqueNm: number;        // Assist torque at motor pinion/belt
  ballScrewAssistForceN: number;      // Axial force delivered to rack by recirculating ball nut
  manualPinionForceN: number;         // Axial force delivered by driver via steering pinion
  totalRackForceN: number;            // Total resistive rack load from tie rods
  leftTieRodLoadN: number;            // Tension / compression on left tie rod
  rightTieRodLoadN: number;           // Tension / compression on right tie rod

  // Road-Feel Feedback Synthesis
  roadFeelTransparencyPct: number;    // Tactile transparency index (0% = totally numb, 100% = pure unassisted feel)
  activeDampingTorqueNm: number;      // High-speed rack stabilization & curb kickback damping
  assistModeDescription: string;

  // Multi-station telemetry for CAD visualization
  stations: EPASStationTelemetry[];

  // Dyno curve sweep for visualization
  dynoSweep: EPASDynoPoint[];
}

// Physical constants for Porsche 911 GT3 RS (992) EPAS Architecture
export const EPAS_CONSTANTS = {
  torsionBarStiffnessNmDeg: 2.45,     // Calibrated torsion bar spring rate [Nm/deg]
  torsionBarDiameterMm: 6.8,          // Precision ground spring steel torsion bar [mm]
  torsionBarLengthMm: 72.0,           // Torsion bar active span [mm]
  maxTorsionDeflectionDeg: 6.5,       // Mechanical fail-safe dog-tooth stop limit [deg]
  
  onCenterRatio: 14.2,                // Quick variable steering ratio on-center
  fullLockRatio: 11.8,                // Aggressive variable ratio at high steering lock
  maxHandwheelLockDeg: 420.0,         // Lock-to-lock steering wheel angle (approx 2.33 turns total)
  maxRoadWheelSteerDeg: 35.5,         // Maximum wheel angle at full lock
  rackStrokePerTurnMm: 46.5,          // Rack linear stroke per 360° of pinion rotation
  steeringArmLengthMm: 118.0,         // Tie-rod to kingpin steering knuckle moment arm [mm]
  
  casterAngleDeg: 8.5,                // Positive caster angle [deg]
  wheelRadiusMm: 335.0,               // Front 275/35R20 tire rolling radius [mm]
  kingpinInclinationDeg: 11.5,        // KPI angle [deg]
  scrubRadiusMm: -4.5,                // Negative scrub radius for braking stability [mm]
  pneumaticTrailZeroSlipMm: 28.5,     // Baseline pneumatic trail under linear slip [mm]
  peakSlipAngleDeg: 6.2,              // Front tire peak lateral force slip angle [deg]

  motorMaxTorqueNm: 4.8,              // Brushless DC assist motor peak torque [Nm]
  ballScrewRatioNPerNm: 1850.0,       // Ball-screw transmission ratio [N rack thrust per Nm motor torque]
  motorDampingCoeff: 0.08,            // Active high-speed flutter damping [Nm / (deg/s)]
};

export const EPAS_PRESETS = [
  {
    id: 'apex_trail_braking',
    name: 'Apex Trail-Braking Loaded Turn-In (Maximum Aligning Torque)',
    description: '140 km/h entry into Turn 4, 1.45G lateral load, heavy self-aligning feedback resistance.',
    state: {
      handwheelAngleDeg: 85,
      handwheelTorqueNm: 4.8,
      vehicleSpeedKmh: 140,
      lateralG: 1.45,
      frontAxleSlipAngleDeg: 4.8,
      surfaceFrictionMu: 1.08,
      steeringMode: 'track_attack' as const,
    },
  },
  {
    id: 'understeer_breakaway',
    name: 'High-Speed Understeer Breakaway (Tactile Steering Drop)',
    description: 'Front tires pushed past limit to 8.5° slip; pneumatic trail collapses, steering goes light.',
    state: {
      handwheelAngleDeg: 125,
      handwheelTorqueNm: 3.2,
      vehicleSpeedKmh: 115,
      lateralG: 1.25,
      frontAxleSlipAngleDeg: 8.5,
      surfaceFrictionMu: 1.05,
      steeringMode: 'sport' as const,
    },
  },
  {
    id: 'pit_lane_parking',
    name: 'Pit Lane Maneuvering & Parking Assist (Fingertip Effort)',
    description: '12 km/h maneuvering with 280° lock; maximum EPAS motor assist, minimal driver effort.',
    state: {
      handwheelAngleDeg: 280,
      handwheelTorqueNm: 1.2,
      vehicleSpeedKmh: 12,
      lateralG: 0.12,
      frontAxleSlipAngleDeg: 1.5,
      surfaceFrictionMu: 0.95,
      steeringMode: 'comfort' as const,
    },
  },
  {
    id: 'autobahn_high_speed',
    name: 'High-Speed Nürburgring Straight (Active On-Center Stability)',
    description: '280 km/h straight-line run; variable ratio 14.2:1 deadband suppression and strong damping.',
    state: {
      handwheelAngleDeg: 8,
      handwheelTorqueNm: 0.8,
      vehicleSpeedKmh: 280,
      lateralG: 0.15,
      frontAxleSlipAngleDeg: 0.4,
      surfaceFrictionMu: 1.05,
      steeringMode: 'track_attack' as const,
    },
  },
  {
    id: 'wet_surface_limit',
    name: 'Wet Surface Limit (Low Friction Trail Reduction)',
    description: 'Rain tire track condition with mu = 0.45; reduced cornering force and attenuated aligning torque.',
    state: {
      handwheelAngleDeg: 95,
      handwheelTorqueNm: 2.1,
      vehicleSpeedKmh: 85,
      lateralG: 0.65,
      frontAxleSlipAngleDeg: 5.5,
      surfaceFrictionMu: 0.45,
      steeringMode: 'sport' as const,
    },
  },
];

/**
 * Calculates variable rack and pinion ratio based on steering wheel angle.
 * Quickens smoothly from 14.2:1 on-center to 11.8:1 at full lock.
 */
export function calculateVariableSteeringRatio(handwheelAngleDeg: number): number {
  const absAngle = Math.min(Math.abs(handwheelAngleDeg), EPAS_CONSTANTS.maxHandwheelLockDeg);
  const normalizedAngle = absAngle / EPAS_CONSTANTS.maxHandwheelLockDeg;
  // Quadratic quickening profile
  const ratioDelta = (EPAS_CONSTANTS.onCenterRatio - EPAS_CONSTANTS.fullLockRatio) * Math.pow(normalizedAngle, 1.6);
  return Number((EPAS_CONSTANTS.onCenterRatio - ratioDelta).toFixed(2));
}

/**
 * Primary calculation engine for EPAS Steering Dynamics, Torsion Bar Deflection & Aligning Feedback.
 */
export function calculateEPASSteeringDynamics(input: EPASInputState): EPASCalculationResult {
  const mu = input.surfaceFrictionMu ?? 1.05;
  const mode = input.steeringMode ?? 'track_attack';
  const handwheelAngle = Math.max(-EPAS_CONSTANTS.maxHandwheelLockDeg, Math.min(EPAS_CONSTANTS.maxHandwheelLockDeg, input.handwheelAngleDeg));
  const handwheelTorque = Math.max(-15, Math.min(15, input.handwheelTorqueNm));
  const speedKmh = Math.max(0, Math.min(350, input.vehicleSpeedKmh));
  const lateralG = Math.max(0, Math.min(2.0, input.lateralG));
  const slipAngle = Math.max(0, Math.min(15, input.frontAxleSlipAngleDeg));

  // 1. Column & Torsion Bar Deflection
  const torsionBarDeflection = Math.max(
    -EPAS_CONSTANTS.maxTorsionDeflectionDeg,
    Math.min(EPAS_CONSTANTS.maxTorsionDeflectionDeg, handwheelTorque / EPAS_CONSTANTS.torsionBarStiffnessNmDeg)
  );
  const torsionBarTorque = torsionBarDeflection * EPAS_CONSTANTS.torsionBarStiffnessNmDeg;

  // Shear stress in cylindrical torsion bar: tau = (16 * T) / (pi * d^3)
  const dMeters = EPAS_CONSTANTS.torsionBarDiameterMm / 1000;
  const torsionBarStressMPa = (16 * Math.abs(torsionBarTorque)) / (Math.PI * Math.pow(dMeters, 3)) / 1e6;

  // Dual redundant Hall effect sensors (centered at 2.5V, 0.5V to 4.5V range)
  const v1 = Number((2.5 + (torsionBarDeflection / EPAS_CONSTANTS.maxTorsionDeflectionDeg) * 1.8).toFixed(3));
  const v2 = Number((2.5 - (torsionBarDeflection / EPAS_CONSTANTS.maxTorsionDeflectionDeg) * 1.8).toFixed(3));

  // 2. Variable Ratio Rack & Pinion Kinematics
  const variableRatio = calculateVariableSteeringRatio(handwheelAngle);
  const roadWheelAngle = Number((handwheelAngle / variableRatio).toFixed(2));
  
  // Rack stroke: integrated displacement
  const rackStrokeMm = Number(
    ((handwheelAngle / 360.0) * EPAS_CONSTANTS.rackStrokePerTurnMm * (EPAS_CONSTANTS.onCenterRatio / variableRatio)).toFixed(2)
  );

  // Dynamic Ackermann toe delta between inner and outer wheels
  const ackermannCorrectionAngleDeg = Number(
    (0.045 * Math.pow(Math.abs(roadWheelAngle), 1.25) * Math.sign(roadWheelAngle)).toFixed(2)
  );

  // 3. Kingpin Trail, Front Cornering Force & Self-Aligning Torque
  // Mechanical Caster Trail: nm = r_wheel * tan(caster)
  const casterRad = (EPAS_CONSTANTS.casterAngleDeg * Math.PI) / 180;
  const mechanicalTrailMm = Number((EPAS_CONSTANTS.wheelRadiusMm * Math.tan(casterRad)).toFixed(2)); // ~50.1mm

  // Pneumatic Trail tp: decreases as slip angle increases, collapses to zero at peak slip
  let pneumaticTrailMm: number;
  let understeerFeedbackDropPct = 0;
  if (slipAngle <= EPAS_CONSTANTS.peakSlipAngleDeg) {
    const fraction = slipAngle / EPAS_CONSTANTS.peakSlipAngleDeg;
    pneumaticTrailMm = Number((EPAS_CONSTANTS.pneumaticTrailZeroSlipMm * (1 - fraction * 0.75)).toFixed(2));
  } else {
    // Past limit: rapid trail collapse and slight sign reversal
    const overFraction = (slipAngle - EPAS_CONSTANTS.peakSlipAngleDeg) / 5.0;
    pneumaticTrailMm = Number((EPAS_CONSTANTS.pneumaticTrailZeroSlipMm * 0.25 * (1 - overFraction * 1.8)).toFixed(2));
    understeerFeedbackDropPct = Number(Math.min(100, Math.max(0, overFraction * 85)).toFixed(1));
  }

  const totalTrailMm = Number((mechanicalTrailMm + pneumaticTrailMm).toFixed(2));

  // Front Axle Cornering Force Fy: Pacejka-derived front lateral force
  // GT3 RS front axle carries ~38% of static 1450 kg + aero downforce
  const frontAxleMassKg = 1450 * 0.38;
  const aeroDownforceFrontN = Math.pow(speedKmh / 200, 2) * 2200; // Calibrated downforce
  const frontNormalForceN = frontAxleMassKg * 9.81 + aeroDownforceFrontN;
  const peakFyN = frontNormalForceN * mu;
  
  // Lateral force normalized by slip response
  const slipNorm = Math.min(1.0, slipAngle / EPAS_CONSTANTS.peakSlipAngleDeg);
  const tireCorneringForceFyN = Number((peakFyN * slipNorm * (lateralG / Math.max(0.1, lateralG + 0.3))).toFixed(1));

  // Self-Aligning Torque Mz = Fy * (mechanical_trail + pneumatic_trail)
  const totalTrailMeters = totalTrailMm / 1000;
  const selfAligningTorqueMz = Number((tireCorneringForceFyN * totalTrailMeters).toFixed(2));

  // 4. EPAS Assist Motor, Ball-Screw Rack Thrust & Force Equilibrium
  // Required total rack force to turn wheels against aligning torque and scrub
  const steeringArmMeters = EPAS_CONSTANTS.steeringArmLengthMm / 1000;
  const totalRackForceN = Number(
    ((selfAligningTorqueMz / steeringArmMeters) + (tireCorneringForceFyN * Math.abs(EPAS_CONSTANTS.scrubRadiusMm / 1000) * 0.15)).toFixed(1)
  );

  // Speed-dependent assist boost ratio
  let baseAssistFactor: number;
  if (speedKmh <= 20) {
    baseAssistFactor = 4.2; // High parking assist
  } else if (speedKmh <= 80) {
    baseAssistFactor = 4.2 - (speedKmh - 20) * 0.035; // Transition
  } else {
    baseAssistFactor = Math.max(1.15, 2.1 - (speedKmh - 80) * 0.0035); // High-speed firm feel
  }

  // Profile multiplier
  const profileMultiplier = mode === 'comfort' ? 1.35 : mode === 'sport' ? 1.0 : 0.78; // Track attack provides truest feedback
  const assistGain = baseAssistFactor * profileMultiplier;

  // Active rack damping to prevent kickback on curbs
  const activeDampingTorqueNm = Number((EPAS_CONSTANTS.motorDampingCoeff * (speedKmh / 100.0) * Math.abs(handwheelTorque)).toFixed(2));

  // Motor torque and ball-screw force
  const targetMotorTorque = Math.min(
    EPAS_CONSTANTS.motorMaxTorqueNm,
    Math.abs(torsionBarTorque) * assistGain
  );
  const motorAssistTorqueNm = Number(targetMotorTorque.toFixed(2));
  const ballScrewAssistForceN = Number((motorAssistTorqueNm * EPAS_CONSTANTS.ballScrewRatioNPerNm).toFixed(1));

  // Driver pinion force
  const pinionRadiusMm = (EPAS_CONSTANTS.steeringArmLengthMm / variableRatio);
  const manualPinionForceN = Number(((Math.abs(handwheelTorque) / (pinionRadiusMm / 1000))).toFixed(1));

  // Left & right tie rod loads
  const leftTieRodLoadN = Number((totalRackForceN * 0.52 + (roadWheelAngle > 0 ? 350 : -350)).toFixed(1));
  const rightTieRodLoadN = Number((totalRackForceN * 0.48 + (roadWheelAngle > 0 ? -350 : 350)).toFixed(1));

  // 5. Road-Feel Feedback Transparency
  // Pure unassisted = 100%, heavy filtering = 0%. Track attack mode preserves > 85% transparency.
  const assistAttenuation = (ballScrewAssistForceN / Math.max(1, ballScrewAssistForceN + manualPinionForceN));
  const speedPreservation = Math.min(1.0, speedKmh / 120);
  const roadFeelTransparencyPct = Number(
    Math.max(15, Math.min(96, (1.0 - assistAttenuation * 0.45 + speedPreservation * 0.25) * 100 * (mode === 'track_attack' ? 1.1 : 0.9))).toFixed(1)
  );

  const assistModeDescription =
    mode === 'track_attack'
      ? 'Motorsport Linear Track Calibration (Direct Kingpin & Mz Feel)'
      : mode === 'sport'
      ? 'Sport Dynamic Boost (Progressive Centering & Road Attenuation)'
      : 'Comfort Speed-Sensitive Hydraulic Simulation (Maximum Parking Assist)';

  // 6. Multi-Station Telemetry for CAD Visualization
  const stations: EPASStationTelemetry[] = [
    {
      stationId: 'ST.1',
      name: 'Steering Wheel & Upper Column',
      angularPositionDeg: handwheelAngle,
      torqueNm: handwheelTorque,
      linearVelocityMs: 0.12,
      forceN: handwheelTorque * 5.2,
      temperatureC: 24,
    },
    {
      stationId: 'ST.2',
      name: 'Calibrated Inconel Torsion Bar',
      angularPositionDeg: Number(torsionBarDeflection.toFixed(2)),
      torqueNm: Number(torsionBarTorque.toFixed(2)),
      linearVelocityMs: 0.08,
      forceN: Number(manualPinionForceN.toFixed(1)),
      temperatureC: 38,
    },
    {
      stationId: 'ST.3',
      name: 'Variable-Tooth Helical Pinion',
      angularPositionDeg: Number((handwheelAngle - torsionBarDeflection).toFixed(2)),
      torqueNm: Number((torsionBarTorque * 0.98).toFixed(2)),
      linearVelocityMs: 0.24,
      forceN: Number(manualPinionForceN.toFixed(1)),
      temperatureC: 52,
    },
    {
      stationId: 'ST.4',
      name: 'Recirculating Ball-Screw EPAS Nut',
      angularPositionDeg: Number((handwheelAngle * 3.4).toFixed(1)),
      torqueNm: motorAssistTorqueNm,
      linearVelocityMs: 0.35,
      forceN: ballScrewAssistForceN,
      temperatureC: 68,
    },
    {
      stationId: 'ST.5',
      name: 'Forged Steering Knuckle & Tie-Rods',
      angularPositionDeg: roadWheelAngle,
      torqueNm: selfAligningTorqueMz,
      linearVelocityMs: 0.18,
      forceN: Math.max(Math.abs(leftTieRodLoadN), Math.abs(rightTieRodLoadN)),
      temperatureC: 45,
    },
  ];

  // 7. Dyno Curve Sweep across Steering Wheel Angles (-360° to +360°)
  const dynoSweep: EPASDynoPoint[] = [];
  for (let ang = -360; ang <= 360; ang += 20) {
    const sweepRatio = calculateVariableSteeringRatio(ang);
    const sweepStroke = Number(((ang / 360.0) * EPAS_CONSTANTS.rackStrokePerTurnMm * (EPAS_CONSTANTS.onCenterRatio / sweepRatio)).toFixed(2));
    
    // Virtual slip & aligning torque for sweep plot
    const sweepWheelAngle = Math.abs(ang / sweepRatio);
    const sweepSlip = Math.min(10, sweepWheelAngle * 0.22);
    let sweepPneumatic: number;
    if (sweepSlip <= EPAS_CONSTANTS.peakSlipAngleDeg) {
      sweepPneumatic = EPAS_CONSTANTS.pneumaticTrailZeroSlipMm * (1 - (sweepSlip / EPAS_CONSTANTS.peakSlipAngleDeg) * 0.75);
    } else {
      sweepPneumatic = EPAS_CONSTANTS.pneumaticTrailZeroSlipMm * 0.25 * (1 - ((sweepSlip - EPAS_CONSTANTS.peakSlipAngleDeg) / 5) * 1.5);
    }

    const sweepFy = 6500 * (sweepSlip / EPAS_CONSTANTS.peakSlipAngleDeg) * (ang >= 0 ? 1 : -1);
    const sweepMz = sweepFy * ((mechanicalTrailMm + sweepPneumatic) / 1000);
    const sweepDriverTorque = Math.max(-12, Math.min(12, sweepMz * 0.18 + (ang / 60)));
    const sweepMotorForce = Math.abs(sweepDriverTorque) * 450;
    const sweepRoadFeel = Math.max(20, Math.min(95, 90 - Math.abs(sweepMotorForce) * 0.005));

    dynoSweep.push({
      steerAngleDeg: ang,
      pinionRatio: sweepRatio,
      rackStrokeMm: sweepStroke,
      mechanicalTrailMm: mechanicalTrailMm,
      pneumaticTrailMm: Number(sweepPneumatic.toFixed(2)),
      aligningTorqueMzNm: Number(sweepMz.toFixed(2)),
      driverTorqueNm: Number(sweepDriverTorque.toFixed(2)),
      motorAssistForceN: Number(sweepMotorForce.toFixed(1)),
      roadFeelScorePct: Number(sweepRoadFeel.toFixed(1)),
    });
  }

  return {
    torsionBarDeflectionDeg: Number(torsionBarDeflection.toFixed(2)),
    torsionBarTorqueNm: Number(torsionBarTorque.toFixed(2)),
    torsionBarStressMPa: Number(torsionBarStressMPa.toFixed(1)),
    dualHallSensorVoltageV: [v1, v2],
    variableSteeringRatio: variableRatio,
    rackLinearDisplacementMm: rackStrokeMm,
    roadWheelAngleDeg: roadWheelAngle,
    ackermannCorrectionAngleDeg,
    casterAngleDeg: EPAS_CONSTANTS.casterAngleDeg,
    mechanicalTrailMm,
    pneumaticTrailMm,
    totalSteeringTrailMm: totalTrailMm,
    tireCorneringForceFyN,
    selfAligningTorqueMzNm: selfAligningTorqueMz,
    understeerFeedbackDropPct,
    motorAssistTorqueNm,
    ballScrewAssistForceN,
    manualPinionForceN,
    totalRackForceN,
    leftTieRodLoadN,
    rightTieRodLoadN,
    roadFeelTransparencyPct,
    activeDampingTorqueNm,
    assistModeDescription,
    stations,
    dynoSweep,
  };
}
