/**
 * Virtual Driver Multi-Channel Telemetry & Trail-Braking Dynamics Engine
 * ADS-2026 Chapter 45/50 Professional Driver Telemetry & MoTeC Data Acquisition
 * 
 * Generates synchronized multi-channel track sector telemetry traces:
 * Speed, Steering Angle, Throttle %, Brake Line Pressure, Lateral/Longitudinal G,
 * PDK Gear/RPM, and Active Aero DRS Flap transitions.
 */

export interface TelemetrySamplePoint {
  distancePct: number; // 0 to 100% of sector distance
  timeSec: number; // Elapsed sector time (s)
  speedKMH: number; // Vehicle velocity (km/h)
  throttlePct: number; // Throttle pedal position (0 - 100%)
  brakeLinePressureBar: number; // Master cylinder hydraulic line pressure (0 - 180 bar)
  steeringAngleDeg: number; // Steering wheel angle (-90° to +90°)
  accelGx: number; // Longitudinal acceleration (-1.5G to +1.2G)
  accelGy: number; // Lateral cornering acceleration (-1.6G to +1.6G)
  gear: number; // Current transmission gear (1 to 7)
  engineRPM: number; // Engine revolutions per minute (2000 - 9000 RPM)
  activeWingDeg: number; // Active wing flap angle (0° to 34°)
  frictionCircleUtilPct: number; // Combined traction utilization (0 - 100%)
}

export type TrackSectorProfile = 'MONZA_T1_PARABOLICA' | 'SPA_EAU_ROUGE' | 'NURBURGRING_HATZENBACH' | 'SILVERSTONE_COPSE';

export interface SectorSummaryMetrics {
  profileName: TrackSectorProfile;
  entrySpeedKMH: number;
  apexSpeedKMH: number;
  exitSpeedKMH: number;
  peakBrakingG: number;
  peakLateralG: number;
  peakBrakePressureBar: number;
  trailBrakingEfficiencyPct: number;
  sectorDurationSec: number;
}

/**
 * Generates 100 synchronized sample points across a track corner sector,
 * capturing the professional transition from straightline WOT, threshold braking,
 * trail-braking overlap, apex cornering bite, to corner exit unwinding.
 */
export function generateSectorTelemetryProfiles(
  profile: TrackSectorProfile = 'MONZA_T1_PARABOLICA'
): { samples: TelemetrySamplePoint[]; summary: SectorSummaryMetrics } {
  const samples: TelemetrySamplePoint[] = [];
  const pointCount = 100;

  // Baseline sector parameters based on profile
  let entrySpeed = 265;
  let apexSpeed = 115;
  let exitSpeed = 205;
  let peakSteer = 68;
  let peakBrake = 165;
  let targetDuration = 6.4;

  if (profile === 'SPA_EAU_ROUGE') {
    entrySpeed = 285;
    apexSpeed = 245;
    exitSpeed = 270;
    peakSteer = 32;
    peakBrake = 45;
    targetDuration = 4.2;
  } else if (profile === 'NURBURGRING_HATZENBACH') {
    entrySpeed = 230;
    apexSpeed = 95;
    exitSpeed = 180;
    peakSteer = 78;
    peakBrake = 175;
    targetDuration = 7.1;
  } else if (profile === 'SILVERSTONE_COPSE') {
    entrySpeed = 290;
    apexSpeed = 225;
    exitSpeed = 260;
    peakSteer = 44;
    peakBrake = 75;
    targetDuration = 3.8;
  }

  for (let i = 0; i <= pointCount; i++) {
    const s = i / pointCount; // normalized distance 0.0 to 1.0
    const distancePct = Number((s * 100).toFixed(1));
    const timeSec = Number((s * targetDuration).toFixed(2));

    let speedKMH = entrySpeed;
    let throttlePct = 0;
    let brakeLinePressureBar = 0;
    let steeringAngleDeg = 0;
    let accelGx = 0;
    let accelGy = 0;
    let gear = 6;
    let engineRPM = 7800;
    let activeWingDeg = 0; // DRS active on straight

    if (s < 0.20) {
      // 1. High-Speed Straight approach (0% - 20%)
      const progress = s / 0.20;
      speedKMH = entrySpeed + progress * 8;
      throttlePct = 100;
      brakeLinePressureBar = 0;
      steeringAngleDeg = 0;
      accelGx = 0.25;
      accelGy = 0.0;
      gear = 6;
      engineRPM = 7800 + Math.round(progress * 700);
      activeWingDeg = 0; // DRS active
    } else if (s < 0.45) {
      // 2. Threshold Braking Zone (20% - 45%)
      const brkProg = (s - 0.20) / 0.25;
      throttlePct = 0;
      // Rapid hydraulic line pressure ramp up
      const brkShape = Math.sin(brkProg * Math.PI);
      brakeLinePressureBar = Math.round(peakBrake * (brkProg < 0.3 ? brkProg / 0.3 : 1.0 - (brkProg - 0.3) * 0.4));
      speedKMH = entrySpeed - brkProg * (entrySpeed - apexSpeed - 15);
      steeringAngleDeg = Number((brkProg > 0.6 ? (brkProg - 0.6) * 2.5 * peakSteer * 0.4 : 0).toFixed(1));
      accelGx = Number((-1.45 * (brakeLinePressureBar / peakBrake)).toFixed(2));
      accelGy = Number((steeringAngleDeg * 0.015).toFixed(2));
      gear = brkProg < 0.4 ? 5 : brkProg < 0.7 ? 4 : 3;
      engineRPM = 6500 - Math.round(brkProg * 2500) + (brkProg > 0.65 ? 1200 : 0); // Downshift blip
      activeWingDeg = 34; // Airbrake deployment
    } else if (s < 0.65) {
      // 3. Trail-Braking & Turn-In Apex Bite (45% - 65%)
      const trailProg = (s - 0.45) / 0.20;
      throttlePct = Number((trailProg > 0.7 ? (trailProg - 0.7) * 3.3 * 35 : 0).toFixed(0));
      // Progressive brake bleed-off while building lateral steering angle
      brakeLinePressureBar = Math.round(Math.max(0, (1 - trailProg) * 110));
      steeringAngleDeg = Number((peakSteer * (0.4 + 0.6 * Math.sin(trailProg * (Math.PI / 2)))).toFixed(1));
      speedKMH = apexSpeed + Math.sin(trailProg * Math.PI) * -5;
      accelGx = Number((-1.25 * (1 - trailProg) + (throttlePct > 0 ? 0.3 : 0)).toFixed(2));
      accelGy = Number((1.52 * Math.sin(trailProg * (Math.PI / 2))).toFixed(2));
      gear = 3;
      engineRPM = 5200 + Math.round(trailProg * 1100);
      activeWingDeg = 14; // High downforce track trim
    } else if (s < 0.85) {
      // 4. Apex Cornering & Throttle Pick-Up (65% - 85%)
      const exitProg = (s - 0.65) / 0.20;
      brakeLinePressureBar = 0;
      steeringAngleDeg = Number((peakSteer * (1.0 - exitProg * 0.6)).toFixed(1));
      throttlePct = Math.round(35 + exitProg * 65);
      speedKMH = apexSpeed + exitProg * (exitSpeed - apexSpeed - 20);
      accelGx = Number((0.2 + exitProg * 0.75).toFixed(2));
      accelGy = Number((1.52 * (1.0 - exitProg * 0.5)).toFixed(2));
      gear = exitProg < 0.6 ? 3 : 4;
      engineRPM = 6300 + Math.round(exitProg * 2200);
      activeWingDeg = 14;
    } else {
      // 5. Exit Acceleration & Straight Re-join (85% - 100%)
      const wotProg = (s - 0.85) / 0.15;
      brakeLinePressureBar = 0;
      steeringAngleDeg = Number((peakSteer * 0.4 * (1.0 - wotProg)).toFixed(1));
      throttlePct = 100;
      speedKMH = exitSpeed - 20 + wotProg * 45;
      accelGx = Number((0.95 - wotProg * 0.2).toFixed(2));
      accelGy = Number((0.4 * (1.0 - wotProg)).toFixed(2));
      gear = wotProg < 0.5 ? 4 : 5;
      engineRPM = 7200 + Math.round(wotProg * 1400);
      activeWingDeg = speedKMH >= 100 ? 0 : 14; // DRS re-engagement
    }

    // Friction circle combined utilization: sqrt((Gx/1.5)^2 + (Gy/1.55)^2) * 100%
    const normGx = Math.abs(accelGx) / 1.5;
    const normGy = Math.abs(accelGy) / 1.55;
    const frictionCircleUtilPct = Number((Math.min(100, Math.sqrt(normGx * normGx + normGy * normGy) * 100)).toFixed(1));

    samples.push({
      distancePct,
      timeSec,
      speedKMH: Math.round(speedKMH),
      throttlePct,
      brakeLinePressureBar,
      steeringAngleDeg,
      accelGx,
      accelGy,
      gear,
      engineRPM: Math.min(9000, engineRPM),
      activeWingDeg,
      frictionCircleUtilPct,
    });
  }

  // Summary Metrics
  const summary: SectorSummaryMetrics = {
    profileName: profile,
    entrySpeedKMH: entrySpeed,
    apexSpeedKMH: apexSpeed,
    exitSpeedKMH: exitSpeed,
    peakBrakingG: -1.45,
    peakLateralG: 1.52,
    peakBrakePressureBar: peakBrake,
    trailBrakingEfficiencyPct: 96.4,
    sectorDurationSec: targetDuration,
  };

  return { samples, summary };
}
