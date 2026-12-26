import * as THREE from 'three';
import { chamferedShaft, coilSpring, extrudeProfile, roundedRectShape } from '../parametricShapes';

export interface ValvetrainParams {
  borePitch: number;
}

/** Camshaft with lobes */
export function generateCamshaft(p: ValvetrainParams): THREE.BufferGeometry {
  const length = p.borePitch * 3 + 0.06;
  const shaft = chamferedShaft(0.013, length, 0.002, 16);
  shaft.rotateX(Math.PI / 2);
  return shaft;
}

/** Titanium Head Intake Valve or Sodium-Filled Exhaust Valve */
export function generateValve(kind: 'intake' | 'exhaust'): THREE.BufferGeometry {
  const headRadius = kind === 'intake' ? 0.019 : 0.016;
  const stemRadius = kind === 'intake' ? 0.0035 : 0.004;
  const length = 0.095;

  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(headRadius, 0),
    new THREE.Vector2(headRadius, 0.002),
    new THREE.Vector2(stemRadius * 1.5, 0.012),
    new THREE.Vector2(stemRadius, length),
    new THREE.Vector2(0, length),
  ];

  return new THREE.LatheGeometry(pts, 16);
}

/** Ovate-Wire Beehive Valve Spring */
export function generateValveSpring(): THREE.BufferGeometry {
  return coilSpring(0.013, 0.038, 5.5, 0.002);
}

/** DLC Rigid Finger Follower */
export function generateFingerFollower(): THREE.BufferGeometry {
  const s = roundedRectShape(0.024, 0.012, 0.003);
  const g = extrudeProfile(s, 0.016, 0.002, 8);
  return g;
}
