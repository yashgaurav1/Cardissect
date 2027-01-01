import type { DrivingVehicleConfig } from './vehicleConfig';

/** The parts of a car's figures that decide how hard it pulls. */
export type PullFigures = Pick<DrivingVehicleConfig,
  'powertrain' | 'drivetrain' | 'massKG' | 'peakPowerKW' | 'peakTorqueNM' | 'redlineRPM' | 'idleRPM' | 'gearRatios' | 'finalDrive' | 'wheelRadiusM' | 'dragCoeffCd' | 'frontalAreaM2' | 'topSpeedKMH' | 'shiftTimeS' | 'frontWeightPct' | 'cgHeightM' | 'wheelbaseM'>;

const LOSS = 0.9;
export const rpmAt = (cfg: PullFigures, gear: number, speedMS: number): number =>
  (Math.abs(speedMS) / cfg.wheelRadiusM) * (60 / (2 * Math.PI)) * (cfg.gearRatios[Math.max(0, gear - 1)] ?? 1) * cfg.finalDrive;

/** Torque at the crank. Shape is typical; the peak and the power it may not exceed are the record's. */
export function engineTorque(cfg: PullFigures, rpm: number): number {
  const byPower = (cfg.peakPowerKW * 1000) / Math.max(20, (rpm * 2 * Math.PI) / 60);
  if (cfg.powertrain === 'EV') return Math.min(cfg.peakTorqueNM, byPower);
  const x = Math.min(1.05, rpm / cfg.redlineRPM);
  const shape = x < 0.55 ? 0.6 + 0.4 * Math.sin((x / 0.55) * (Math.PI / 2)) : 1 - 0.55 * (x - 0.55) ** 2;
  return Math.min(cfg.peakTorqueNM * shape, byPower);
}

/** Push at the driven wheels in newtons, before the tyres have their say. */
export function wheelForce(cfg: PullFigures, gear: number, speedMS: number, throttle: number): number {
  const rpm = rpmAt(cfg, gear, speedMS);
  if (rpm > cfg.redlineRPM * 1.01) return 0; // limiter
  // Pulling away, the clutch slips and holds the engine where it makes torque
  const turning = gear <= 1 ? Math.max(rpm, cfg.redlineRPM * 0.42 * throttle, cfg.idleRPM) : rpm;
  const torque = engineTorque(cfg, turning) * throttle * (cfg.gearRatios[Math.max(0, gear - 1)] ?? 1) * cfg.finalDrive * LOSS;
  return Math.min(torque / cfg.wheelRadiusM, (cfg.peakPowerKW * 1000 * LOSS) / Math.max(2.5, Math.abs(speedMS)));
}

export const dragForce = (cfg: PullFigures, speedMS: number): number => 0.6125 * cfg.dragCoeffCd * cfg.frontalAreaM2 * speedMS * Math.abs(speedMS);
export const rollingForce = (cfg: PullFigures): number => 0.013 * cfg.massKG * 9.81;

/** The launch figure holds up to about 100 km/h and has faded out by 200. */
export function launchShare(scale: number, speedMS: number): number {
  const t = Math.min(1, Math.max(0, (speedMS - 28) / 27));
  return scale + (1 - scale) * t * t * (3 - 2 * t);
}

/** What the driven tyres pass on of a push, in newtons, with weight moving back as the car pulls `g`. */
function passedOn(cfg: PullFigures, tyreMu: number, g: number, push: number): number {
  const back = (1 - cfg.frontWeightPct / 100 + (g * cfg.cgHeightM) / cfg.wheelbaseM) * 1.1;
  const nose = cfg.frontWeightPct / 100 - (g * cfg.cgHeightM) / cfg.wheelbaseM;
  const hold = tyreMu * cfg.massKG * 9.81 * 0.98;
  if (cfg.drivetrain === 'RWD') return Math.min(push, hold * back);
  return cfg.drivetrain === 'FWD' ? Math.min(push, hold * nose) : Math.min(push * 0.4, hold * nose) + Math.min(push * 0.6, hold * back);
}

/** Seconds from rest to 100 km/h on a flat road, full throttle. */
export function timeTo100(cfg: PullFigures, tyreMu: number, scale: number): number {
  let [v, gear, shifting, t, g] = [0, 1, 0, 0, 0];
  const h = 1 / 200;
  while (v < 100 / 3.6 && t < 20) {
    if (rpmAt(cfg, gear, v) > cfg.redlineRPM * 0.975 && gear < cfg.gearRatios.length && shifting <= 0) {
      gear++;
      shifting = cfg.shiftTimeS;
    }
    shifting -= h;
    const k = launchShare(scale, v);
    const push = shifting > 0 ? 0 : passedOn(cfg, tyreMu, g, wheelForce(cfg, gear, v, 1)) * k;
    const a = (push - dragForce(cfg, v) - rollingForce(cfg)) / cfg.massKG;
    g += (a / 9.81 - g) * h * 12;
    v += a * h;
    t += h;
  }
  return t;
}

/** How much to stretch or hold back the launch so that the car reaches 100 km/h in its recorded time. */
export function fitLaunch(cfg: PullFigures, tyreMu: number, recordedS: number | null): number {
  if (!recordedS || recordedS < 1) return 1;
  let [lo, hi] = [0.3, 3.5];
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (timeTo100(cfg, tyreMu, mid) > recordedS) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
