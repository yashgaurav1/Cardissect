import * as THREE from 'three';
import {
  bellows,
  chamferedShaft,
  extrudeProfile,
  roundedRectShape,
} from '../parametricShapes';

/** Variable-Ratio Dual-Pinion Electric Steering Rack Casing */
export function generateSteeringRack(): THREE.BufferGeometry {
  const rackTube = chamferedShaft(0.024, 0.72, 0.003, 20);
  rackTube.rotateZ(Math.PI / 2);

  const pinionTower = chamferedShaft(0.032, 0.14, 0.003, 18);
  pinionTower.translate(-0.16, 0.05, 0);

  const mountTab = extrudeProfile(roundedRectShape(0.08, 0.05, 0.01), 0.04, 0.002, 12);
  mountTab.translate(0.18, 0, 0);

  const pRack = rackTube.attributes.position.array;
  const pTower = pinionTower.attributes.position.array;
  const pMount = mountTab.attributes.position.array;

  const merged = new Float32Array(pRack.length + pTower.length + pMount.length);
  merged.set(pRack, 0);
  merged.set(pTower, pRack.length);
  merged.set(pMount, pRack.length + pTower.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Brushless DC Electric Power Steering Assist Motor */
export function generateSteeringMotor(): THREE.BufferGeometry {
  const motorCan = chamferedShaft(0.042, 0.13, 0.004, 20);
  const plug = extrudeProfile(roundedRectShape(0.035, 0.025, 0.004), 0.03, 0.002, 12);
  plug.translate(0.038, 0.02, 0);

  const pCan = motorCan.attributes.position.array;
  const pPlug = plug.attributes.position.array;
  const merged = new Float32Array(pCan.length + pPlug.length);
  merged.set(pCan, 0);
  merged.set(pPlug, pCan.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Steering Tie Rod & Track Rod End */
export function generateTieRod(): THREE.BufferGeometry {
  const rod = chamferedShaft(0.011, 0.28, 0.002, 14);
  rod.rotateZ(Math.PI / 2);

  const ballSocket = chamferedShaft(0.018, 0.032, 0.002, 16);
  ballSocket.translate(0.14, 0, 0);

  const pRod = rod.attributes.position.array;
  const pSock = ballSocket.attributes.position.array;
  const merged = new Float32Array(pRod.length + pSock.length);
  merged.set(pRod, 0);
  merged.set(pSock, pRod.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Telescoping Safety Steering Column with Universal Joints */
export function generateSteeringColumn(): THREE.BufferGeometry {
  const outerShaft = chamferedShaft(0.018, 0.28, 0.002, 16);
  const innerShaft = chamferedShaft(0.013, 0.22, 0.002, 14);
  innerShaft.translate(0, 0.16, 0);

  const jointA = chamferedShaft(0.022, 0.04, 0.002, 14);
  jointA.rotateZ(Math.PI / 2);
  jointA.translate(0, -0.14, 0);

  const jointB = chamferedShaft(0.022, 0.04, 0.002, 14);
  jointB.rotateZ(Math.PI / 2);
  jointB.translate(0, 0.26, 0);

  const pA = outerShaft.attributes.position.array;
  const pB = innerShaft.attributes.position.array;
  const pJA = jointA.attributes.position.array;
  const pJB = jointB.attributes.position.array;

  const merged = new Float32Array(pA.length + pB.length + pJA.length + pJB.length);
  merged.set(pA, 0);
  merged.set(pB, pA.length);
  merged.set(pJA, pA.length + pB.length);
  merged.set(pJB, pA.length + pB.length + pJA.length);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Contactless Optical Steering Torque & Angle Sensor */
export function generateTorqueSensor(): THREE.BufferGeometry {
  return chamferedShaft(0.038, 0.042, 0.003, 20);
}

/** Silicone Steering Rack Boot Bellows */
export function generateRackBellows(): THREE.BufferGeometry {
  const g = bellows(0.018, 0.032, 0.12, 6, 18);
  g.rotateZ(Math.PI / 2);
  return g;
}
