import * as THREE from 'three';
import {
  bellows,
  caliper,
  chamferedShaft,
  coilSpring,
  strut,
  tubeThrough,
  upright,
  roundedRectShape,
  extrudeProfile,
} from './parametricShapes';
import type { ChassisLayout, V3 } from './chassisLayout';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface ChassisGeoCorner {
  armLower: THREE.BufferGeometry;
  armUpper: THREE.BufferGeometry;
  upright: THREE.BufferGeometry;
  uprightPos: V3;
  hubBearing: THREE.BufferGeometry;
  spring: THREE.BufferGeometry;
  damper: THREE.BufferGeometry;
  coilPos: V3;
  coilRot: [number, number, number];
  caliper: THREE.BufferGeometry;
  caliperPos: V3;
  disc: THREE.BufferGeometry;
  pads: THREE.BufferGeometry;
  speedSensor: THREE.BufferGeometry;
  extraLinks?: THREE.BufferGeometry[];
  steerActuator?: THREE.BufferGeometry;
}

function alignY(a: THREE.Vector3, b: THREE.Vector3): [number, number, number] {
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    b.clone().sub(a).normalize()
  );
  const e = new THREE.Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

export function buildCornerGeometry(w: V3, front: boolean, discR: number): ChassisGeoCorner {
  const s = Math.sign(w[0]);
  const [x, y, z] = w;
  const inner = s * 0.42;
  const ball = x - s * 0.17;
  const tube = (pts: THREE.Vector3[], r: number) => tubeThrough(pts, r, 20, 8);

  const armLower = front
    ? tube(
        [v(inner, y - 0.16, z - 0.2), v(ball, y - 0.14, z), v(inner, y - 0.16, z + 0.18)],
        0.015
      )
    : tube(
        [v(inner, y - 0.15, z - 0.22), v(ball, y - 0.13, z - 0.02)],
        0.014
      );

  const armUpper = front
    ? tube(
        [v(inner + s * 0.06, y + 0.13, z - 0.14), v(ball + s * 0.01, y + 0.15, z), v(inner + s * 0.06, y + 0.13, z + 0.12)],
        0.012
      )
    : tube(
        [v(inner + s * 0.05, y + 0.13, z - 0.16), v(ball, y + 0.14, z - 0.02)],
        0.012
      );

  const extraLinks = !front
    ? [
        tube([v(inner, y - 0.15, z + 0.16), v(ball, y - 0.13, z + 0.04)], 0.012), // camber link
        tube([v(inner + s * 0.05, y + 0.13, z + 0.14), v(ball, y + 0.14, z + 0.04)], 0.012), // track arm
        tube([v(inner, y - 0.03, z + 0.15), v(ball, y - 0.03, z + 0.12)], 0.011), // trailing arm
      ]
    : undefined;

  const lower = v(x - s * 0.27, y - 0.1, z + (front ? -0.03 : 0.06));
  const top = v(x - s * 0.36, y + 0.33, z + (front ? -0.02 : 0.08));
  const len = lower.distanceTo(top);

  return {
    armLower,
    armUpper,
    extraLinks,
    upright: upright(0.32, 0.16, 0.05),
    uprightPos: [x - s * 0.15, y, z],
    hubBearing: chamferedShaft(0.045, 0.06, 0.003, 16),
    spring: coilSpring(0.045, len * 0.6, 6.5, 0.007),
    damper: chamferedShaft(0.022, len, 0.004, 16),
    coilPos: [(lower.x + top.x) / 2, (lower.y + top.y) / 2, (lower.z + top.z) / 2],
    coilRot: alignY(lower, top),
    caliper: caliper(discR, 0.95, 0.075),
    caliperPos: [x - s * 0.06, y, z],
    disc: chamferedShaft(discR, 0.034, 0.002, 28),
    pads: extrudeProfile(roundedRectShape(0.12, 0.06, 0.01), 0.02, 0.002),
    speedSensor: chamferedShaft(0.008, 0.03, 0.001, 12),
    steerActuator: !front ? chamferedShaft(0.032, 0.22, 0.003, 16) : undefined,
  };
}

export function buildChassisGeometries(L: ChassisLayout, discRadius: [number, number]) {
  const fz = L.frontAxleZ;
  const rz = L.rearAxleZ;
  const sillX = Math.abs(L.wheelFL[0]) - 0.26;
  const yb = 0.2;
  const yt = 1.0;
  const tubes: THREE.BufferGeometry[] = [];
  const add = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022) => tubes.push(strut(a, b, r));

  for (const s of [1, -1]) {
    const x = s * sillX;
    add(v(x, yb, fz + 0.45), v(x, yb, rz - 0.42), 0.035); // sill
    tubes.push(
      tubeThrough(
        [
          v(x, yb + 0.05, fz + 0.45),
          v(x * 0.9, 0.72, -0.62),
          v(x * 0.78, yt, -0.15),
          v(x * 0.78, yt, 0.55),
          v(x * 0.9, 0.62, rz - 0.42),
        ],
        0.024,
        48,
        10
      )
    );
    add(v(x, yb, fz + 0.45), v(x * 0.85, yb + 0.15, fz - 0.35), 0.02); // front rail
    add(v(x, yb, rz - 0.42), v(x * 0.85, yb + 0.12, rz + 0.45), 0.02); // rear rail
    add(v(x, yb, rz - 0.42), v(x * 0.9, 0.62, rz - 0.42), 0.022); // B-pillar
  }
  for (const z of [fz + 0.45, rz - 0.42]) add(v(-sillX, yb, z), v(sillX, yb, z), 0.026);
  add(v(-sillX * 0.85, yb + 0.12, rz + 0.45), v(sillX * 0.85, yb + 0.12, rz + 0.45), 0.024); // rear cross-brace for wing pylons
  add(v(-sillX * 0.78, yt, -0.15), v(sillX * 0.78, yt, -0.15), 0.02);

  // Anti-Roll Bars
  const arbFront = tubeThrough(
    [v(-sillX * 0.7, yb - 0.05, fz + 0.2), v(0, yb - 0.02, fz + 0.15), v(sillX * 0.7, yb - 0.05, fz + 0.2)],
    0.016,
    24,
    8
  );
  const arbRear = tubeThrough(
    [v(-sillX * 0.7, yb - 0.05, rz - 0.3), v(0, yb - 0.02, rz - 0.25), v(sillX * 0.7, yb - 0.05, rz - 0.3)],
    0.016,
    24,
    8
  );

  return {
    tubes,
    arbFront,
    arbRear,
    corners: {
      FL: buildCornerGeometry(L.wheelFL, true, discRadius[0]),
      FR: buildCornerGeometry(L.wheelFR, true, discRadius[0]),
      RL: buildCornerGeometry(L.wheelRL, false, discRadius[1]),
      RR: buildCornerGeometry(L.wheelRR, false, discRadius[1]),
    },
    // Steering
    rack: chamferedShaft(0.024, sillX * 1.1, 0.003, 18),
    steerMotor: chamferedShaft(0.042, 0.12, 0.003, 16),
    tieRod: chamferedShaft(0.011, 0.26, 0.002, 12),
    column: chamferedShaft(0.016, 0.48, 0.002, 14),
    gaiter: bellows(0.02, 0.032, 0.11, 5, 16),
    rackZ: fz + 0.1,
    // Brake Hydraulics
    masterCylinder: chamferedShaft(0.028, 0.16, 0.003, 16),
    booster: chamferedShaft(0.09, 0.08, 0.004, 20),
    reservoir: extrudeProfile(roundedRectShape(0.12, 0.09, 0.015), 0.07, 0.003),
    absBlock: extrudeProfile(roundedRectShape(0.1, 0.1, 0.01), 0.07, 0.002),
  };
}
