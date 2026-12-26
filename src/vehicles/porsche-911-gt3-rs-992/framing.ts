import { ModelManifest } from '../../types/modelManifest';

export interface CameraFrame {
  cam: [number, number, number];
  look: [number, number, number];
}

/**
 * Derives dynamic camera frame targets and look-at points for the vehicle's systems
 * directly from the model manifest hardpoints and bounding dimensions.
 */
export function deriveFrames(manifest: ModelManifest): Record<string, CameraFrame> {
  const hp = manifest.hardpoints;
  const eng = hp.engineOrigin ?? [0, 0.5, 1.7];
  const gbx = hp.gearboxOrigin ?? [0, 0.4, 1.2];
  const wf = hp.wheelFrontRight ?? [1.025, 0.408, -1.469];
  const wr = hp.wheelRearRight ?? [1.034, 0.408, 1.47];
  const radZ = (hp.wheelFrontLeft ? hp.wheelFrontLeft[2] : -1.47) - 0.43;

  return {
    // 20: Engine & valvetrain
    '20': {
      cam: [2.6, eng[1] + 1.2, eng[2] + 1.8],
      look: [0, eng[1] + 0.05, eng[2]],
    },
    // 30: Transmission & Driveline
    '30': {
      cam: [2.4, gbx[1] + 0.8, gbx[2] - 1.6],
      look: [0, gbx[1], gbx[2]],
    },
    // 35: Exhaust system
    '35': {
      cam: [2.4, eng[1] + 0.6, eng[2] + 1.8],
      look: [0, eng[1] - 0.1, eng[2] + 0.3],
    },
    // 40: Front suspension
    '40': {
      cam: [2.8, wf[1] + 0.7, wf[2] - 1.1],
      look: [wf[0] * 0.85, wf[1], wf[2]],
    },
    // 45: Steering rack
    '45': {
      cam: [2.4, wf[1] + 0.8, wf[2] - 1.3],
      look: [0.3, wf[1], wf[2] + 0.1],
    },
    // 50: Brakes
    '50': {
      cam: [2.6, wf[1] + 0.5, wf[2] - 0.9],
      look: [wf[0], wf[1], wf[2]],
    },
    // 55: Wheels
    '55': {
      cam: [2.8, wf[1] + 0.5, wf[2] - 1.1],
      look: [wf[0], wf[1], wf[2]],
    },
    // 60: Cooling / Centre radiator
    '60': {
      cam: [2.4, 2.7, radZ - 2.7],
      look: [0, 0.42, radZ],
    },
    // 70: Fuel system (composite cell behind front axle)
    '70': {
      cam: [2.2, 1.8, -1.6],
      look: [0, 0.40, -0.80],
    },
    // 65: Aerodynamics / Rear wing
    '65': {
      cam: [2.4, 1.9, wr[2] + 2.5],
      look: [0, 1.0, wr[2] + 0.4],
    },
    // 80: Bus transceivers & electrical
    '80': {
      cam: [1.6, 1.5, 0.9],
      look: [0, 0.65, 0],
    },
    // 10: Chassis structure
    '10': {
      cam: [3.4, 1.8, 0],
      look: [0, 0.6, 0],
    },
  };
}
