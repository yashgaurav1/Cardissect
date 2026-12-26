import * as THREE from 'three';
import { chamferedShaft, crankWeb, spurGear, tubeThrough } from '../parametricShapes';

export interface CrankParams {
  strokeM: number;
  borePitch: number;
  rightCyls: number[];
  leftCyls: number[];
  cylZ: Record<number, number>;
}

/** Forged Flat-Plane Crankshaft with 8 Counterweights */
export function generateCrankshaft(p: CrankParams): THREE.BufferGeometry {
  const r = p.strokeM / 2;
  const length = p.borePitch * 3 + 0.16;
  const mainShaft = chamferedShaft(0.03, length, 0.003, 24);
  mainShaft.rotateX(Math.PI / 2);

  // Combine shaft with webs for a single solid crankshaft geometry
  const geoms: THREE.BufferGeometry[] = [mainShaft];
  for (let i = 0; i < 4; i++) {
    const z = (1.5 - i) * p.borePitch;
    const web = crankWeb(r, 0.07, 0.016);
    web.translate(0, 0, z);
    geoms.push(web);
  }

  // Merge geometries
  return mergeBufferGeometries(geoms);
}

/** Multi-Layer Polymer Coated Main Bearings Set */
export function generateMainBearings(p: CrankParams): THREE.BufferGeometry {
  const geoms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const z = (1.5 - i) * p.borePitch;
    const bearing = chamferedShaft(0.034, 0.022, 0.001, 20);
    bearing.rotateX(Math.PI / 2);
    bearing.translate(0, 0, z);
    geoms.push(bearing);
  }
  return mergeBufferGeometries(geoms);
}

/** Lightweight Single-Mass Sports Flywheel */
export function generateFlywheel(): THREE.BufferGeometry {
  const g = chamferedShaft(0.14, 0.024, 0.002, 28);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Crankshaft Torsional Vibration Harmonic Damper */
export function generateDamperPulley(): THREE.BufferGeometry {
  const g = chamferedShaft(0.08, 0.022, 0.002, 24);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Crankshaft Timing Drive Double Sprocket */
export function generateTimingSprocket(): THREE.BufferGeometry {
  return spurGear(0.032, 16, 0.018, 0.016);
}

/** Inverted Tooth Silent Timing Chain */
export function generateTimingChain(bank: 'bank1' | 'bank2'): THREE.BufferGeometry {
  const sign = bank === 'bank1' ? 1 : -1;
  // Keep Z=0 locally so engine/index.ts positions the chain directly on the timing sprocket plane.
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(sign * 0.12, 0.06, 0),
    new THREE.Vector3(sign * 0.24, 0.06, 0),
    new THREE.Vector3(sign * 0.24, -0.06, 0),
    new THREE.Vector3(sign * 0.12, -0.06, 0),
    new THREE.Vector3(0, 0, 0),
  ];
  return tubeThrough(pts, 0.007, 24, 8);
}

function mergeBufferGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalPositions = 0;
  let totalNormals = 0;
  let totalIndices = 0;

  for (const g of geometries) {
    totalPositions += g.attributes.position.count * 3;
    if (g.attributes.normal) totalNormals += g.attributes.normal.count * 3;
    if (g.index) totalIndices += g.index.count;
    else totalIndices += g.attributes.position.count;
  }

  const positions = new Float32Array(totalPositions);
  const normals = new Float32Array(totalNormals);
  const indices = new Uint32Array(totalIndices);

  let posOffset = 0;
  let normOffset = 0;
  let indexOffset = 0;
  let vertexOffset = 0;

  for (const g of geometries) {
    const p = g.attributes.position.array;
    positions.set(p, posOffset);
    posOffset += p.length;

    if (g.attributes.normal) {
      const n = g.attributes.normal.array;
      normals.set(n, normOffset);
      normOffset += n.length;
    }

    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        indices[indexOffset++] = idx[i] + vertexOffset;
      }
    } else {
      const count = g.attributes.position.count;
      for (let i = 0; i < count; i++) {
        indices[indexOffset++] = i + vertexOffset;
      }
    }
    vertexOffset += g.attributes.position.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (totalNormals > 0) {
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  } else {
    merged.computeVertexNormals();
  }
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}
