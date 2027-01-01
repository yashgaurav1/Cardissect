import * as THREE from 'three';
import type { FleetPart } from './fleetTypes';
import type { FleetMaterials } from './fleetMaterials';
import { partTone } from './fleetTones';
import { isBodywork } from './blenderBodies';

export interface PartRef {
  part: FleetPart;
  originalIndex: number;
}

export function normalizeGeometryForBatch(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const count = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (!g.index) {
    const indices = new (count > 65535 ? Uint32Array : Uint16Array)(count);
    for (let i = 0; i < count; i++) indices[i] = i;
    g.setIndex(new THREE.BufferAttribute(indices, 1));
  }
  return g;
}

/** Splits parts by how they are drawn: batched mechanical, carbon-trim aero, brushed metal, tyres, and separate body/glass meshes. */
export function classifyParts(parts: FleetPart[], modelledBody = false, modelled?: ReadonlySet<string>) {
  const aeroParts: PartRef[] = []; // only when the body was modelled in Blender; otherwise aero is batched
  const mechParts: PartRef[] = [];
  const carbonParts: PartRef[] = [];
  const metalParts: PartRef[] = [];
  const tyreParts: PartRef[] = [];
  const bodyParts: PartRef[] = [];
  const glassParts: PartRef[] = [];
  const partToMechIndex: Record<string, number> = {};
  const partToCarbonIndex: Record<string, number> = {};
  const partToMetalIndex: Record<string, number> = {};
  const partToTyreIndex: Record<string, number> = {};
  parts.forEach((part, originalIndex) => {
    const own = !!modelled?.has(part.genericId ?? part.id); // carries its own materials, so it always goes in the main batch
    if (part.system === '15') {
      (part.shape.kind === 'grid' || part.assembly === 'Glazing' ? glassParts : bodyParts).push({ part, originalIndex });
    } else if (modelledBody && isBodywork(part)) {
      aeroParts.push({ part, originalIndex });
    } else if (part.shape.kind === 'tyre') {
      partToTyreIndex[part.id] = tyreParts.length;
      tyreParts.push({ part, originalIndex });
    } else if (!own && part.finish === 'trim') {
      partToCarbonIndex[part.id] = carbonParts.length;
      carbonParts.push({ part, originalIndex });
    } else if (!own && part.finish === 'metal') {
      partToMetalIndex[part.id] = metalParts.length;
      metalParts.push({ part, originalIndex });
    } else {
      partToMechIndex[part.id] = mechParts.length;
      mechParts.push({ part, originalIndex });
    }
  });
  return { mechParts, carbonParts, metalParts, tyreParts, bodyParts, glassParts, aeroParts, partToMechIndex, partToCarbonIndex, partToMetalIndex, partToTyreIndex };
}

function batch(refs: PartRef[], geometries: THREE.BufferGeometry[], material: THREE.Material, tint: boolean, modelled?: ReadonlySet<string>): THREE.BatchedMesh {
  let verts = 0;
  let idx = 0;
  for (const { originalIndex } of refs) {
    const g = geometries[originalIndex];
    verts += g.attributes.position.count;
    idx += g.index ? g.index.count : g.attributes.position.count;
  }
  const bm = new THREE.BatchedMesh(Math.max(1, refs.length), Math.max(100, verts), Math.max(100, idx), material);
  bm.frustumCulled = false;
  refs.forEach(({ part, originalIndex }, i) => {
    bm.addInstance(bm.addGeometry(geometries[originalIndex]));
    if (tint) bm.setColorAt(i, new THREE.Color(modelled?.has(part.genericId ?? part.id) ? '#ffffff' : partTone(part)));
  });
  return bm;
}

export function buildBatches(
  mech: PartRef[],
  carbon: PartRef[],
  metal: PartRef[],
  tyres: PartRef[],
  geometries: THREE.BufferGeometry[],
  m: FleetMaterials,
  modelled?: ReadonlySet<string>
) {
  return {
    solidBM: batch(mech, geometries, m.solid, true, modelled),
    dimBM: batch(mech, geometries, m.dim, true, modelled),
    carbonBM: batch(carbon, geometries, m.trim, false),
    carbonDimBM: batch(carbon, geometries, m.dim, false),
    metalBM: batch(metal, geometries, m.metal, false),
    metalDimBM: batch(metal, geometries, m.dim, false),
    tyreBM: batch(tyres, geometries, m.tyre, false),
    tyreDimBM: batch(tyres, geometries, m.tyreDim, false),
  };
}
