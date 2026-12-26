import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import { weld, reorder, quantize } from '@gltf-transform/functions';
import rawAnatomy from '../src/vehicles/porsche-911-gt3-rs-992/anatomy.json';
import { AnatomyNode, flattenAnatomyTree } from '../src/types/anatomy';
import { createDefaultEngineContext, generateEnginePart } from '../src/generators/engine';
import {
  createDefaultDrivelineContext,
  generateTransmissionPart,
  generateExhaustPart,
  GeneratedPart,
} from '../src/generators/driveline/index';
import {
  createDefaultSuspensionContext,
  generateSuspensionPart,
  generateSteeringPart,
} from '../src/generators/suspension/index';
import {
  createDefaultBrakeContext,
  generateBrakePart,
  generateWheelPart,
} from '../src/generators/brakes/index';
import {
  createDefaultThermalContext,
  generateCoolingPart,
  generateFuelPart,
} from '../src/generators/thermal/index';

const SLUG = 'porsche-911-gt3-rs-992';
const OUTPUT_DIR = path.resolve(__dirname, '..', 'public', 'models', SLUG);
const SYSTEMS_DIR = path.join(OUTPUT_DIR, 'systems');
fs.mkdirSync(SYSTEMS_DIR, { recursive: true });

interface IndexEntry {
  id: string;
  name: string;
  systemCode: string;
  parentId: string | null;
  batchId?: number;
  bbox: {
    min: [number, number, number];
    max: [number, number, number];
  };
  centroid: [number, number, number];
  explode: {
    axis: [number, number, number];
    distance: number;
    order: number;
  };
  isKinematic: boolean;
}

const ENGINE_ORIGIN: [number, number, number] = [0, 0.45, 1.35];
const TRANS_ORIGIN: [number, number, number] = [0, 0.42, 0.95];
const EXHAUST_ORIGIN: [number, number, number] = [0, 0.40, 1.45];

async function buildSystem(
  systemCode: string,
  systemName: string,
  parts: AnatomyNode[],
  generatorFn: (id: string, genName: string) => GeneratedPart,
  origin: [number, number, number],
  materialProps: { roughness: number; metalness: number; baseColor: [number, number, number, number] },
  indexMap: Record<string, IndexEntry>
) {
  console.log(`Processing System ${systemCode} (${systemName}): ${parts.length} parts...`);

  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(`System_${systemCode}_${systemName}`);

  const material = doc
    .createMaterial(`Material_System_${systemCode}`)
    .setRoughnessFactor(materialProps.roughness)
    .setMetallicFactor(materialProps.metalness)
    .setBaseColorFactor(materialProps.baseColor);

  let batchIndex = 0;

  for (const part of parts) {
    if (!part.geometry || part.geometry.source !== 'generator' || !part.geometry.generator) {
      throw new Error(`Part ${part.id} lacks valid generator specification.`);
    }

    const genName = part.geometry.generator;
    const generated = generatorFn(part.id, genName);

    const geom = generated.geometry.clone();
    if (!geom.attributes.position || geom.attributes.position.count === 0) {
      throw new Error(`Geometry for ${part.id} (generator: ${genName}) is empty!`);
    }

    if (generated.rotation) {
      geom.rotateX(generated.rotation[0]);
      geom.rotateY(generated.rotation[1]);
      geom.rotateZ(generated.rotation[2]);
    }

    geom.translate(...generated.position);
    geom.translate(...origin);

    if (!geom.attributes.normal) {
      geom.computeVertexNormals();
    }

    geom.computeBoundingBox();
    const bbox = geom.boundingBox!;
    const centroid = new THREE.Vector3();
    bbox.getCenter(centroid);

    const explode = computeExplosion(part.id, part.parentId, part.systemCode, centroid, bbox);
    const isKinematic = Boolean(generated.isKinematic);

    indexMap[part.id] = {
      id: part.id,
      name: part.name,
      systemCode: part.systemCode,
      parentId: part.parentId,
      batchId: batchIndex,
      bbox: {
        min: [Math.round(bbox.min.x * 1000) / 1000, Math.round(bbox.min.y * 1000) / 1000, Math.round(bbox.min.z * 1000) / 1000],
        max: [Math.round(bbox.max.x * 1000) / 1000, Math.round(bbox.max.y * 1000) / 1000, Math.round(bbox.max.z * 1000) / 1000],
      },
      centroid: [Math.round(centroid.x * 1000) / 1000, Math.round(centroid.y * 1000) / 1000, Math.round(centroid.z * 1000) / 1000],
      explode,
      isKinematic,
    };

    const node = doc.createNode(part.id);
    const mesh = doc.createMesh(part.id);
    const prim = doc.createPrimitive();

    const posAccessor = doc
      .createAccessor()
      .setType('VEC3')
      .setArray(new Float32Array(geom.attributes.position.array))
      .setBuffer(buffer);
    prim.setAttribute('POSITION', posAccessor);

    if (geom.attributes.normal) {
      const normAccessor = doc
        .createAccessor()
        .setType('VEC3')
        .setArray(new Float32Array(geom.attributes.normal.array))
        .setBuffer(buffer);
      prim.setAttribute('NORMAL', normAccessor);
    }

    if (geom.index) {
      const idxArray = new Uint32Array(geom.index.count);
      idxArray.set(geom.index.array);
      const indexAccessor = doc
        .createAccessor()
        .setType('SCALAR')
        .setArray(idxArray)
        .setBuffer(buffer);
      prim.setIndices(indexAccessor);
    }

    prim.setMaterial(material);
    mesh.addPrimitive(prim);
    node.setMesh(mesh);
    scene.addChild(node);

    batchIndex++;
  }

  console.log(`Compressing System ${systemCode} GLB with Meshopt...`);
  await doc.transform(
    weld(),
    reorder({ encoder: MeshoptEncoder }),
    quantize()
  );

  const ext = doc.createExtension(EXTMeshoptCompression);
  ext.setRequired(true);
  doc.createExtension(KHRMeshQuantization).setRequired(true);

  const io = new NodeIO();
  io.registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]);
  io.registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
  });

  const glbBytes = await io.writeBinary(doc);
  const glbPath = path.join(SYSTEMS_DIR, `${systemCode}.glb`);
  fs.writeFileSync(glbPath, Buffer.from(glbBytes));
  console.log(`-> Written ${glbPath} (${(glbBytes.byteLength / 1024).toFixed(1)} kB)`);
}

async function main() {
  console.log('=== CARDISSECT ANATOMY BUILDER ===');
  console.log(`Vehicle: ${SLUG}`);

  await MeshoptEncoder.ready;

  const anatomyTree = rawAnatomy as unknown as AnatomyNode;
  const flatNodes = flattenAnatomyTree(anatomyTree);
  const partNodes = flatNodes.filter((n) => n.kind === 'part');
  console.log(`Total anatomy nodes: ${flatNodes.length}, parts: ${partNodes.length}`);

  const indexMap: Record<string, IndexEntry> = {};

  // 1. Build System 20 (Engine)
  const engineParts = partNodes.filter((p) => p.systemCode === '20');
  const engineCtx = createDefaultEngineContext();
  await buildSystem(
    '20',
    'Engine',
    engineParts,
    (id, gen) => generateEnginePart(id, gen, engineCtx),
    ENGINE_ORIGIN,
    { roughness: 0.55, metalness: 0.35, baseColor: [0.75, 0.72, 0.68, 1.0] },
    indexMap
  );

  // 2. Build System 30 (Transmission)
  const drivelineCtx = createDefaultDrivelineContext();
  const transParts = partNodes.filter((p) => p.systemCode === '30');
  await buildSystem(
    '30',
    'Transmission',
    transParts,
    (id, gen) => generateTransmissionPart(id, gen, drivelineCtx),
    TRANS_ORIGIN,
    { roughness: 0.45, metalness: 0.65, baseColor: [0.70, 0.68, 0.64, 1.0] },
    indexMap
  );

  // 3. Build System 35 (Exhaust)
  const exhaustParts = partNodes.filter((p) => p.systemCode === '35');
  await buildSystem(
    '35',
    'Exhaust',
    exhaustParts,
    (id, gen) => generateExhaustPart(id, gen, drivelineCtx),
    EXHAUST_ORIGIN,
    { roughness: 0.35, metalness: 0.85, baseColor: [0.82, 0.78, 0.72, 1.0] },
    indexMap
  );

  // 4. Build System 40 (Suspension)
  const suspCtx = createDefaultSuspensionContext();
  const suspParts = partNodes.filter((p) => p.systemCode === '40');
  await buildSystem(
    '40',
    'Suspension',
    suspParts,
    (id, gen) => generateSuspensionPart(id, gen, suspCtx),
    [0, 0, 0],
    { roughness: 0.48, metalness: 0.62, baseColor: [0.72, 0.70, 0.66, 1.0] },
    indexMap
  );

  // 5. Build System 45 (Steering)
  const steerParts = partNodes.filter((p) => p.systemCode === '45');
  await buildSystem(
    '45',
    'Steering',
    steerParts,
    (id, gen) => generateSteeringPart(id, gen, suspCtx),
    [0, 0, 0],
    { roughness: 0.44, metalness: 0.68, baseColor: [0.68, 0.66, 0.62, 1.0] },
    indexMap
  );

  // 6. Build System 50 (Brakes)
  const brakeCtx = createDefaultBrakeContext();
  const brakeParts = partNodes.filter((p) => p.systemCode === '50');
  await buildSystem(
    '50',
    'Brakes',
    brakeParts,
    (id, gen) => generateBrakePart(id, gen, brakeCtx),
    [0, 0, 0],
    { roughness: 0.42, metalness: 0.70, baseColor: [0.72, 0.70, 0.66, 1.0] },
    indexMap
  );

  // 7. Build System 55 (Wheels & Tyres)
  const wheelParts = partNodes.filter((p) => p.systemCode === '55');
  await buildSystem(
    '55',
    'Wheels',
    wheelParts,
    (id, gen) => generateWheelPart(id, gen, brakeCtx),
    [0, 0, 0],
    { roughness: 0.50, metalness: 0.50, baseColor: [0.60, 0.58, 0.56, 1.0] },
    indexMap
  );

  // 8. Build System 60 (Cooling)
  const thermalCtx = createDefaultThermalContext();
  const coolingParts = partNodes.filter((p) => p.systemCode === '60');
  await buildSystem(
    '60',
    'Cooling',
    coolingParts,
    (id, gen) => generateCoolingPart(id, gen, thermalCtx),
    [0, 0, 0],
    { roughness: 0.45, metalness: 0.65, baseColor: [0.72, 0.70, 0.66, 1.0] },
    indexMap
  );

  // 9. Build System 70 (Fuel)
  const fuelParts = partNodes.filter((p) => p.systemCode === '70');
  await buildSystem(
    '70',
    'Fuel',
    fuelParts,
    (id, gen) => generateFuelPart(id, gen, thermalCtx),
    [0, 0, 0],
    { roughness: 0.55, metalness: 0.45, baseColor: [0.35, 0.35, 0.35, 1.0] },
    indexMap
  );

  // Write anatomy.index.json
  const indexPath = path.join(OUTPUT_DIR, 'anatomy.index.json');
  fs.writeFileSync(indexPath, JSON.stringify(indexMap, null, 2));
  console.log(`-> Written ${indexPath} (${Object.keys(indexMap).length} indexed parts)`);

  console.log('=== ANATOMY BUILD COMPLETE ===');
}

function computeExplosion(
  partId: string,
  parentId: string | null,
  systemCode: string,
  centroid: THREE.Vector3,
  bbox: THREE.Box3
): { axis: [number, number, number]; distance: number; order: number } {
  const sz = bbox.getSize(new THREE.Vector3());
  const maxDim = Math.max(sz.x, sz.y, sz.z);

  // System 20: Engine
  if (systemCode === '20') {
    if (parentId === 'asm-20-block') {
      if (partId.includes('crankcase') && !partId.includes('half')) return { axis: [0, 0, 0], distance: 0, order: 0 };
      if (partId.includes('half-left')) return { axis: [-1, 0, 0], distance: 0.18, order: 1 };
      if (partId.includes('half-right')) return { axis: [1, 0, 0], distance: 0.18, order: 1 };
      if (partId.includes('bank2') || partId.includes('bank-2')) return { axis: [-1, 0, 0], distance: 0.38, order: 2 };
      if (partId.includes('head') || partId.includes('bank1')) return { axis: [1, 0, 0], distance: 0.38, order: 2 };
      if (partId.includes('cam-cover')) {
        const isL = partId.includes('bank2') || partId.includes('-R-');
        return { axis: [isL ? -1 : 1, 0, 0], distance: 0.58, order: 3 };
      }
      if (partId.includes('timing')) return { axis: [0, 0, -1], distance: 0.28, order: 2 };
    }
    if (parentId === 'asm-20-cranktrain') {
      if (partId.includes('crankshaft')) return { axis: [0, -1, 0], distance: 0.08, order: 0 };
      if (partId.includes('bearings')) return { axis: [0, -1, 0], distance: 0.12, order: 1 };
      if (partId.includes('flywheel')) return { axis: [0, 0, 1], distance: 0.35, order: 1 };
      if (partId.includes('damper')) return { axis: [0, 0, -1], distance: 0.35, order: 1 };
      if (partId.includes('sprocket')) return { axis: [0, 0, -1], distance: 0.22, order: 1 };
      if (partId.includes('chain')) {
        const isB1 = partId.includes('bank1') || partId.includes('-L-');
        return { axis: [isB1 ? 0.7 : -0.7, 0, -0.7], distance: 0.30, order: 2 };
      }
    }
    if (parentId === 'asm-20-pistons') {
      const isRight = /cyl-[123]/.test(partId);
      const sign = isRight ? 1 : -1;
      if (partId.includes('rod')) return { axis: [sign, 0, 0], distance: 0.24, order: 1 };
      if (partId.includes('pin')) return { axis: [sign, 0, 0], distance: 0.38, order: 2 };
      if (partId.includes('piston')) return { axis: [sign, 0, 0], distance: 0.42, order: 2 };
      if (partId.includes('rings')) return { axis: [sign, 0, 0], distance: 0.50, order: 3 };
    }
    if (parentId === 'asm-20-valvetrain') {
      const isRight = /cyl-[123]/.test(partId) || /bank1|b1/.test(partId);
      const sign = isRight ? 1 : -1;
      if (partId.includes('camshaft')) return { axis: [sign, 0.2, 0], distance: 0.46, order: 3 };
      if (partId.includes('follower')) return { axis: [sign, 0.3, 0], distance: 0.54, order: 3 };
      if (partId.includes('spring')) return { axis: [sign, 0, 0], distance: 0.62, order: 4 };
      if (partId.includes('valve')) return { axis: [sign, 0, 0], distance: 0.72, order: 5 };
    }
    if (parentId === 'asm-20-induction') {
      if (partId.includes('plenum')) return { axis: [0, 1, 0], distance: 0.42, order: 3 };
      if (partId.includes('resonance')) {
        const isL = partId.includes('left') || partId.includes('-L-');
        return { axis: [isL ? -0.7 : 0.7, 0.7, 0], distance: 0.50, order: 4 };
      }
      if (partId.includes('airbox') || partId.includes('cleaner')) return { axis: [0, 1, 0.3], distance: 0.58, order: 4 };
      if (partId.includes('filter')) {
        const isL = partId.includes('left') || partId.includes('-L-');
        return { axis: [isL ? -0.7 : 0.7, 0.7, 0.3], distance: 0.68, order: 5 };
      }
      if (partId.includes('throttle')) {
        const isRight = /cyl-[123]/.test(partId);
        return { axis: [isRight ? 0.5 : -0.5, 0.85, 0], distance: 0.28, order: 2 };
      }
      if (partId.includes('fuel-rail')) {
        const isB1 = partId.includes('bank1') || partId.includes('-L-');
        return { axis: [isB1 ? 0.8 : -0.8, 0.6, 0], distance: 0.32, order: 2 };
      }
      if (partId.includes('injector')) {
        const isRight = /cyl-[123]/.test(partId);
        return { axis: [isRight ? 0.8 : -0.8, 0.6, 0], distance: 0.38, order: 3 };
      }
      if (partId.includes('pump')) return { axis: [-0.7, 0.5, -0.5], distance: 0.35, order: 3 };
    }
    if (parentId === 'asm-20-ancillaries') {
      if (partId.includes('oil-tank')) return { axis: [0.7, 0.3, 0.7], distance: 0.48, order: 2 };
      if (partId.includes('scavenge')) return { axis: [0, -1, 0], distance: 0.28, order: 2 };
      if (partId.includes('separator')) return { axis: [0.7, 0.7, 0.2], distance: 0.38, order: 2 };
      if (partId.includes('starter')) return { axis: [-0.7, -0.3, 0.7], distance: 0.36, order: 2 };
      if (partId.includes('alternator')) return { axis: [-0.6, 0.6, -0.6], distance: 0.42, order: 2 };
      if (partId.includes('compressor')) return { axis: [0.6, 0.6, -0.6], distance: 0.42, order: 2 };
      if (partId.includes('mount')) {
        const isL = partId.includes('left') || partId.includes('-L-');
        return { axis: [isL ? -1 : 1, 0, 0], distance: 0.45, order: 2 };
      }
      if (partId.includes('plug')) {
        const isRight = /cyl-[123]/.test(partId);
        return { axis: [isRight ? 0.9 : -0.9, -0.4, 0], distance: 0.48, order: 3 };
      }
      if (partId.includes('coil')) {
        const isRight = /cyl-[123]/.test(partId);
        return { axis: [isRight ? 0.9 : -0.9, -0.4, 0], distance: 0.58, order: 4 };
      }
    }
  }

  // System 30: Transmission
  if (systemCode === '30') {
    if (partId.includes('casing') || partId.includes('pdk-transmission')) return { axis: [0, -1, 0], distance: 0.16, order: 0 };
    if (partId.includes('clutch')) return { axis: [0, 0, 1], distance: 0.34, order: 1 };
    if (partId.includes('inner-solid')) return { axis: [0, 0.5, 0.85], distance: 0.42, order: 2 };
    if (partId.includes('outer-hollow')) return { axis: [0, -0.5, 0.85], distance: 0.42, order: 2 };
    if (partId.includes('pinion-output')) return { axis: [0, -0.8, 0.5], distance: 0.40, order: 2 };
    if (partId.includes('gear-set')) {
      const match = partId.match(/(\d)(?:st|nd|rd|th)/);
      const gNum = match ? parseInt(match[1], 10) : 1;
      return { axis: [0, 1, 0], distance: 0.28 + gNum * 0.03, order: 3 };
    }
    if (partId.includes('shift-fork')) return { axis: [0, 1, 0.3], distance: 0.32, order: 2 };
    if (partId.includes('valve-body')) return { axis: [0, -1, 0], distance: 0.36, order: 2 };
    if (partId.includes('oil-pump')) return { axis: [0.7, -0.7, 0], distance: 0.32, order: 2 };
    if (partId.includes('ptv-differential')) return { axis: [0, 0, -1], distance: 0.38, order: 2 };
    if (partId.includes('ring-gear')) return { axis: [0.5, 0, -0.85], distance: 0.36, order: 2 };
    if (partId.includes('halfshaft')) {
      const isL = partId.includes('L-') || partId.includes('left');
      return { axis: [isL ? -1 : 1, 0, 0], distance: 0.42, order: 2 };
    }
    if (partId.includes('cv-joint')) {
      const isL = partId.includes('L-') || partId.includes('left');
      const isInner = partId.includes('inner');
      return { axis: [isL ? -1 : 1, 0, isInner ? -0.3 : 0.3], distance: isInner ? 0.48 : 0.58, order: isInner ? 3 : 4 };
    }
    if (partId.includes('mount')) {
      const isL = partId.includes('L-') || partId.includes('left');
      return { axis: [isL ? -1 : 1, 0.6, 0], distance: 0.36, order: 2 };
    }
  }

  // System 35: Exhaust
  if (systemCode === '35') {
    if (partId.includes('header')) {
      const isB1 = partId.includes('35-10') || partId.includes('bank1');
      return { axis: [isB1 ? 1 : -1, -0.3, 0], distance: 0.40, order: 1 };
    }
    if (partId.includes('catalytic')) {
      const isL = partId.includes('L-');
      return { axis: [isL ? -0.8 : 0.8, -0.4, 0.3], distance: 0.48, order: 2 };
    }
    if (partId.includes('gpf')) {
      const isL = partId.includes('L-');
      return { axis: [isL ? -0.8 : 0.8, -0.4, 0.4], distance: 0.56, order: 3 };
    }
    if (partId.includes('silencer') || partId.includes('muffler')) {
      return { axis: [0, -0.2, 1], distance: 0.46, order: 2 };
    }
    if (partId.includes('tailpipes')) {
      return { axis: [0, 0, 1], distance: 0.74, order: 4 };
    }
    if (partId.includes('valve')) {
      const isL = partId.includes('L-');
      return { axis: [isL ? -0.7 : 0.7, 0, 0.7], distance: 0.52, order: 3 };
    }
    if (partId.includes('heat-shield')) {
      const isL = partId.includes('L-');
      return { axis: [isL ? -0.7 : 0.7, 0.7, 0], distance: 0.40, order: 2 };
    }
  }

  // System 40: Suspension & Rear-Axle Steer
  if (systemCode === '40') {
    const isL = partId.includes('-L') || partId.includes('left');
    const s = isL ? -1 : 1;
    if (partId.includes('wishbone-lower')) return { axis: [s, -0.35, 0], distance: 0.38, order: 1 };
    if (partId.includes('wishbone-upper')) return { axis: [s, 0.35, 0], distance: 0.42, order: 2 };
    if (partId.includes('upright')) return { axis: [s, 0, 0], distance: 0.52, order: 3 };
    if (partId.includes('wheel-bearing')) return { axis: [s, 0, 0], distance: 0.62, order: 4 };
    if (partId.includes('damper')) return { axis: [s * 0.8, 0.6, 0], distance: 0.46, order: 2 };
    if (partId.includes('spring')) return { axis: [s * 0.8, 0.6, 0], distance: 0.56, order: 3 };
    if (partId.includes('anti-roll-bar')) {
      const isF = partId.includes('front');
      return { axis: [0, -1, isF ? -0.6 : 0.6], distance: 0.32, order: 1 };
    }
    if (partId.includes('multilink')) return { axis: [0, -1, 0], distance: 0.22, order: 0 };
    if (partId.includes('camber')) return { axis: [s, 0.5, -0.3], distance: 0.40, order: 2 };
    if (partId.includes('track-control')) return { axis: [s, -0.4, 0.3], distance: 0.40, order: 2 };
    if (partId.includes('trailing-arm')) return { axis: [s * 0.7, 0, -0.7], distance: 0.38, order: 2 };
    if (partId.includes('steer-actuator')) return { axis: [s * 0.8, 0, -0.5], distance: 0.45, order: 2 };
  }

  // System 45: Steering System
  if (systemCode === '45') {
    const isL = partId.includes('-L') || partId.includes('left');
    const s = isL ? -1 : 1;
    if (partId.includes('rack') && !partId.includes('bellows')) return { axis: [0, -1, 0], distance: 0.25, order: 1 };
    if (partId.includes('motor')) return { axis: [0.6, 0.8, 0], distance: 0.34, order: 2 };
    if (partId.includes('tie-rod')) return { axis: [s, 0, 0], distance: 0.46, order: 3 };
    if (partId.includes('column')) return { axis: [-0.5, 0.8, 0.3], distance: 0.42, order: 2 };
    if (partId.includes('sensor')) return { axis: [-0.5, 0.6, 0], distance: 0.32, order: 2 };
    if (partId.includes('bellows')) return { axis: [s, 0, 0], distance: 0.35, order: 2 };
  }

  // System 50: Brakes
  if (systemCode === '50') {
    const isL = partId.includes('-L') || partId.includes('left');
    const s = isL ? -1 : 1;
    if (partId.includes('rotor')) return { axis: [s, 0, 0], distance: 0.38, order: 2 };
    if (partId.includes('caliper')) return { axis: [s, 0.4, 0], distance: 0.52, order: 3 };
    if (partId.includes('pad')) {
      const isInner = partId.includes('inner');
      return { axis: [s, 0.4, 0], distance: isInner ? 0.42 : 0.60, order: isInner ? 3 : 4 };
    }
    if (partId.includes('master-cylinder')) return { axis: [-0.3, 0.6, -0.6], distance: 0.38, order: 2 };
    if (partId.includes('booster')) return { axis: [-0.3, 0.6, -0.4], distance: 0.45, order: 2 };
    if (partId.includes('reservoir')) return { axis: [-0.3, 0.8, -0.2], distance: 0.52, order: 3 };
    if (partId.includes('modulator')) return { axis: [0, 0.6, -0.5], distance: 0.40, order: 2 };
    if (partId.includes('line')) return { axis: [s, 0.3, 0], distance: 0.30, order: 1 };
    if (partId.includes('sensor')) return { axis: [s, 0, -0.3], distance: 0.28, order: 1 };
  }

  // System 55: Wheels & Tyres
  if (systemCode === '55') {
    const isL = partId.includes('-L') || partId.includes('left');
    const s = isL ? -1 : 1;
    if (partId.includes('nut')) return { axis: [s, 0, 0], distance: 0.78, order: 5 };
    if (partId.includes('rim')) return { axis: [s, 0, 0], distance: 0.66, order: 4 };
    if (partId.includes('tyre') || partId.includes('tire')) return { axis: [s, 0, 0], distance: 0.68, order: 4 };
    if (partId.includes('pin')) return { axis: [s, 0, 0], distance: 0.44, order: 2 };
  }

  // System 60: Cooling System
  if (systemCode === '60') {
    const isL = partId.includes('-L-') || partId.includes('-L');
    const s = isL ? -1 : 1;
    if (partId.includes('central-racing-radiator')) return { axis: [0, 0, -1], distance: 0.55, order: 1 };
    if (partId.includes('radiator-air-duct')) return { axis: [0, 0.8, -0.6], distance: 0.65, order: 2 };
    if (partId.includes('hood-air-guide-fins')) return { axis: [s * 0.7, 0.7, 0], distance: 0.45, order: 3 };
    if (partId.includes('auxiliary-oil-cooler')) return { axis: [s * 0.8, 0, -0.6], distance: 0.50, order: 2 };
    if (partId.includes('electric-cooling-fan')) return { axis: [s * 0.3, 0.4, -0.8], distance: 0.58, order: 3 };
    if (partId.includes('coolant-expansion-tank')) return { axis: [-0.7, 0.7, 0.2], distance: 0.48, order: 2 };
    if (partId.includes('coolant-tunnel-pipe')) return { axis: [s * 0.5, -0.8, 0], distance: 0.30, order: 1 };
    if (partId.includes('water-pump')) return { axis: [0, -0.4, 0.8], distance: 0.42, order: 2 };
  }

  // System 70: Fuel System
  if (systemCode === '70') {
    const isL = partId.includes('-L-') || partId.includes('-L');
    const s = isL ? -1 : 1;
    if (partId.includes('fuel-tank')) return { axis: [0, -0.6, 0.4], distance: 0.45, order: 1 };
    if (partId.includes('fuel-pump')) return { axis: [0.3, 0.8, 0], distance: 0.55, order: 3 };
    if (partId.includes('filler-neck')) return { axis: [0.8, 0.6, 0], distance: 0.52, order: 2 };
    if (partId.includes('level-sender')) return { axis: [-0.3, 0.8, 0], distance: 0.50, order: 3 };
    if (partId.includes('vent-evap-valve')) return { axis: [0, 0.8, 0.3], distance: 0.45, order: 3 };
    if (partId.includes('evap-canister')) return { axis: [-0.8, 0.4, 0.2], distance: 0.48, order: 2 };
    if (partId.includes('fuel-feed-line') || partId.includes('fuel-return-line')) return { axis: [s * 0.5, -0.7, 0], distance: 0.28, order: 1 };
    if (partId.includes('fuel-filter')) return { axis: [0.4, -0.6, 0], distance: 0.32, order: 2 };
  }

  return {
    axis: [0, 1, 0],
    distance: Math.max(0.2, maxDim * 2.0),
    order: 2,
  };
}

main().catch((err) => {
  console.error('[FATAL in build-anatomy]:', err);
  process.exit(1);
});
