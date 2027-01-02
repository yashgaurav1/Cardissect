import type { DrivingVehicleConfig } from './vehicleConfig';
import { projectOntoTrack, type TrackDefinition } from './trackModel';
import { steerLimit, type VehicleControlInput, type VehicleDynamicState } from './vehicleDynamics';

export type AIDifficulty = 'beginner' | 'intermediate' | 'expert';

/** Share of the tyres' grip each driver dares to use in corners and under braking. */
const NERVE: Record<AIDifficulty, number> = { beginner: 0.55, intermediate: 0.74, expert: 0.86 };

/** Fastest speed from here on that still lets the car slow for everything ahead on the racing line. */
export function safeSpeed(cfg: DrivingVehicleConfig, track: TrackDefinition, index: number, speedMS: number, nerve: number): number {
  const list = track.samples;
  const step = track.lengthM / list.length;
  const grip = cfg.tyreMu * cfg.cornerGrip * 9.81 * nerve;
  const reach = Math.min(list.length / 2, Math.ceil((40 + (speedMS * speedMS) / (2 * grip * 0.68)) / step) + 4);
  let most = cfg.topSpeedKMH / 3.6;
  for (let i = 0; i < reach; i++) {
    const corner = grip / Math.max(1e-4, Math.abs(list[(index + i) % list.length].lineCurvature));
    most = Math.min(most, Math.sqrt(corner + 2 * grip * 0.68 * Math.max(0, i * step - 6)));
  }
  return most;
}

/** Drives the racing line through the same controls as a player: aims ahead, brakes for the corner it can see, and moves over for other cars. */
export function computeAIControl(
  state: VehicleDynamicState,
  cfg: DrivingVehicleConfig,
  track: TrackDefinition,
  difficulty: AIDifficulty,
  others: VehicleDynamicState[],
  laneOffsetM = 0,
  /** 1 = drives as well as it can; a little less when the player has dropped far behind. */
  effort = 1
): VehicleControlInput {
  const here = projectOntoTrack(track, state.x, state.z);
  const list = track.samples;
  const step = track.lengthM / list.length;
  const soon = list[(here.index + Math.round((state.speedMS * 0.12) / step)) % list.length];

  let aside = state.lapStarted ? 0 : laneOffsetM;
  for (const o of others) {
    if (o === state) continue;
    const [dx, dz] = [o.x - state.x, o.z - state.z];
    const front = dx * Math.sin(state.yaw) + dz * Math.cos(state.yaw);
    const gap = Math.hypot(dx, dz);
    if (front < -1 || gap > 9 + state.speedMS * 0.5) continue;
    const toRight = -(dx * Math.cos(state.yaw) - dz * Math.sin(state.yaw));
    if (Math.abs(toRight) < 2.6) aside += toRight >= 0 ? -3 : 3;
  }
  const room = track.roadHalfM - 1.2;
  const wanted = Math.max(-room, Math.min(room, here.sample.line + aside));
  // Turn as much as the line bends, then close the gap to it: nose first, then sideways
  const turned = soon.lineYaw - state.yaw;
  const nose = Math.atan2(Math.sin(turned), Math.cos(turned));
  const wide = Math.max(-3, Math.min(3, here.lateral - wanted));
  const angle = -soon.lineCurvature * cfg.wheelbaseM * 1.15 + nose * 0.75 + Math.atan((wide * 0.9) / (6 + state.speedMS));
  const steer = Math.max(-1, Math.min(1, angle / steerLimit(cfg, state.speedMS)));

  const spare = safeSpeed(cfg, track, here.index, state.speedMS, NERVE[difficulty] * effort) - state.speedMS;
  const throttle = spare > 0 ? Math.min(1, 0.25 + spare / 5) * (1 - Math.min(0.5, Math.abs(steer) * 0.35)) : 0;
  const brake = spare < -0.8 ? Math.min(1, (-spare - 0.5) / 5) : 0;
  return { throttle, brake, steer, handbrake: false };
}
