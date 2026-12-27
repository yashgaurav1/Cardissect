import { projectOntoTrack, sampleTrackAt, type TrackDefinition } from './trackModel';
import type { DrivingVehicleConfig } from './vehicleConfig';
import type { VehicleControlInput, VehicleDynamicState } from './vehicleDynamics';

export type AIDifficulty = 'beginner' | 'intermediate' | 'expert';

const DIFFICULTY_SPEED: Record<AIDifficulty, number> = {
  beginner: 0.72,
  intermediate: 0.88,
  expert: 0.99,
};

/**
 * Pure racing-line AI driver outputting the same VehicleControlInput interface as a human player.
 * Computes lookahead curvature speed planning and smooth lateral opponent avoidance.
 */
export function computeAIControl(
  state: VehicleDynamicState,
  cfg: DrivingVehicleConfig,
  track: TrackDefinition,
  difficulty: AIDifficulty,
  others: VehicleDynamicState[],
  laneOffsetM = 0
): VehicleControlInput {
  const proj = projectOntoTrack(track, state.x, state.z);
  const lookAheadS = 0.032 + Math.min(0.04, (state.speedMS / 90) * 0.035);
  const targetSample = sampleTrackAt(track, proj.s + lookAheadS);
  const farSample = sampleTrackAt(track, proj.s + lookAheadS * 1.9);

  // Lateral avoidance when another vehicle is directly ahead
  let avoidOffset = laneOffsetM;
  for (const o of others) {
    if (o === state) continue;
    const dx = o.x - state.x;
    const dz = o.z - state.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 11) {
      const fwdDot = dx * Math.sin(state.yaw) + dz * Math.cos(state.yaw);
      if (fwdDot > 0.5) {
        const rightDot = dx * Math.cos(state.yaw) - dz * Math.sin(state.yaw);
        avoidOffset += rightDot >= 0 ? -3.0 : 3.0;
      }
    }
  }
  avoidOffset = Math.max(-track.roadHalfM * 0.65, Math.min(track.roadHalfM * 0.65, avoidOffset));

  const tx = targetSample.x + targetSample.nx * avoidOffset;
  const tz = targetSample.z + targetSample.nz * avoidOffset;
  const desiredYaw = Math.atan2(tx - state.x, tz - state.z);
  let yawErr = desiredYaw - state.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;

  const steer = Math.max(-1, Math.min(1, yawErr * 2.1));

  // Corner braking speed planning from upcoming track curvature
  const maxCurv = Math.max(Math.abs(targetSample.curvature), Math.abs(farSample.curvature), 0.002);
  const cornerRadius = 1 / maxCurv;
  const maxGripSpeed = Math.sqrt(Math.max(120, cfg.tyreMu * 9.81 * cornerRadius));
  const targetSpeedMS = Math.min(cfg.topSpeedKMH / 3.6, maxGripSpeed) * DIFFICULTY_SPEED[difficulty];

  const speedDiff = targetSpeedMS - state.speedMS;
  const throttle = speedDiff > 1.0 ? Math.min(1, speedDiff / 8) : speedDiff > -1.5 ? 0.35 : 0;
  const brake = speedDiff < -2.0 ? Math.min(1, Math.abs(speedDiff + 1.5) / 14) : 0;

  return { throttle, brake, steer, handbrake: false };
}
