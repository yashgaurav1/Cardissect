/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 50 (Brakes), Chapter 60 (Thermal / Coolant), Chapter 65 (Active Aero CFD), Chapter 30 (Driveline)
 * Deterministic physics and mathematical models for 3D metrology overlays.
 */

export interface TorqueFlowMetrics {
  drivelineSpeedMPS: number;
  pulsePhase: number;
  frontTorqueSplitPct: number;
  rearTorqueSplitPct: number;
  hubPulseScale: number;
  activeLineColor: string;
}

export function calculateTorqueFlowAnimation(
  engineRPM = 6000,
  speedKMH = 150,
  gearNumber = 3,
  isAWD = false,
  timelineT = 0
): TorqueFlowMetrics {
  const vMPS = speedKMH / 3.6;
  const omegaWheel = vMPS / 0.335; // Tire radius 0.335m
  // Pulse phase advances with wheel rotation & elapsed time
  const pulseSpeed = Math.max(0.5, omegaWheel * 0.35);
  const pulsePhase = (timelineT * pulseSpeed) % 1.0;

  // Torque split
  const frontTorqueSplitPct = isAWD ? 32.0 : 0.0;
  const rearTorqueSplitPct = 100.0 - frontTorqueSplitPct;

  // Hub pulse scale oscillates slightly with torque delivery
  const hubPulseScale = Number((1.0 + 0.15 * Math.sin(pulsePhase * Math.PI * 2)).toFixed(3));
  const activeLineColor = speedKMH > 5 ? '#f59e0b' : '#78350f';

  return {
    drivelineSpeedMPS: Number(vMPS.toFixed(2)),
    pulsePhase: Number(pulsePhase.toFixed(3)),
    frontTorqueSplitPct,
    rearTorqueSplitPct,
    hubPulseScale,
    activeLineColor,
  };
}

export interface CoolantCircuitFlowMetrics {
  flowRateLMin: number;
  flowVelocityMPS: number;
  radiatorHeatRejectionKW: number;
  pulsePhase: number;
  feedLineColor: string;
  returnLineColor: string;
}

export function calculateCoolantCircuitFlow(
  engineRPM = 6000,
  coolantTempC = 92.0,
  ambientTempC = 22.0,
  vehicleSpeedKMH = 150,
  timelineT = 0
): CoolantCircuitFlowMetrics {
  // Mechanical water pump flow: 25 L/min at idle up to 185 L/min at 9000 RPM
  const flowRateLMin = Math.round(25 + (engineRPM / 9000) * 160);
  // Flow velocity in 32mm internal diameter hose
  const pipeAreaM2 = Math.PI * Math.pow(0.032 / 2, 2); // 0.000804 m2
  const flowM3S = (flowRateLMin / 1000) / 60;
  const flowVelocityMPS = Number((flowM3S / pipeAreaM2).toFixed(2));

  // Radiator heat rejection: scales with ram air airspeed and delta T
  const ramAirMS = (vehicleSpeedKMH / 3.6) * 0.85;
  const deltaT = Math.max(5, coolantTempC - ambientTempC);
  const radiatorHeatRejectionKW = Math.round(deltaT * (ramAirMS * 0.65 + flowRateLMin * 0.08));

  // Pulse animation phase
  const pulsePhase = (timelineT * (flowVelocityMPS * 1.5)) % 1.0;

  // Cold feed vs hot return colors
  const feedLineColor = '#06b6d4'; // Cool cyan (chilled from radiator)
  const returnLineColor = coolantTempC > 100 ? '#ef4444' : '#f97316'; // Hot orange-red (out of engine)

  return {
    flowRateLMin,
    flowVelocityMPS,
    radiatorHeatRejectionKW,
    pulsePhase: Number(pulsePhase.toFixed(3)),
    feedLineColor,
    returnLineColor,
  };
}

export interface BrakeThermalGlowMetrics {
  rotorTempC: number;
  glowColorHex: string;
  glowOpacity: number;
  haloRadiusScale: number;
  clampingForceKN: number;
  isGlowing: boolean;
}

export function calculateBrakeThermalColorAndGlow(
  discTempC = 450,
  accelG = 0.0
): BrakeThermalGlowMetrics {
  const isBraking = accelG < -0.2;
  const clampingForceKN = isBraking ? Number((Math.min(55, Math.abs(accelG) * 42)).toFixed(1)) : 0.0;

  let glowColorHex = '#334155'; // Cold dark metal
  let glowOpacity = 0.25;
  let haloRadiusScale = 1.0;
  let isGlowing = false;

  if (discTempC >= 850) {
    // Incandescent white-yellow
    glowColorHex = '#fef08a';
    glowOpacity = 0.95;
    haloRadiusScale = 1.35;
    isGlowing = true;
  } else if (discTempC >= 700) {
    // Bright incandescent orange
    glowColorHex = '#f97316';
    glowOpacity = 0.88;
    haloRadiusScale = 1.25;
    isGlowing = true;
  } else if (discTempC >= 520) {
    // Glowing cherry red
    glowColorHex = '#dc2626';
    glowOpacity = 0.75;
    haloRadiusScale = 1.15;
    isGlowing = true;
  } else if (discTempC >= 350) {
    // Dull dark red
    glowColorHex = '#991b1b';
    glowOpacity = 0.55;
    haloRadiusScale = 1.05;
    isGlowing = true;
  } else {
    // Warm track steel
    glowColorHex = '#475569';
    glowOpacity = 0.35;
    haloRadiusScale = 1.0;
    isGlowing = false;
  }

  return {
    rotorTempC: discTempC,
    glowColorHex,
    glowOpacity,
    haloRadiusScale,
    clampingForceKN,
    isGlowing,
  };
}

export interface ActiveAeroWakeMetrics {
  wingAngleDeg: number;
  effectiveDeflectionDeg: number;
  wakeTurbulenceFactor: number;
  venturiThroatSpeedRatio: number;
  aeroModeName: 'DRS Open (Low Drag)' | 'High-Speed Downforce' | 'Airbrake Deployment';
}

export function calculateActiveAeroWakeDeflection(
  wingAngleDeg = 12,
  speedKMH = 200,
  pitchAngleDeg = 0
): ActiveAeroWakeMetrics {
  const effectiveDeflectionDeg = Number((wingAngleDeg * 0.85).toFixed(1));

  let aeroModeName: 'DRS Open (Low Drag)' | 'High-Speed Downforce' | 'Airbrake Deployment' = 'High-Speed Downforce';
  if (wingAngleDeg <= 3) aeroModeName = 'DRS Open (Low Drag)';
  else if (wingAngleDeg >= 28) aeroModeName = 'Airbrake Deployment';

  // Wake turbulence factor increases with wing angle and speed squared
  const v = speedKMH / 3.6;
  const wingFactor = wingAngleDeg / 34;
  const wakeTurbulenceFactor = Number((0.2 + wingFactor * 0.8 + (v / 80) * 0.15).toFixed(2));

  // Venturi throat speed ratio: increases as splitter gets closer to road under nose-down pitch
  const pitchDive = Math.max(0, -pitchAngleDeg);
  const venturiThroatSpeedRatio = Number((1.25 + pitchDive * 0.14).toFixed(2));

  return {
    wingAngleDeg,
    effectiveDeflectionDeg,
    wakeTurbulenceFactor,
    venturiThroatSpeedRatio,
    aeroModeName,
  };
}
