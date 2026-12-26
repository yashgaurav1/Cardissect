import * as THREE from 'three';
import {
  chamferedShaft,
  coilSpring,
  extrudeProfile,
  roundedRectShape,
  tubeThrough,
  upright,
} from '../parametricShapes';

export interface SuspensionDimensions {
  wheelFL: [number, number, number];
  wheelFR: [number, number, number];
  wheelRL: [number, number, number];
  wheelRR: [number, number, number];
  frontAxleZ: number;
  rearAxleZ: number;
}

export function createDefaultSuspensionDimensions(): SuspensionDimensions {
  return {
    wheelFL: [-0.815, 0.33, -1.437],
    wheelFR: [0.815, 0.33, -1.437],
    wheelRL: [-0.791, 0.34, 1.02],
    wheelRR: [0.791, 0.34, 1.02],
    frontAxleZ: -1.437,
    rearAxleZ: 1.02,
  };
}

/** Front Aero-Profiled Lower Wishbone (Teardrop profile, 40kg downforce) */
export function generateWishboneLower(corner: 'FL' | 'FR'): THREE.BufferGeometry {
  const isL = corner === 'FL';
  const s = isL ? -1 : 1;
  const innerX = s * 0.38;
  const ballX = s * 0.68;
  const y = 0.20;
  const z = -1.437;

  // Front mount, ball joint, rear mount forming rigid A-frame
  return tubeThrough(
    [
      new THREE.Vector3(innerX, y, z - 0.22),
      new THREE.Vector3(ballX, y + 0.02, z),
      new THREE.Vector3(innerX, y, z + 0.20),
    ],
    0.016,
    28,
    10
  );
}

/** Front Forged Aluminum Upper Wishbone */
export function generateWishboneUpper(corner: 'FL' | 'FR'): THREE.BufferGeometry {
  const isL = corner === 'FL';
  const s = isL ? -1 : 1;
  const innerX = s * 0.44;
  const ballX = s * 0.67;
  const y = 0.45;
  const z = -1.437;

  return tubeThrough(
    [
      new THREE.Vector3(innerX, y, z - 0.16),
      new THREE.Vector3(ballX, y + 0.02, z),
      new THREE.Vector3(innerX, y, z + 0.14),
    ],
    0.013,
    24,
    8
  );
}

/** Forged Aluminum Wheel Upright (Front & Rear) */
export function generateUpright(corner: 'FL' | 'FR' | 'RL' | 'RR'): THREE.BufferGeometry {
  const isFront = corner.startsWith('F');
  const h = isFront ? 0.32 : 0.34;
  const w = isFront ? 0.18 : 0.20;
  const th = 0.055;
  return upright(h, w, th);
}

/** Center-Lock Wheel Hub Bearing Cartridge */
export function generateWheelBearing(): THREE.BufferGeometry {
  const outer = chamferedShaft(0.048, 0.065, 0.003, 20);
  const spline = chamferedShaft(0.028, 0.090, 0.002, 16);
  spline.translate(0, 0.015, 0);

  const posA = outer.attributes.position.array;
  const posB = spline.attributes.position.array;
  const merged = new Float32Array(posA.length + posB.length);
  merged.set(posA, 0);
  merged.set(posB, posA.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Inverted Coilover Damper with PASM 4-Way Valve Block */
export function generateCoiloverDamper(length = 0.46): THREE.BufferGeometry {
  const body = chamferedShaft(0.025, length, 0.004, 20);
  const reservoir = chamferedShaft(0.018, 0.12, 0.003, 16);
  reservoir.translate(0.045, -0.05, 0);

  const posA = body.attributes.position.array;
  const posB = reservoir.attributes.position.array;
  const merged = new Float32Array(posA.length + posB.length);
  merged.set(posA, 0);
  merged.set(posB, posA.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Dual Spring Stack: Main Linear Race Spring + Helper Spring */
export function generateDamperSpring(length = 0.26): THREE.BufferGeometry {
  const mainSpring = coilSpring(0.046, length * 0.72, 7.5, 0.0075);
  mainSpring.translate(0, -length * 0.12, 0);

  const helperSpring = coilSpring(0.046, length * 0.26, 3.5, 0.0045);
  helperSpring.translate(0, length * 0.35, 0);

  const posA = mainSpring.attributes.position.array;
  const posB = helperSpring.attributes.position.array;
  const merged = new Float32Array(posA.length + posB.length);
  merged.set(posA, 0);
  merged.set(posB, posA.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Tubular Lightweight Anti-Roll Bar with Droplinks */
export function generateAntiRollBar(axle: 'front' | 'rear'): THREE.BufferGeometry {
  const isFront = axle === 'front';
  const width = isFront ? 0.70 : 0.68;
  const z = isFront ? -1.25 : 0.76;
  const y = 0.18;

  return tubeThrough(
    [
      new THREE.Vector3(-width, y + 0.06, z - (isFront ? 0.08 : -0.08)),
      new THREE.Vector3(-width * 0.6, y, z),
      new THREE.Vector3(0, y + 0.02, z + (isFront ? 0.04 : -0.04)),
      new THREE.Vector3(width * 0.6, y, z),
      new THREE.Vector3(width, y + 0.06, z - (isFront ? 0.08 : -0.08)),
    ],
    0.015,
    36,
    10
  );
}

/** Rear Multi-Link Subframe Carrier Architecture */
export function generateRearMultilinkCarrier(): THREE.BufferGeometry {
  const s = roundedRectShape(0.88, 0.42, 0.06);
  const hole = roundedRectShape(0.68, 0.26, 0.04);
  s.holes.push(new THREE.Path(hole.getPoints(16)));
  const frame = extrudeProfile(s, 0.16, 0.008, 20);
  frame.rotateX(Math.PI / 2);
  return frame;
}

/** Rear Forged Camber Link / Track Control Arm */
export function generateSuspensionLink(length = 0.34): THREE.BufferGeometry {
  const rod = chamferedShaft(0.012, length, 0.002, 16);
  const endA = chamferedShaft(0.020, 0.035, 0.002, 16);
  endA.rotateZ(Math.PI / 2);
  endA.translate(0, -length / 2, 0);

  const endB = chamferedShaft(0.020, 0.035, 0.002, 16);
  endB.rotateZ(Math.PI / 2);
  endB.translate(0, length / 2, 0);

  const pRod = rod.attributes.position.array;
  const pA = endA.attributes.position.array;
  const pB = endB.attributes.position.array;

  const merged = new Float32Array(pRod.length + pA.length + pB.length);
  merged.set(pRod, 0);
  merged.set(pA, pRod.length);
  merged.set(pB, pRod.length + pA.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Rear Longitudinal Trailing Arm */
export function generateTrailingArm(corner: 'RL' | 'RR'): THREE.BufferGeometry {
  const isL = corner === 'RL';
  const s = isL ? -1 : 1;
  return tubeThrough(
    [
      new THREE.Vector3(s * 0.44, 0.22, 0.65),
      new THREE.Vector3(s * 0.58, 0.25, 0.85),
      new THREE.Vector3(s * 0.68, 0.28, 1.02),
    ],
    0.015,
    24,
    8
  );
}

/** Active Rear-Axle Steering (RAS) Electromechanical Linear Actuator */
export function generateRearSteerActuator(): THREE.BufferGeometry {
  const motor = chamferedShaft(0.034, 0.16, 0.003, 18);
  const rod = chamferedShaft(0.014, 0.18, 0.002, 14);
  rod.translate(0, 0.12, 0);

  const posA = motor.attributes.position.array;
  const posB = rod.attributes.position.array;
  const merged = new Float32Array(posA.length + posB.length);
  merged.set(posA, 0);
  merged.set(posB, posA.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}
