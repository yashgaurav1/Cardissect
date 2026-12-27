import type { DrivingVehicleConfig } from './vehicleConfig';
import { projectOntoTrack, type TrackDefinition } from './trackModel';

export type SurfaceKind = 'asphalt' | 'kerb' | 'grass';

export interface VehicleDamageState {
  front: number; // 0..1
  rear: number; // 0..1
  left: number; // 0..1
  right: number; // 0..1
  suspension: number; // 0..1
  alignmentPullRad: number;
  lastImpactMS: number;
  lastImpactZone: 'front' | 'rear' | 'left' | 'right' | null;
}

export interface VehicleControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (+1 = left, -1 = right)
  handbrake: boolean;
  gearShift?: -1 | 0 | 1; // optional manual shift
}

export interface VehicleDynamicState {
  x: number;
  y: number;
  z: number;
  yaw: number; // radians; forward = [sin(yaw), 0, cos(yaw)]
  vx: number;
  vz: number;
  speedMS: number;
  speedKMH: number;
  yawRate: number;
  rpm: number;
  gear: number; // 0 = R, 1..N = forward
  steerAngleRad: number;
  wheelSpinRad: number;
  pitchDeg: number;
  rollDeg: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  engineRunning: boolean;
  headlightsOn: boolean;
  indicators: -1 | 0 | 1;
  distanceM: number;
  engineTempC: number;
  oilTempC: number;
  fuelPct: number;
  absActive: boolean;
  tcActive: boolean;
  surface: SurfaceKind;
  damage: VehicleDamageState;
  trackS: number;
  lap: number;
  nextCheckpoint: number;
  lapStartSec: number;
  lastLapSec: number | null;
  bestLapSec: number | null;
  finished: boolean;
  finishTimeSec: number | null;
  progressScore: number;
}

export function createZeroDamage(): VehicleDamageState {
  return { front: 0, rear: 0, left: 0, right: 0, suspension: 0, alignmentPullRad: 0, lastImpactMS: 0, lastImpactZone: null };
}

export function createInitialVehicleState(x: number, z: number, yaw: number, cfg: DrivingVehicleConfig): VehicleDynamicState {
  return {
    x,
    y: 0,
    z,
    yaw,
    vx: 0,
    vz: 0,
    speedMS: 0,
    speedKMH: 0,
    yawRate: 0,
    rpm: cfg.idleRPM,
    gear: 1,
    steerAngleRad: 0,
    wheelSpinRad: 0,
    pitchDeg: 0,
    rollDeg: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    engineRunning: true,
    headlightsOn: true,
    indicators: 0,
    distanceM: 0,
    engineTempC: 72,
    oilTempC: 76,
    fuelPct: 100,
    absActive: false,
    tcActive: false,
    surface: 'asphalt',
    damage: createZeroDamage(),
    trackS: 0,
    lap: 1,
    nextCheckpoint: 1,
    lapStartSec: 0,
    lastLapSec: null,
    bestLapSec: null,
    finished: false,
    finishTimeSec: null,
    progressScore: 0,
  };
}

function torqueAtRpm(cfg: DrivingVehicleConfig, rpm: number): number {
  if (cfg.powertrain === 'EV') {
    const r = rpm / Math.max(1, cfg.redlineRPM);
    return cfg.peakTorqueNM * (r < 0.4 ? 1.0 : Math.max(0.45, 1.25 - r * 0.8));
  }
  const r = Math.max(0, Math.min(1, (rpm - cfg.idleRPM) / Math.max(1, cfg.redlineRPM - cfg.idleRPM)));
  return cfg.peakTorqueNM * (0.64 + 0.36 * Math.sin(r * Math.PI * 0.82));
}

/** Fixed-timestep 120 Hz sub-stepped 4-wheel bicycle + weight-transfer + collision solver. */
export function stepVehicleDynamics(
  state: VehicleDynamicState,
  input: VehicleControlInput,
  cfg: DrivingVehicleConfig,
  track: TrackDefinition,
  dt: number,
  raceTimeSec: number,
  totalLaps = 2
): VehicleDynamicState {
  const subSteps = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 120))));
  const h = dt / subSteps;
  const s: VehicleDynamicState = { ...state, damage: { ...state.damage, lastImpactMS: 0 } };

  const throttle = s.engineRunning ? Math.max(0, Math.min(1, input.throttle)) : 0;
  const brake = Math.max(0, Math.min(1, input.brake));
  const steerCmd = Math.max(-1, Math.min(1, input.steer));
  const handbrake = !!input.handbrake;
  let absTrig = false;
  let tcTrig = false;

  for (let k = 0; k < subSteps; k++) {
    const fwdX = Math.sin(s.yaw);
    const fwdZ = Math.cos(s.yaw);
    const rightX = Math.cos(s.yaw);
    const rightZ = -Math.sin(s.yaw);

    const vLong = s.vx * fwdX + s.vz * fwdZ;
    const vLat = s.vx * rightX + s.vz * rightZ;
    const absV = Math.hypot(vLong, vLat);

    // Speed-sensitive Ackermann steering + alignment pull from suspension damage
    const maxSteerRad = (cfg.maxSteerDeg * Math.PI) / 180;
    const speedLimitFactor = 1 / (1 + Math.abs(vLong) * 0.036);
    const targetSteer = steerCmd * maxSteerRad * speedLimitFactor + s.damage.alignmentPullRad;
    s.steerAngleRad += (targetSteer - s.steerAngleRad) * Math.min(1, h * 11);

    // Gear & RPM coupling
    const isReversing = vLong < -0.5 || (Math.abs(vLong) < 0.8 && brake > 0.25 && throttle < 0.1);
    const gearRatio = isReversing ? 3.2 : (cfg.gearRatios[Math.max(0, s.gear - 1)] ?? 1.0);
    const wheelRpm = (Math.abs(vLong) / (2 * Math.PI * cfg.wheelRadiusM)) * 60;
    const coupledRpm = wheelRpm * gearRatio * cfg.finalDrive;

    if (!s.engineRunning) {
      s.rpm = Math.max(0, s.rpm - 1800 * h);
    } else if (cfg.powertrain === 'EV') {
      s.gear = isReversing ? 0 : 1;
      s.rpm = Math.min(cfg.redlineRPM, coupledRpm);
    } else {
      if (isReversing) {
        s.gear = 0;
      } else if (s.gear === 0) {
        s.gear = 1;
      }
      const targetRpm = Math.max(cfg.idleRPM + throttle * 1600, Math.min(cfg.redlineRPM, coupledRpm));
      s.rpm += (targetRpm - s.rpm) * Math.min(1, h * 14);
      if (!isReversing && s.rpm > cfg.redlineRPM * 0.94 && s.gear < cfg.gearRatios.length && throttle > 0.2) {
        s.gear += 1;
      } else if (!isReversing && s.rpm < cfg.redlineRPM * 0.44 && s.gear > 1) {
        s.gear -= 1;
      }
    }

    // Tractive & braking forces (derated if front/suspension damage is severe)
    const powerScale = 1 - Math.min(0.28, s.damage.front * 0.16 + s.damage.suspension * 0.14);
    const effRatio = gearRatio * cfg.finalDrive * 0.92 * powerScale;
    const driveTorque = s.engineRunning ? torqueAtRpm(cfg, s.rpm) * throttle * effRatio : 0;
    let fLong = isReversing
      ? -brake * cfg.peakTorqueNM * 2.2 / cfg.wheelRadiusM
      : driveTorque / cfg.wheelRadiusM;

    if (!isReversing && brake > 0) {
      const sign = vLong >= 0 ? -1 : 1;
      fLong += sign * brake * cfg.brakeForceN;
    }
    if (handbrake && absV > 0.2) {
      fLong -= Math.sign(vLong) * cfg.brakeForceN * 0.45;
    }

    // Engine braking & aero drag + rolling resistance
    const dragN = 0.5 * 1.225 * cfg.dragCoeffCd * cfg.frontalAreaM2 * vLong * Math.abs(vLong);
    const rollingN = 0.015 * cfg.massKG * 9.81 * Math.sign(vLong);
    const engineBrakeN = s.engineRunning && throttle < 0.05 && Math.abs(vLong) > 1.5 ? -Math.sign(vLong) * 320 : 0;
    fLong += engineBrakeN - dragN - rollingN;

    // Surface-dependent grip & aero downforce
    const preProj = projectOntoTrack(track, s.x, s.z);
    const absLat = Math.abs(preProj.lateral);
    s.surface = absLat > track.roadHalfM + 1.0 ? 'grass' : absLat > track.roadHalfM - 0.1 ? 'kerb' : 'asphalt';
    const surfaceGrip = s.surface === 'grass' ? 0.62 : s.surface === 'kerb' ? 0.92 : 1.0;

    const downforceN = (cfg.downforceMaxKG * 9.81) * Math.min(1.4, (absV * 3.6 / 285) ** 2);
    const totalFz = cfg.massKG * 9.81 + downforceN;
    const mu = cfg.tyreMu * surfaceGrip * (handbrake ? 0.84 : 1.0) * (1 - s.damage.suspension * 0.15);
    const maxLongForce = totalFz * mu * (cfg.drivetrain === 'AWD' ? 1.08 : 0.94);
    if (fLong > maxLongForce) tcTrig = true;
    if (fLong < -maxLongForce && brake > 0.5) absTrig = true;
    fLong = Math.max(-maxLongForce, Math.min(maxLongForce, fLong));

    // Lateral cornering & bicycle yaw dynamics
    const steerLat = Math.abs(vLong) > 0.4 ? Math.sin(s.steerAngleRad) * vLong * 3.2 : 0;
    const latGripFactor = handbrake ? 2.8 : 7.4;
    const fLat = Math.max(-totalFz * mu, Math.min(totalFz * mu, (-vLat * latGripFactor + steerLat) * cfg.massKG * 0.9));

    const axLocal = fLong / cfg.massKG;
    const azLatLocal = fLat / cfg.massKG;
    const axWorld = axLocal * fwdX + azLatLocal * rightX;
    const azWorld = axLocal * fwdZ + azLatLocal * rightZ;

    s.vx += axWorld * h;
    s.vz += azWorld * h;

    // Top speed cap + rest deadband
    const topMS = cfg.topSpeedKMH / 3.6;
    const nextSpd = Math.hypot(s.vx, s.vz);
    if (nextSpd > topMS) {
      const kScale = topMS / nextSpd;
      s.vx *= kScale;
      s.vz *= kScale;
    }
    if (nextSpd < 0.08 && throttle < 0.05 && brake < 0.1) {
      s.vx = 0;
      s.vz = 0;
    }

    // Yaw rate from bicycle geometry (front/rear weight bias subtly shapes oversteer)
    const biasMod = 1 + (50 - cfg.frontWeightPct) * 0.008;
    const targetYawRate = Math.abs(vLong) > 0.25 ? (vLong / cfg.wheelbaseM) * Math.tan(s.steerAngleRad) * biasMod : 0;
    s.yawRate += (targetYawRate - s.yawRate) * Math.min(1, h * 9);
    s.yaw += s.yawRate * h;

    s.x += s.vx * h;
    s.z += s.vz * h;
    s.distanceM += absV * h;
    s.wheelSpinRad += (vLong / cfg.wheelRadiusM) * h;

    // Physics-based impulse barrier collision & staged damage
    const proj = projectOntoTrack(track, s.x, s.z);
    if (Math.abs(proj.lateral) > proj.sample.barrierHalf) {
      const sign = Math.sign(proj.lateral);
      s.x = proj.sample.x + proj.sample.nx * sign * proj.sample.barrierHalf;
      s.z = proj.sample.z + proj.sample.nz * sign * proj.sample.barrierHalf;
      const vn = s.vx * proj.sample.nx + s.vz * proj.sample.nz;
      const impactMS = vn * sign > 0 ? vn * sign : 0;
      if (impactMS > 0.15) {
        const isTyreBarrier = Math.abs(proj.sample.curvature) > 0.0065;
        const restitution = isTyreBarrier ? 0.08 : 0.18;
        s.vx -= (1 + restitution) * vn * proj.sample.nx;
        s.vz -= (1 + restitution) * vn * proj.sample.nz;
        // Tangential friction scrub + angular yaw impulse
        s.vx *= 0.88;
        s.vz *= 0.88;
        s.yawRate += -sign * Math.min(2.4, impactMS * 0.12);

        if (impactMS > 2.2) {
          const sev = Math.min(0.65, (impactMS - 2.0) / 26);
          const fwdDot = fwdX * (-proj.sample.nx * sign) + fwdZ * (-proj.sample.nz * sign);
          const zone: 'front' | 'rear' | 'left' | 'right' =
            fwdDot > 0.45 ? 'front' : fwdDot < -0.45 ? 'rear' : sign > 0 ? 'left' : 'right';
          s.damage[zone] = Math.min(1, s.damage[zone] + sev);
          if (impactMS > 6.5) {
            s.damage.suspension = Math.min(1, s.damage.suspension + sev * 0.6);
            s.damage.alignmentPullRad = Math.max(-0.045, Math.min(0.045, s.damage.alignmentPullRad + (zone === 'left' ? -0.012 : 0.012) * sev));
          }
          if (impactMS > s.damage.lastImpactMS) {
            s.damage.lastImpactMS = impactMS;
            s.damage.lastImpactZone = zone;
          }
        }
      }
    }

    // Checkpoint & Lap tracking (prevents lap skipping)
    s.trackS = proj.s;
    const cpIdx = Math.floor(proj.s * track.checkpointCount) % track.checkpointCount;
    if (cpIdx === 0 && s.nextCheckpoint === 0 && s.lap >= 1) {
      const lapDur = raceTimeSec - s.lapStartSec;
      if (lapDur > 4) {
        s.lastLapSec = lapDur;
        s.bestLapSec = s.bestLapSec === null ? lapDur : Math.min(s.bestLapSec, lapDur);
        s.lapStartSec = raceTimeSec;
        if (s.lap >= totalLaps && !s.finished) {
          s.finished = true;
          s.finishTimeSec = raceTimeSec;
        } else {
          s.lap += 1;
        }
        s.nextCheckpoint = 1;
      }
    } else if (cpIdx === s.nextCheckpoint && s.nextCheckpoint !== 0) {
      s.nextCheckpoint = (s.nextCheckpoint + 1) % track.checkpointCount;
    }

    s.pitchDeg = Math.max(-4, Math.min(4, (-axLocal / 9.81) * 2.1));
    s.rollDeg = Math.max(-5, Math.min(5, (azLatLocal / 9.81) * 2.4));
  }

  // Thermal & energy simulation
  const load = throttle * (s.rpm / Math.max(1, cfg.redlineRPM));
  const targetEngineC = s.engineRunning ? 84 + load * 16 - Math.min(8, s.speedMS * 0.12) : 45;
  s.engineTempC += (targetEngineC - s.engineTempC) * Math.min(1, dt * 0.15);
  s.oilTempC += (targetEngineC + 6 - s.oilTempC) * Math.min(1, dt * 0.09);
  if (s.engineRunning && throttle > 0.05) {
    s.fuelPct = Math.max(0, s.fuelPct - (0.004 + load * 0.014) * dt);
  }

  s.speedMS = Math.hypot(s.vx, s.vz);
  s.speedKMH = s.speedMS * 3.6;
  s.throttle = throttle;
  s.brake = brake;
  s.handbrake = handbrake;
  s.absActive = absTrig;
  s.tcActive = tcTrig;
  s.progressScore = (s.lap - 1) + s.trackS;
  return s;
}

/** Resolves elastic-plastic car-to-car sphere collision and returns relative impact speed (m/s). */
export function resolveCarCollision(a: VehicleDynamicState, b: VehicleDynamicState, massA: number, massB: number): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  const minDist = 2.35;
  if (dist >= minDist || dist < 0.001) return 0;

  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDist - dist;
  const totalMass = massA + massB;
  a.x -= nx * overlap * (massB / totalMass);
  a.z -= nz * overlap * (massB / totalMass);
  b.x += nx * overlap * (massA / totalMass);
  b.z += nz * overlap * (massA / totalMass);

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const velAlongNormal = rvx * nx + rvz * nz;
  if (velAlongNormal > 0) return 0;

  const impactSpeed = -velAlongNormal;
  const restitution = 0.25;
  const j = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);
  a.vx -= (j / massA) * nx;
  a.vz -= (j / massA) * nz;
  b.vx += (j / massB) * nx;
  b.vz += (j / massB) * nz;

  if (impactSpeed > 2.0) {
    const sev = Math.min(0.45, (impactSpeed - 2.0) / 24);
    a.damage.front = Math.min(1, a.damage.front + sev);
    a.damage.lastImpactMS = Math.max(a.damage.lastImpactMS, impactSpeed);
    a.damage.lastImpactZone = 'front';
    b.damage.rear = Math.min(1, b.damage.rear + sev);
    b.damage.lastImpactMS = Math.max(b.damage.lastImpactMS, impactSpeed);
    b.damage.lastImpactZone = 'rear';
  }
  return impactSpeed;
}
