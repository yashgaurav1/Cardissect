import * as THREE from 'three';
import { piston, connectingRod, chamferedShaft } from '../parametricShapes';

export interface PistonParams {
  boreR: number;
  rodLengthM: number;
}

/** Forged Box-in-Box Racing Piston */
export function generatePiston(p: PistonParams): THREE.BufferGeometry {
  const g = piston(p.boreR, 0.05, 24);
  // Orient piston along X axis (boxer layout horizontally opposed)
  g.rotateZ(Math.PI / 2);
  return g;
}

/** Forged Titanium Connecting Rod */
export function generateConnectingRod(p: PistonParams): THREE.BufferGeometry {
  return connectingRod(p.rodLengthM, 0.028, 0.016, 0.018);
}

/** DLC-Coated Steel Wrist Pin */
export function generateWristPin(p: PistonParams): THREE.BufferGeometry {
  const g = chamferedShaft(0.011, p.boreR * 1.5, 0.001, 16);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Low-Friction Nitrided Piston Ring Pack */
export function generatePistonRings(p: PistonParams): THREE.BufferGeometry {
  const g = chamferedShaft(p.boreR * 0.998, 0.008, 0.0005, 24);
  g.rotateZ(Math.PI / 2);
  return g;
}
