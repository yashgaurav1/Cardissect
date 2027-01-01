import * as THREE from 'three';
import type { VehicleDynamicState } from './vehicleState';

/** Puts a car model (nose along -Z) on the road: place, heading, slope, and its body leaning on the springs. */
export function poseCar(root: THREE.Object3D, body: THREE.Object3D | null, s: VehicleDynamicState): void {
  const rough = s.speedMS < 3 ? 0 : s.surface === 'kerb' ? Math.sin(s.distanceM * 5.2) * 0.011 : s.surface === 'grass' ? Math.sin(s.distanceM * 2.1) * 0.014 + Math.sin(s.distanceM * 5.3) * 0.008
    : (Math.sin(s.distanceM * 0.83) * 0.5 + Math.sin(s.distanceM * 2.17 + 1) * 0.3) * 0.0045 * Math.min(1, s.speedMS / 30); // no road is quite flat
  root.position.set(s.x, s.y, s.z);
  root.rotation.set(s.slopeRad, s.yaw + Math.PI, 0, 'YXZ');
  if (!body) return;
  body.position.y = rough;
  body.rotation.x = THREE.MathUtils.degToRad(-s.pitchDeg);
  body.rotation.z = THREE.MathUtils.degToRad(-s.rollDeg);
}
