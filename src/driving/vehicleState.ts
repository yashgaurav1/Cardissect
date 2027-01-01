import type { DrivingVehicleConfig } from './vehicleConfig';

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
  /** False once all four wheels have left the road in this lap; such a lap is timed but never kept as a best. */
  lapCounts: boolean;
  lastLapCounts: boolean;
  /** Speed along a barrier the car is rubbing, and where they touch. */
  scrapeMS: number;
  scrapeX: number;
  scrapeZ: number;
  finished: boolean;
  finishTimeSec: number | null;
  progressScore: number;
  /** False until the car first crosses the line: the run from the grid is not part of a lap. */
  lapStarted: boolean;
  /** Seconds left of a gear change, and whether the player has taken over the gearbox. */
  shiftLeftS: number;
  manualGears: boolean;
  /** How hard each axle slides, as a share of the angle where its tyres grip best. */
  slipFront: number;
  slipRear: number;
  /** Road under the car: nose-up angle in radians. */
  slopeRad: number;
  /** Sideways and forward pull in g, for the instruments and the camera. */
  latG: number;
  longG: number;
  pitchRate: number;
  rollRate: number;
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
    nextCheckpoint: 0,
    lapStartSec: 0,
    lastLapSec: null,
    bestLapSec: null,
    lapCounts: true,
    lastLapCounts: true,
    scrapeMS: 0,
    scrapeX: 0,
    scrapeZ: 0,
    finished: false,
    finishTimeSec: null,
    progressScore: 0,
    lapStarted: false,
    shiftLeftS: 0,
    manualGears: false,
    slipFront: 0,
    slipRear: 0,
    slopeRad: 0,
    latG: 0,
    longG: 0,
    pitchRate: 0,
    rollRate: 0,
  };
}
