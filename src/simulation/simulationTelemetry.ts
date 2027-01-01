import { brakingTrace, sampleTrace, standingStartTrace } from './runTraces';

export type RunMode = 'standing_start' | 'braking_100_0' | 'circuit_lap';

export interface TelemetrySnapshot {
  speedKMH: number;
  engineRPM: number;
  activeGear: number;
  boostBar: number;
  accelG: number;
  lateralG: number;
  pitchDeg: number;
  rollDeg: number;
  steeringAngleDeg: number;
  brakeDiscTempC: number;
  tyreSurfaceTempC: number;
  tyrePressuresBar: [number, number, number, number]; // FL, FR, RL, RR
  tyreTempsC: [number, number, number, number];       // FL, FR, RL, RR
  activeAeroWingDeg: number; // 0 (low drag DRS) to 34 (airbrake)
  rideHeightFrontMM: number;
  rideHeightRearMM: number;
  oilTempC: number;
  coolantTempC: number;
  drsActive: boolean;
  /** Where speed, rpm, gear, longitudinal g and pitch came from. */
  runSource?: 'longitudinal-model' | 'scripted';

  // Multi-vehicle powertrain & luxury indicators
  powerOutputKW?: number;
  powerOutputPS?: number;
  powerReservePct?: number; // 0 to 100% (for Rolls-Royce / Bentley power reserve dial)
  motorTorqueNM?: [number, number, number, number]; // FL, FR, RL, RR (for 4-motor EV torque vectoring)
  batteryCellTempC?: number;
  batterySocPct?: number;
}

/**
 * Deterministic Longitudinal Telemetry Engine
 * Computes physically grounded telemetry based on mode, timeline T (0..1), and verified vehicle record.
 */
function computeScriptedTelemetry(mode: RunMode, t: number, vehicle?: any): TelemetrySnapshot {
  const clampedT = Math.max(0, Math.min(1, t));

  // Default parameters based on Porsche 911 GT3 RS (992) benchmark
  const topSpeedKMH = vehicle?.performance?.topSpeedKMH?.value || 296;
  const maxRPM = vehicle?.engine?.redlineRPM?.value || 9000;
  const idleRPM = 850;
  const revs = maxRPM / 9000; // the script's engine speeds were written for a 9,000 rpm engine

  const layout = vehicle?.layout || 'Rear-Engine, RWD';
  const isEV = !!vehicle && !vehicle.engine; // a hybrid still changes gear and revs like its engine

  const isHybrid = layout.includes('Hybrid');
  const isTrackCar =
    vehicle?.id?.includes('gt3') ||
    vehicle?.id?.includes('valkyrie') ||
    vehicle?.chassis?.brakes?.front?.type?.includes('Carbon');

  const peakPowerPS =
    vehicle?.engine?.peakPowerPS?.value ||
    (vehicle?.engine?.peakPowerHP?.value
      ? Math.round(vehicle.engine.peakPowerHP.value * 1.01387)
      : vehicle?.electricDrive?.combinedOutputPowerKW?.value
      ? Math.round(vehicle.electricDrive.combinedOutputPowerKW.value * 1.35962)
      : 525);

  const peakPowerKW =
    vehicle?.electricDrive?.combinedOutputPowerKW?.value ||
    vehicle?.engine?.peakPowerKW?.value ||
    Math.round(peakPowerPS * 0.735499);

  let speedKMH = 0;
  let engineRPM = idleRPM;
  let activeGear = 1;
  let accelG = 0;
  let lateralG = 0;
  let pitchDeg = 0;
  let rollDeg = 0;
  let wingDeg = 12;
  let drs = false;
  let currentPowerKW = 0;
  let currentPowerPS = 0;
  let powerReservePct: number | undefined;
  let motorTorqueNM: [number, number, number, number] | undefined;

  if (mode === 'standing_start') {
    // 0 -> Top Speed Acceleration Run
    // At t=1.0 reach exact top speed
    const progress = clampedT >= 0.999 ? 1.0 : 1 - Math.exp(-3.5 * clampedT);
    speedKMH = Math.round(progress * topSpeedKMH);

    if (isEV) {
      activeGear = 1;
      engineRPM = Math.round(speedKMH * 48);
      accelG = Number((1.35 * (1 - clampedT * 0.7)).toFixed(2));
      pitchDeg = 1.4;
      currentPowerKW = Math.round(peakPowerKW * Math.min(1, 0.4 + clampedT * 0.7));
      currentPowerPS = Math.round(currentPowerKW / 0.735499);
    } else {
      // Dynamic Gear shifting progression through PDK / dual-clutch gears
      if (speedKMH < 72) {
        activeGear = 1;
        engineRPM = Math.round(3500 * revs + (speedKMH / 72) * (maxRPM - 3500 * revs));
        accelG = Number((1.25 * (1 - speedKMH / 100)).toFixed(2));
        pitchDeg = 1.8;
      } else if (speedKMH < 118) {
        activeGear = 2;
        engineRPM = Math.round(5800 * revs + ((speedKMH - 72) / (118 - 72)) * (maxRPM - 5800 * revs));
        accelG = Number((0.85 * (1 - (speedKMH - 72) / 120)).toFixed(2));
        pitchDeg = 1.2;
      } else if (speedKMH < 164) {
        activeGear = 3;
        engineRPM = Math.round(6100 * revs + ((speedKMH - 118) / (164 - 118)) * (maxRPM - 6100 * revs));
        accelG = 0.55;
        pitchDeg = 0.8;
      } else if (speedKMH < 212) {
        activeGear = 4;
        engineRPM = Math.round(6300 * revs + ((speedKMH - 164) / (212 - 164)) * (maxRPM - 6300 * revs));
        accelG = 0.38;
        pitchDeg = 0.5;
      } else if (speedKMH < 258) {
        activeGear = 5;
        engineRPM = Math.round(6500 * revs + ((speedKMH - 212) / (258 - 212)) * (maxRPM - 6500 * revs));
        accelG = 0.24;
        pitchDeg = 0.3;
      } else if (speedKMH < 288) {
        activeGear = 6;
        engineRPM = Math.round(6800 * revs + ((speedKMH - 258) / (288 - 258)) * (maxRPM - 6800 * revs));
        accelG = 0.12;
        pitchDeg = 0.15;
      } else {
        activeGear = 7;
        engineRPM = Math.round(7200 * revs + ((speedKMH - 288) / Math.max(1, topSpeedKMH - 288)) * (maxRPM - 7200 * revs));
        accelG = 0.04;
        pitchDeg = 0.05;
      }

      const rpmFrac = Math.min(1, Math.max(0, (engineRPM - idleRPM) / (maxRPM - idleRPM)));
      currentPowerPS = Math.round(peakPowerPS * Math.max(0.3, Math.sin((rpmFrac * Math.PI) / 2)));
      currentPowerKW = Math.round(currentPowerPS * 0.735499);
    }

    // Active DRS deployment above 180 km/h in straight-line run
    if (speedKMH > 180) {
      drs = true;
      wingDeg = 0; // Flat DRS mode
    } else {
      drs = false;
      wingDeg = 8 + (speedKMH / topSpeedKMH) * 16;
    }

    powerReservePct = Math.round(Math.max(0, 100 - (currentPowerPS / peakPowerPS) * 100));
  } else if (mode === 'braking_100_0') {
    // 100 km/h -> 0 km/h Emergency Deceleration
    const initialSpeed = 100;
    speedKMH = Math.max(0, Math.round(initialSpeed * (1 - clampedT * clampedT)));
    activeGear = speedKMH > 50 ? 2 : speedKMH > 5 ? 1 : 0;
    engineRPM = Math.max(idleRPM, Math.round((speedKMH / initialSpeed) * 7500 * revs));
    
    // Track GT cars achieve severe carbon-ceramic deceleration (-1.45G); luxury sedans tuned for composure (-1.05G)
    const baseDecel = isTrackCar ? -1.45 : -1.05;
    accelG = speedKMH > 0 ? Number((baseDecel + clampedT * 0.25).toFixed(2)) : 0;
    pitchDeg = speedKMH > 0 ? (isTrackCar ? -2.4 : -1.2) : 0;
    wingDeg = speedKMH > 15 && isTrackCar ? 34 : 12; // Airbrake deployment on GT track cars
    drs = false;
    currentPowerPS = 0;
    currentPowerKW = 0;
    powerReservePct = 100;
  } else {
    // Circuit Track Lap
    if (clampedT < 0.25) {
      const subT = clampedT / 0.25;
      speedKMH = Math.round(180 + subT * 75);
      activeGear = isEV ? 1 : 5;
      engineRPM = Math.round((7200 + subT * 1500) * revs);
      accelG = 0.45;
      lateralG = 0;
      pitchDeg = 0.4;
      rollDeg = 0;
      wingDeg = 0;
      drs = true;
    } else if (clampedT < 0.45) {
      const subT = (clampedT - 0.25) / 0.2;
      speedKMH = Math.round(255 - subT * 185);
      activeGear = isEV ? 1 : 2;
      engineRPM = Math.round((8500 - subT * 3500) * revs);
      accelG = -1.45;
      lateralG = Number((subT * 0.4).toFixed(2));
      pitchDeg = -2.2;
      rollDeg = Number((subT * -0.6).toFixed(2));
      wingDeg = 34;
      drs = false;
    } else if (clampedT < 0.70) {
      const subT = (clampedT - 0.45) / 0.25;
      speedKMH = Math.round(70 + subT * 35);
      activeGear = isEV ? 1 : 2;
      engineRPM = Math.round((5200 + subT * 2200) * revs);
      accelG = 0.25;
      lateralG = Number((1.65 * Math.sin(subT * Math.PI)).toFixed(2));
      pitchDeg = 0.2;
      rollDeg = Number((1.85 * Math.sin(subT * Math.PI)).toFixed(2));
      wingDeg = 24;
      drs = false;
    } else {
      const subT = (clampedT - 0.70) / 0.3;
      speedKMH = Math.round(105 + subT * 125);
      activeGear = isEV ? 1 : 3 + Math.floor(subT * 2);
      engineRPM = Math.round((6200 + ((subT * 2) % 1) * 2600) * revs);
      accelG = Number((0.92 * (1 - subT * 0.5)).toFixed(2));
      lateralG = Number((0.6 * (1 - subT)).toFixed(2));
      pitchDeg = 1.1;
      rollDeg = Number((0.5 * (1 - subT)).toFixed(2));
      wingDeg = subT > 0.6 ? 0 : 16;
      drs = subT > 0.6;
    }

    currentPowerPS = Math.round(peakPowerPS * 0.85);
    currentPowerKW = Math.round(currentPowerPS * 0.735499);
    powerReservePct = 15;
  }

  // Calculate boost pressure
  const maxBoostBar = vehicle?.engine?.aspiration?.includes('Quad')
    ? 2.85
    : vehicle?.engine?.aspiration?.includes('Twin-Turbo')
    ? 1.75
    : vehicle?.engine?.aspiration?.includes('Turbo')
    ? 1.45
    : 0;
  const boostBar = Number((maxBoostBar * Math.min(1, Math.max(0.4, engineRPM / maxRPM))).toFixed(2));

  // 4-Wheel Motor Torque Vectoring for quad-motor hypercars (Rimac Nevera / Pininfarina Battista)
  if (isEV && (vehicle?.electricDrive?.motorCount === 4 || layout.includes('Quad-Motor'))) {
    const baseTorque = (peakPowerKW * 1000) / (4 * Math.max(1, (engineRPM || 2000) * 0.1047));
    const yawBias = lateralG * 350;
    motorTorqueNM = [
      Math.round(Math.max(0, baseTorque - yawBias)),
      Math.round(Math.max(0, baseTorque + yawBias)),
      Math.round(Math.max(0, baseTorque * 1.2 - yawBias)),
      Math.round(Math.max(0, baseTorque * 1.2 + yawBias)),
    ];
  }

  return {
    speedKMH,
    engineRPM,
    activeGear: isEV ? activeGear : Math.min(activeGear, vehicle?.transmission?.speeds ?? 7),
    boostBar,
    accelG,
    lateralG,
    pitchDeg: Number(pitchDeg.toFixed(2)),
    rollDeg: Number(rollDeg.toFixed(2)),
    steeringAngleDeg: 0,
    brakeDiscTempC: 195,
    tyreSurfaceTempC: Math.round(76 + clampedT * 22),
    tyrePressuresBar: [2.1, 2.1, 2.3, 2.3],
    tyreTempsC: [82, 82, 88, 88],
    activeAeroWingDeg: Number(wingDeg.toFixed(1)),
    rideHeightFrontMM: Math.round(98 - pitchDeg * 3),
    rideHeightRearMM: Math.round(104 + pitchDeg * 3),
    oilTempC: 102,
    coolantTempC: 86,
    drsActive: drs,
    powerOutputKW: currentPowerKW,
    powerOutputPS: currentPowerPS,
    powerReservePct,
    motorTorqueNM,
    batteryCellTempC: isEV || isHybrid ? Math.round(28 + clampedT * 16) : undefined,
    batterySocPct: isEV ? Number((96.5 - clampedT * 8.4).toFixed(1)) : undefined,
  };
}

/**
 * Run state at position t (0..1). Standing starts and 100-0 stops come from LongitudinalModel,
 * driven by the vehicle record. The lap, and cars the model cannot run (electric drive, or records
 * missing gearing, mass, aero or engine figures), use the scripted profile and say so in runSource.
 */
export function computeTelemetryAtT(mode: RunMode, t: number, vehicle?: any): TelemetrySnapshot {
  const scripted = computeScriptedTelemetry(mode, t, vehicle);
  const trace = mode === 'standing_start' ? standingStartTrace(vehicle) : mode === 'braking_100_0' ? brakingTrace(vehicle) : null;
  if (!trace || trace.steps.length === 0) return { ...scripted, runSource: 'scripted' };
  const k = sampleTrace(trace, t);
  return {
    ...scripted,
    speedKMH: Math.round(k.velocityKMH),
    engineRPM: k.engineRPM,
    activeGear: k.engagedGear,
    accelG: Number(k.accelG.toFixed(2)),
    pitchDeg: Number(k.pitchAngleDeg.toFixed(2)),
    runSource: 'longitudinal-model',
  };
}
