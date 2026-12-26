import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Accessor, Document, Node, NodeIO, Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  cloneDocument,
  dedup,
  dequantize,
  meshopt,
  prune,
  reorder,
  simplify,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const SLUG = 'porsche-911-gt3-rs-992';
const ROOT = path.resolve(__dirname, '..');
const MODEL_DIR = path.join(ROOT, 'public', 'models', SLUG);
const MANIFEST_PATH = path.join(MODEL_DIR, 'manifest.json');
const RECORD_PATH = path.join(ROOT, 'src', 'data', 'vehicles', `${SLUG}.json`);

const SEAT_NODES = [
  'InteriorSeatsColor1',
  'InteriorSeatsColor2',
  'InteriorSeatsFrame1',
  'InteriorSeatsFrame2',
] as const;

type SeatSlot = 'LF' | 'RF' | 'CF' | 'CR' | 'RL' | 'RR';

interface Island {
  triangles: number[];
  min: THREE.Vector3;
  max: THREE.Vector3;
  center: THREE.Vector3;
}

function getSourceGlbPath(): string {
  const rawSrc = path.join(ROOT, 'assets-src', 'car-concept', 'CarConcept.glb');
  if (fs.existsSync(rawSrc)) return rawSrc;
  return path.join(ROOT, 'public', 'models', 'car-concept', 'model.glb');
}

function buildCarWorldMatrix(manifest: any): THREE.Matrix4 {
  const [rx, ry, rz] = manifest.transform.rotation;
  const [ox, oy, oz] = manifest.transform.offset;
  const s = manifest.transform.scale;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(ox, oy, oz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(s, s, s)
  );
}

function extractIslands(prim: Primitive, worldMatrix: THREE.Matrix4): Island[] {
  const pos = prim.getAttribute('POSITION');
  const indices = prim.getIndices();
  if (!pos || !indices) {
    throw new Error('Seat primitive must have POSITION attribute and index buffer');
  }

  const nVerts = pos.getCount();
  const nTris = indices.getCount() / 3;
  const parent = new Int32Array(nVerts);
  for (let i = 0; i < nVerts; i++) parent[i] = i;

  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  // Join vertices sharing identical 3D positions (across UV seams or hard normals).
  const posBuckets = new Map<string, number>();
  const vTmp = [0, 0, 0];
  for (let i = 0; i < nVerts; i++) {
    pos.getElement(i, vTmp);
    const key = `${Math.round(vTmp[0] * 1e4)},${Math.round(vTmp[1] * 1e4)},${Math.round(vTmp[2] * 1e4)}`;
    const prev = posBuckets.get(key);
    if (prev !== undefined) unite(prev, i);
    else posBuckets.set(key, i);
  }

  for (let t = 0; t < nTris; t++) {
    const a = indices.getScalar(t * 3);
    const b = indices.getScalar(t * 3 + 1);
    const c = indices.getScalar(t * 3 + 2);
    unite(a, b);
    unite(b, c);
  }

  const groups = new Map<number, Island>();
  const pt = new THREE.Vector3();
  for (let t = 0; t < nTris; t++) {
    const a = indices.getScalar(t * 3);
    const b = indices.getScalar(t * 3 + 1);
    const c = indices.getScalar(t * 3 + 2);
    const root = find(a);
    let isl = groups.get(root);
    if (!isl) {
      isl = {
        triangles: [],
        min: new THREE.Vector3(Infinity, Infinity, Infinity),
        max: new THREE.Vector3(-Infinity, -Infinity, -Infinity),
        center: new THREE.Vector3(),
      };
      groups.set(root, isl);
    }
    isl.triangles.push(a, b, c);
    for (const idx of [a, b, c]) {
      pos.getElement(idx, vTmp);
      pt.set(vTmp[0], vTmp[1], vTmp[2]).applyMatrix4(worldMatrix);
      isl.min.min(pt);
      isl.max.max(pt);
    }
  }

  for (const isl of Array.from(groups.values())) {
    isl.center.copy(isl.min).add(isl.max).multiplyScalar(0.5);
  }
  return Array.from(groups.values());
}

/**
 * Derive the 4 canonical seat clusters from InteriorSeatsFrame1 (one shell per seat).
 * CarConcept arranges 4 seats in a 1-2-1 diamond (front-center CF, left LF, right RF,
 * rear-center CR). Handles 2x2 grids (LF, RF, RL, RR) if encountered.
 */
function buildSeatAnchors(
  frameNode: Node,
  carM: THREE.Matrix4
): Map<SeatSlot, { box: THREE.Box3; center: THREE.Vector3 }> {
  const wm = new THREE.Matrix4().fromArray(frameNode.getWorldMatrix());
  const fullM = carM.clone().multiply(wm);
  const prim = frameNode.getMesh()!.listPrimitives()[0];
  const shells = extractIslands(prim, fullM);
  if (shells.length !== 4) {
    throw new Error(`Expected 4 seat shells in ${frameNode.getName()}, found ${shells.length}`);
  }

  const left = shells.filter((s) => s.center.x < -0.2).sort((a, b) => a.center.z - b.center.z);
  const right = shells.filter((s) => s.center.x > 0.2).sort((a, b) => a.center.z - b.center.z);
  const center = shells
    .filter((s) => Math.abs(s.center.x) <= 0.2)
    .sort((a, b) => a.center.z - b.center.z);

  const anchors = new Map<SeatSlot, { box: THREE.Box3; center: THREE.Vector3 }>();
  if (left.length === 1 && right.length === 1 && center.length === 2) {
    anchors.set('LF', { box: new THREE.Box3(left[0].min, left[0].max), center: left[0].center });
    anchors.set('RF', { box: new THREE.Box3(right[0].min, right[0].max), center: right[0].center });
    anchors.set('CF', { box: new THREE.Box3(center[0].min, center[0].max), center: center[0].center });
    anchors.set('CR', { box: new THREE.Box3(center[1].min, center[1].max), center: center[1].center });
  } else if (left.length === 2 && right.length === 2) {
    anchors.set('LF', { box: new THREE.Box3(left[0].min, left[0].max), center: left[0].center });
    anchors.set('RL', { box: new THREE.Box3(left[1].min, left[1].max), center: left[1].center });
    anchors.set('RF', { box: new THREE.Box3(right[0].min, right[0].max), center: right[0].center });
    anchors.set('RR', { box: new THREE.Box3(right[1].min, right[1].max), center: right[1].center });
  } else {
    throw new Error(`Unexpected seat layout: L=${left.length} R=${right.length} C=${center.length}`);
  }
  return anchors;
}

function classifyIsland(
  isl: Island,
  anchors: Map<SeatSlot, { box: THREE.Box3; center: THREE.Vector3 }>
): SeatSlot {
  let bestSlot: SeatSlot | null = null;
  let bestDist = Infinity;
  for (const [slot, anchor] of Array.from(anchors.entries())) {
    const distToBox = anchor.box.distanceToPoint(isl.center);
    const distToCenter = anchor.center.distanceTo(isl.center);
    const score = distToBox * 10 + distToCenter;
    if (score < bestDist) {
      bestDist = score;
      bestSlot = slot;
    }
  }
  if (!bestSlot) throw new Error('Unable to classify seat island');
  return bestSlot;
}

function makeSubPrimitive(doc: Document, srcPrim: Primitive, triIndices: number[]): Primitive {
  const newPrim = doc.createPrimitive();
  newPrim.setMode(srcPrim.getMode());
  const mat = srcPrim.getMaterial();
  if (mat) newPrim.setMaterial(mat);

  const remap = new Map<number, number>();
  const oldToNew: number[] = [];
  const nextIndices: number[] = new Array(triIndices.length);

  for (let i = 0; i < triIndices.length; i++) {
    const oldIdx = triIndices[i];
    let newIdx = remap.get(oldIdx);
    if (newIdx === undefined) {
      newIdx = oldToNew.length;
      remap.set(oldIdx, newIdx);
      oldToNew.push(oldIdx);
    }
    nextIndices[i] = newIdx;
  }

  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  for (const semantic of srcPrim.listSemantics()) {
    const srcAttr = srcPrim.getAttribute(semantic)!;
    const elemSize = srcAttr.getElementSize();
    const SrcCtor = srcAttr.getArray()!.constructor as new (len: number) => Accessor['getArray'] extends () => infer A ? NonNullable<A> : any;
    const dstArr = new SrcCtor(oldToNew.length * elemSize);
    const tmp = new Array<number>(elemSize);
    for (let i = 0; i < oldToNew.length; i++) {
      srcAttr.getElement(oldToNew[i], tmp);
      for (let k = 0; k < elemSize; k++) dstArr[i * elemSize + k] = tmp[k];
    }
    const dstAttr = doc
      .createAccessor()
      .setType(srcAttr.getType())
      .setNormalized(srcAttr.getNormalized())
      .setArray(dstArr)
      .setBuffer(buffer);
    newPrim.setAttribute(semantic, dstAttr);
  }

  const use32 = oldToNew.length > 65535;
  const idxArr = use32 ? new Uint32Array(nextIndices) : new Uint16Array(nextIndices);
  const idxAccessor = doc.createAccessor().setType('SCALAR').setArray(idxArr).setBuffer(buffer);
  newPrim.setIndices(idxAccessor);
  return newPrim;
}

function recordHasPart(partId: string): boolean {
  const rec = JSON.parse(fs.readFileSync(RECORD_PATH, 'utf8'));
  const walk = (nodes: any[]): boolean =>
    nodes?.some((n) => n.id === partId || (Array.isArray(n.children) && walk(n.children))) ?? false;
  return walk(rec.partsTree || []);
}

function countTriangles(doc: Document): number {
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      const ind = p.getIndices();
      tris += ind ? ind.getCount() / 3 : (p.getAttribute('POSITION')?.getCount() ?? 0) / 3;
    }
  }
  return Math.round(tris);
}

function updateManifest(slots: SeatSlot[]) {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const hasRightSeatPart = recordHasPart('80-10-R-carbon-bucket-seat');
  const hiddenSlots = slots.filter((s) => s !== 'LF' && s !== 'RF');
  const lfNodes = SEAT_NODES.map((n) => `${n}_LF`);
  const rfNodes = SEAT_NODES.map((n) => `${n}_RF`);
  const hiddenSeatNodes = hiddenSlots.flatMap((s) => SEAT_NODES.map((n) => `${n}_${s}`));

  // Update roles.interior so split seat nodes preserve interior material role.
  const prevInterior: string[] = manifest.roles?.interior ?? [];
  const baseSet = new Set<string>(SEAT_NODES);
  const filteredInterior = prevInterior.filter(
    (n) => !baseSet.has(n) && !SEAT_NODES.some((base) => n.startsWith(`${base}_`))
  );
  manifest.roles.interior = [...lfNodes, ...rfNodes, ...filteredInterior];

  // Point 80-10-L-carbon-bucket-seat at _LF nodes only; add 80-10-R only if record has it.
  const seatL = manifest.parts.find((p: any) => p.partId === '80-10-L-carbon-bucket-seat');
  if (!seatL) throw new Error('Manifest missing 80-10-L-carbon-bucket-seat');
  seatL.nodeNames = lfNodes;

  manifest.parts = manifest.parts.filter((p: any) => p.partId !== '80-10-R-carbon-bucket-seat');
  if (hasRightSeatPart) {
    const idx = manifest.parts.indexOf(seatL);
    manifest.parts.splice(idx + 1, 0, {
      partId: '80-10-R-carbon-bucket-seat',
      systemCode: 80,
      nodeNames: rfNodes,
      explode: { axis: [0, 0, 1], distance: 0.55, order: 4 },
    });
  }

  // Hide the two extra seats so the stand-in presents only 2 seats like the GT3 RS.
  const prevHide: string[] = manifest.hide ?? [];
  const filteredHide = prevHide.filter(
    (n) => !SEAT_NODES.some((base) => n.startsWith(`${base}_`))
  );
  manifest.hide = [...filteredHide, ...hiddenSeatNodes];

  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(
    `Updated manifest.json (80-10-L -> _LF; 80-10-R mapped: ${hasRightSeatPart}; hidden slots: ${hiddenSlots.join(', ')})`
  );
}

async function run() {
  const srcPath = getSourceGlbPath();
  console.log(`\n=== SPLITTING STAND-IN SEATS (${SLUG}) ===`);
  console.log(`Source GLB: ${path.relative(ROOT, srcPath)}`);

  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

  const doc = await io.read(srcPath);
  const originalCopyright = doc.getRoot().getAsset().copyright;
  const originalMats = doc.getRoot().listMaterials().map((m) => m.getName());

  await doc.transform(dequantize());
  const root = doc.getRoot();
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const carM = buildCarWorldMatrix(manifest);

  const frame1Node = root.listNodes().find((n) => n.getName() === 'InteriorSeatsFrame1');
  if (!frame1Node) throw new Error('InteriorSeatsFrame1 node not found in source GLB');
  const anchors = buildSeatAnchors(frame1Node, carM);
  const slots = Array.from(anchors.keys());

  for (const [slot, anchor] of Array.from(anchors.entries())) {
    console.log(
      `  Seat anchor ${slot}: center=[${anchor.center.toArray().map((n) => n.toFixed(3)).join(', ')}]`
    );
  }

  for (const nodeName of SEAT_NODES) {
    const origNode = root.listNodes().find((n) => n.getName() === nodeName);
    if (!origNode) throw new Error(`Missing node: ${nodeName}`);
    const origParent = origNode.getParentNode();
    const origMesh = origNode.getMesh();
    if (!origParent || !origMesh) throw new Error(`Invalid parent/mesh for ${nodeName}`);

    const prims = origMesh.listPrimitives();
    if (prims.length !== 1) throw new Error(`Expected 1 primitive on ${nodeName}, got ${prims.length}`);
    const srcPrim = prims[0];
    const wm = new THREE.Matrix4().fromArray(origNode.getWorldMatrix());
    const islands = extractIslands(srcPrim, carM.clone().multiply(wm));

    const trisBySlot = new Map<SeatSlot, number[]>();
    for (const s of slots) trisBySlot.set(s, []);
    for (const isl of islands) {
      const slot = classifyIsland(isl, anchors);
      trisBySlot.get(slot)!.push(...isl.triangles);
    }

    const totalBefore = (srcPrim.getIndices()?.getCount() ?? 0) / 3;
    let totalAfter = 0;
    for (const [slot, tris] of Array.from(trisBySlot.entries())) {
      if (tris.length === 0) throw new Error(`Empty slot ${slot} while splitting ${nodeName}`);
      totalAfter += tris.length / 3;
      const newPrim = makeSubPrimitive(doc, srcPrim, tris);
      const newName = `${nodeName}_${slot}`;
      const newMesh = doc.createMesh(newName).addPrimitive(newPrim);
      const newNode = doc
        .createNode(newName)
        .setTranslation(origNode.getTranslation())
        .setRotation(origNode.getRotation())
        .setScale(origNode.getScale())
        .setMesh(newMesh);
      origParent.addChild(newNode);
    }
    if (totalAfter !== totalBefore) {
      throw new Error(`Triangle count mismatch on ${nodeName}: ${totalAfter} vs ${totalBefore}`);
    }
    origParent.removeChild(origNode);
    origNode.dispose();
    if (origMesh.listParents().length === 0) origMesh.dispose();
    console.log(`Split ${nodeName}: ${islands.length} islands -> ${slots.map((s) => `${nodeName}_${s}`).join(', ')}`);
  }

  console.log('Running clean pipeline (dedup, prune, weld)...');
  await doc.transform(dedup(), prune(), weld());

  // Clone pre-compressed float32 document for low-tier simplification before meshopt quantizes.
  const lowDoc = cloneDocument(doc);

  console.log('Compressing model.glb (reorder, quantize + meshopt)...');
  await doc.transform(reorder({ encoder: MeshoptEncoder }), meshopt({ encoder: MeshoptEncoder }));

  if (doc.getRoot().getAsset().copyright !== originalCopyright) {
    throw new Error('CC BY copyright string was altered during transform!');
  }
  const afterMats = doc.getRoot().listMaterials().map((m) => m.getName());
  if (afterMats.length !== originalMats.length) {
    throw new Error(`Material count changed: ${originalMats.length} -> ${afterMats.length}`);
  }

  const outHigh = path.join(MODEL_DIR, 'model.glb');
  await io.write(outHigh, doc);
  const highMB = fs.statSync(outHigh).size / (1024 * 1024);
  console.log(`Written ${path.relative(ROOT, outHigh)}: ${highMB.toFixed(2)} MB (${countTriangles(doc).toLocaleString()} tris)`);

  console.log('Generating simplified model.low.glb (simplify, reorder, quantize + meshopt)...');
  await lowDoc.transform(
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.35, error: 0.005 }),
    reorder({ encoder: MeshoptEncoder }),
    meshopt({ encoder: MeshoptEncoder })
  );
  if (lowDoc.getRoot().getAsset().copyright !== originalCopyright) {
    throw new Error('CC BY copyright string altered on model.low.glb!');
  }

  const outLow = path.join(MODEL_DIR, 'model.low.glb');
  await io.write(outLow, lowDoc);
  const lowMB = fs.statSync(outLow).size / (1024 * 1024);
  console.log(`Written ${path.relative(ROOT, outLow)}: ${lowMB.toFixed(2)} MB (${countTriangles(lowDoc).toLocaleString()} tris)`);

  if (!process.argv.includes('--glb-only')) {
    updateManifest(slots);
  }
  console.log('=== SPLIT SEATS COMPLETE ===\n');
}

run().catch((err) => {
  console.error('[SPLIT-SEATS ERROR]', err);
  process.exit(1);
});
