import * as THREE from 'three';
import type { FleetPart } from './fleetTypes';
import { rodAngle, valveOpening, wristDistance } from './engineMotion';

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const spin = new THREE.Quaternion();

/** Moves a part from its rest pose to where the crank and wheel angles put it. `pos` and `quat` are changed in place. */
export function turnWithEngine(p: FleetPart, crank: number, wheel: number, pos: THREE.Vector3, quat: THREE.Quaternion): void {
  if (!p.motion) return;
  const { role, dir, throw: r, rodLen: l, phase = 0, bank = 0, yaw = 0, lift = 0 } = p.motion;
  let travel = 0;
  if (r && l) travel = wristDistance(crank + phase, r, l) - wristDistance(phase, r, l);
  else if (role === 'valve') travel = lift * valveOpening(crank, phase);
  if (dir) pos.set(pos.x + dir[0] * travel, pos.y + dir[1] * travel, pos.z + dir[2] * travel);

  if (role === 'rod' && r && l) quat.setFromAxisAngle(UP, yaw).multiply(spin.setFromAxisAngle(FORWARD, rodAngle(crank, phase, bank, r, l)));
  else if (role === 'crank') quat.multiply(spin.setFromAxisAngle(p.shape.kind === 'crank' ? FORWARD : UP, -crank));
  else if (role === 'cam') quat.multiply(spin.setFromAxisAngle(FORWARD, -crank / 2));
  else if (role === 'wheel') quat.multiply(spin.setFromAxisAngle(RIGHT, wheel));
}
