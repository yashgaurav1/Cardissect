import type { DrivingVehicleConfig } from './vehicleConfig';
import type { TrackDefinition } from './trackModel';
import type { VehicleControlInput, VehicleDynamicState } from './vehicleState';
import { computeAIControl } from './aiDriver';

/** How the car answers its driver. `real` keeps the tyres to what the record supports; the other two grip harder, for the pleasure of it. */
export type Handling = 'assisted' | 'sport' | 'real';

/** Sideways grip over the real tyre's. */
export const SPORT_GRIP = 1.75;

export function withHandling(cfg: DrivingVehicleConfig, handling: Handling): DrivingVehicleConfig {
  const cornerGrip = handling === 'real' ? 1 : SPORT_GRIP;
  return cfg.cornerGrip === cornerGrip ? cfg : { ...cfg, cornerGrip };
}

/** Assisted driving: brakes for the corner ahead and leans the wheel towards the road. The driver always has the larger say. */
export function assist(s: VehicleDynamicState, input: VehicleControlInput, cfg: DrivingVehicleConfig, track: TrackDefinition): VehicleControlInput {
  if (input.handbrake || s.gear === 0 || s.speedMS < 6) return input;
  const own = computeAIControl(s, cfg, track, 'intermediate', []);
  const facing = track.samples[Math.floor(s.trackS * track.samples.length) % track.samples.length];
  if (Math.sin(s.yaw) * facing.tx + Math.cos(s.yaw) * facing.tz < 0.3) return input; // turned round: leave it to the driver
  const share = input.steer === 0 ? 0.6 : 0.4;
  return {
    ...input,
    steer: Math.max(-1, Math.min(1, input.steer * (1 - share * 0.55) + own.steer * share)),
    throttle: own.brake > 0 ? 0 : input.throttle,
    brake: Math.max(input.brake, own.brake),
  };
}

/** Highest speed in m/s at each place ahead that still leaves room to slow for the corners after it. */
export function cornerLimits(cfg: DrivingVehicleConfig, track: TrackDefinition, from: number, count: number): number[] {
  const list = track.samples;
  const step = track.lengthM / list.length;
  const grip = cfg.tyreMu * cfg.cornerGrip * 9.81 * 0.74;
  const far = count + 40;
  const out = new Array<number>(far);
  let next = Infinity;
  for (let i = far - 1; i >= 0; i--) {
    const corner = Math.sqrt(grip / Math.max(1e-4, Math.abs(list[(from + i) % list.length].lineCurvature)));
    next = out[i] = Math.min(corner, Math.sqrt(next * next + 2 * grip * 0.62 * step));
  }
  return out.slice(0, count);
}
