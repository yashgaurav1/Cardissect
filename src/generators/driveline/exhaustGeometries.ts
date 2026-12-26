import * as THREE from 'three';
import {
  chamferedShaft,
  extrudeProfile,
  roundedRectShape,
  silencer,
  tubeThrough,
} from '../parametricShapes';

export interface ExhaustContext {
  engineDeckHalfWidth: number;
  engineY: number;
  engineZ: number;
  borePitch: number;
  bankOffset: number;
}

export function createDefaultExhaustContext(): ExhaustContext {
  return {
    engineDeckHalfWidth: 0.205,
    engineY: 0.45,
    engineZ: 1.35,
    borePitch: 0.118,
    bankOffset: 0.028,
  };
}

/** Equal-Length Hydroformed Exhaust Headers (3-into-1 collector) */
export function generateExhaustHeader(bank: 'bank1' | 'bank2', ctx: ExhaustContext): THREE.BufferGeometry {
  const isB1 = bank === 'bank1';
  const side = isB1 ? 1 : -1;
  const tubes: THREE.BufferGeometry[] = [];
  const zOffsets = [ctx.borePitch, 0, -ctx.borePitch];

  const collectorPoint = new THREE.Vector3(side * 0.22, -0.16, 0.26);

  for (let i = 0; i < 3; i++) {
    const dz = zOffsets[i] - (isB1 ? 0 : ctx.bankOffset);
    const portPoint = new THREE.Vector3(side * (ctx.engineDeckHalfWidth + 0.08), -0.05, dz);
    const midPoint = new THREE.Vector3(side * (ctx.engineDeckHalfWidth + 0.04), -0.14, dz + 0.08);

    tubes.push(
      tubeThrough(
        [portPoint, midPoint, collectorPoint],
        0.022,
        24,
        10
      )
    );
  }

  // Merge all 3 header tubes
  let totalVerts = 0;
  let totalIndices = 0;
  for (const t of tubes) {
    totalVerts += t.attributes.position.count;
    totalIndices += t.index ? t.index.count : 0;
  }

  const mergedPos = new Float32Array(totalVerts * 3);
  const mergedIdx = new Uint32Array(totalIndices);

  let vCursor = 0;
  let iCursor = 0;

  for (const t of tubes) {
    const pos = t.attributes.position.array;
    mergedPos.set(pos, vCursor * 3);
    if (t.index) {
      const idx = t.index.array;
      for (let j = 0; j < idx.length; j++) {
        mergedIdx[iCursor + j] = idx[j] + vCursor;
      }
      iCursor += idx.length;
    }
    vCursor += t.attributes.position.count;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geom.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
  geom.computeVertexNormals();
  return geom;
}

/** High-Flow 200-Cell Metal Matrix Pre-Cat */
export function generateCatConverter(): THREE.BufferGeometry {
  return chamferedShaft(0.054, 0.16, 0.006, 20);
}

/** Gasoline Particulate Filter (GPF) Canister */
export function generateGpfFilter(): THREE.BufferGeometry {
  return chamferedShaft(0.058, 0.18, 0.006, 20);
}

/** Lightweight Titanium Transverse Center Silencer */
export function generateTitaniumMuffler(): THREE.BufferGeometry {
  return silencer(0.12, 0.075, 0.68);
}

/** Dual Center Exit Thin-Wall Titanium Tailpipes */
export function generateTailpipes(): THREE.BufferGeometry {
  const pipeL = chamferedShaft(0.044, 0.18, 0.003, 24);
  pipeL.translate(-0.065, 0, 0);

  const pipeR = chamferedShaft(0.044, 0.18, 0.003, 24);
  pipeR.translate(0.065, 0, 0);

  const posA = pipeL.attributes.position.array;
  const posB = pipeR.attributes.position.array;
  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const idxA = pipeL.index ? pipeL.index.array : [];
  const idxB = pipeR.index ? pipeR.index.array : [];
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

/** Electronic Servo Exhaust Flap Valve */
export function generateExhaustValve(): THREE.BufferGeometry {
  const valveHousing = chamferedShaft(0.034, 0.045, 0.002, 18);
  const servoActuator = extrudeProfile(roundedRectShape(0.04, 0.03, 0.006), 0.035, 0.002, 10);
  servoActuator.translate(0, 0.04, 0);

  const posA = valveHousing.attributes.position.array;
  const posB = servoActuator.attributes.position.array;
  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const idxA = valveHousing.index ? valveHousing.index.array : [];
  const idxB = servoActuator.index ? servoActuator.index.array : [];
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

/** Embossed Inconel Thermal Heat Shield */
export function generateHeatShield(): THREE.BufferGeometry {
  const shape = roundedRectShape(0.26, 0.20, 0.03);
  return extrudeProfile(shape, 0.006, 0.001, 14);
}
