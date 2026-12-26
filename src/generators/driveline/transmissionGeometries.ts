import * as THREE from 'three';
import { gearboxCasing } from '../csgShapes';
import {
  bellows,
  chamferedShaft,
  clutchPack,
  extrudeProfile,
  roundedRectShape,
  spurGear,
} from '../parametricShapes';

export interface TransmissionContext {
  caseLen: number;
  caseZ: number;
  boxY: number;
  axleZ: number;
  hubX: number;
  gearRatios: number[];
  finalDrive: number;
}

export function createDefaultTransmissionContext(): TransmissionContext {
  const axleZ = 1.02;
  const boxY = 0.42;
  const caseLen = 0.46;
  const caseZ = axleZ + 0.08 - caseLen / 2; // ~0.87m
  const hubX = 0.84;
  const gearRatios = [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84];
  const finalDrive = 4.19;

  return {
    caseLen,
    caseZ,
    boxY,
    axleZ,
    hubX,
    gearRatios,
    finalDrive,
  };
}

/** 7-Speed Dual-Clutch Gearbox Aluminum Casing */
export function generatePdkCasing(ctx: TransmissionContext): THREE.BufferGeometry {
  return gearboxCasing(0.32, 0.28, ctx.caseLen);
}

/** Wet Multi-Plate Dual Clutch Assembly (K1 / K2) */
export function generateClutchPack(): THREE.BufferGeometry {
  return clutchPack(0.12, 0.045, 32);
}

/** Input Shafts (Solid Inner 1, Hollow Outer 2) */
export function generateInputShaft(kind: 'inner' | 'outer', ctx: TransmissionContext): THREE.BufferGeometry {
  if (kind === 'inner') {
    return chamferedShaft(0.015, ctx.caseLen * 0.88, 0.002, 20);
  }
  return chamferedShaft(0.022, ctx.caseLen * 0.48, 0.002, 20);
}

/** Pinion Output Shaft to Final Drive */
export function generateOutputShaft(ctx: TransmissionContext): THREE.BufferGeometry {
  return chamferedShaft(0.018, ctx.caseLen * 0.82, 0.002, 20);
}

/** Gear Pair for Speeds 1-7 and Reverse */
export function generateGearPair(gearNum: number): THREE.BufferGeometry {
  const radii = [0.068, 0.060, 0.054, 0.048, 0.044, 0.040, 0.036, 0.042];
  const idx = Math.max(0, Math.min(radii.length - 1, gearNum - 1));
  const pr = radii[idx];
  const teeth = 26 - idx * 2;
  const width = 0.018;
  const bore = 0.016;

  const driving = spurGear(pr, teeth, width, bore);
  const drivenPr = 0.100 - pr;
  const drivenTeeth = 16 + idx * 2;
  const driven = spurGear(drivenPr, drivenTeeth, width, bore);
  driven.translate(0, 0.100, 0);

  // Merge into single paired geometry
  const posA = driving.attributes.position.array;
  const posB = driven.attributes.position.array;
  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const idxA = driving.index ? driving.index.array : [];
  const idxB = driven.index ? driven.index.array : [];
  const mergedIdx = new Uint32Array(idxA.length + idxB.length);
  mergedIdx.set(idxA, 0);
  const vOffset = posA.length / 3;
  for (let i = 0; i < idxB.length; i++) {
    mergedIdx[idxA.length + i] = idxB[i] + vOffset;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geom.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
  geom.computeVertexNormals();
  return geom;
}

/** Electro-Hydraulic Shift Fork Actuators */
export function generateShiftForks(): THREE.BufferGeometry {
  const shape = roundedRectShape(0.12, 0.08, 0.012);
  const fork = extrudeProfile(shape, 0.016, 0.002, 12);
  fork.translate(0, 0.04, 0);
  return fork;
}

/** PDK Hydraulic Valve Body & Solenoids */
export function generateValveBody(): THREE.BufferGeometry {
  const shape = roundedRectShape(0.18, 0.12, 0.015);
  return extrudeProfile(shape, 0.045, 0.003, 14);
}

/** Integrated Mechanical Transmission Fluid Pump */
export function generateTransOilPump(): THREE.BufferGeometry {
  return chamferedShaft(0.042, 0.035, 0.003, 20);
}

/** PTV Plus Electronically Controlled Locking Differential */
export function generatePtvDiff(): THREE.BufferGeometry {
  const housing = chamferedShaft(0.085, 0.14, 0.004, 24);
  const diffClutch = clutchPack(0.075, 0.03, 24);
  diffClutch.translate(0, 0.05, 0);

  const posA = housing.attributes.position.array;
  const posB = diffClutch.attributes.position.array;
  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const idxA = housing.index ? housing.index.array : [];
  const idxB = diffClutch.index ? diffClutch.index.array : [];
  const mergedIdx = new Uint32Array(idxA.length + idxB.length);
  mergedIdx.set(idxA, 0);
  const vOffset = posA.length / 3;
  for (let i = 0; i < idxB.length; i++) {
    mergedIdx[idxA.length + i] = idxB[i] + vOffset;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geom.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
  geom.computeVertexNormals();
  return geom;
}

/** Hypoid Crown Final Drive Ring Gear */
export function generateRingGear(): THREE.BufferGeometry {
  return spurGear(0.105, 42, 0.026, 0.065);
}

/** Rear High-Strength Tubular Drive Halfshaft */
export function generateHalfshaft(ctx: TransmissionContext): THREE.BufferGeometry {
  const halfLen = Math.max(0.25, ctx.hubX - 0.22);
  return chamferedShaft(0.020, halfLen, 0.003, 20);
}

/** Constant Velocity (CV) Joints (Inner Tripod / Outer Fixed Rzeppa) */
export function generateCvJoint(kind: 'inner' | 'outer'): THREE.BufferGeometry {
  const bell = chamferedShaft(kind === 'inner' ? 0.038 : 0.042, 0.045, 0.003, 20);
  const boot = bellows(0.024, 0.044, 0.075, 5, 20);
  boot.translate(0, 0.045, 0);

  const posA = bell.attributes.position.array;
  const posB = boot.attributes.position.array;
  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const idxA = bell.index ? bell.index.array : [];
  const idxB = boot.index ? boot.index.array : [];
  const mergedIdx = new Uint32Array(idxA.length + idxB.length);
  mergedIdx.set(idxA, 0);
  const vOffset = posA.length / 3;
  for (let i = 0; i < idxB.length; i++) {
    mergedIdx[idxA.length + i] = idxB[i] + vOffset;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geom.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
  geom.computeVertexNormals();
  return geom;
}

/** Hydraulic Transmission Bushing Mount */
export function generateTransMount(): THREE.BufferGeometry {
  const shape = roundedRectShape(0.09, 0.07, 0.015);
  return extrudeProfile(shape, 0.055, 0.004, 12);
}
