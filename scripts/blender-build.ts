/**
 * Rebuilds the Blender-authored 911 systems and publishes them for the web app.
 *
 *   npm run blender:build                 every assembly
 *   npm run blender:build -- suspension   one assembly
 *   npm run blender:build -- fleet        every car except the 911 and the F40 (car:<slug> for one of them)
 *   npm run blender:build -- f40-mechanics   the F40's engine, gearbox, suspension and the rest under its skin (f1-mechanics for the McLaren F1, 959-mechanics for the Porsche 959)
 *   npm run blender:build -- --render     also write the benchmark renders
 *   npm run blender:build -- --publish-only   skip Blender, republish blender/exports/*.raw.glb
 *
 * Blender writes uncompressed files to blender/exports/. This script checks the part names,
 * compresses them into public/models/, and refreshes the bounds in anatomy.index.json so camera
 * framing and the geometry tests see the real shapes.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { NodeIO, type Document, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { cloneDocument, compactPrimitive, prune, quantize, reorder, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { pokingParts } from './cabin-fit';
import { deriveContext } from '../src/vehicles/fleet/fleetContext';
import { VALVE_LIFT } from '../src/vehicles/fleet/mechanicsLayout';
import { buildFleetModel } from '../src/vehicles/fleet/fleetModel';
import { isBodywork, type BlenderBodyEntry } from '../src/vehicles/fleet/blenderBodies';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const ROOT = path.resolve(__dirname, '..');
const BLENDER = process.env.BLENDER_PATH || '/Applications/Blender.app/Contents/MacOS/Blender';
const MODEL_DIR = path.join(ROOT, 'public/models/porsche-911-gt3-rs-992');
const BODIES_PATH = path.join(ROOT, 'src/data/blenderBodies.json');
const INDEX_PATH = path.join(MODEL_DIR, 'anatomy.index.json');
const FLEET_SCRIPT = 'build_fleet_body.py';
/** Cars with a build script of their own. */
const OWN_SCRIPT = ['porsche-911-gt3-rs-992', 'ferrari-f40'];
/** Blender processes, and body compressors, that run side by side. */
const LANES = 4;
/** Assemblies that are the mechanical parts of one fleet car. */
const MECHANICS: Record<string, string> = { 'f40-mechanics': 'ferrari-f40', 'f1-mechanics': 'mclaren-f1', '959-mechanics': 'porsche-959' };

const ASSEMBLIES: Record<string, { script: string; systems: string[]; car?: string }> = {
  wheels: { script: 'build_992_wheels_brakes.py', systems: ['50', '55'] },
  suspension: { script: 'build_992_suspension.py', systems: ['40'] },
  powertrain: { script: 'build_992_powertrain.py', systems: ['20', '30', '35'] },
  services: { script: 'build_992_services.py', systems: ['10', '45', '60', '70', '75', '85'] },
  body: { script: 'build_992_body.py', systems: [] },
  fleet: { script: FLEET_SCRIPT, systems: [] },
  f40: { script: 'build_f40_body.py', systems: [], car: 'ferrari-f40' },
  'f40-mechanics': { script: 'build_f40_mechanics.py', systems: [] },
  'f1-mechanics': { script: 'build_f1_mechanics.py', systems: [] },
  '959-mechanics': { script: 'build_959_mechanics.py', systems: [] },
};

function runBlender(script: string, render: boolean, cars: string[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(ROOT, 'blender/scripts', script)];
    if (render || cars.length) args.push('--', ...cars, ...(render ? ['--render'] : []));
    const child = spawn(BLENDER, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${script} failed (${code})\n${log.slice(-3000)}`))));
  });
}

const round = (v: THREE.Vector3) => v.toArray().map((n) => Math.round(n * 1000) / 1000 + 0) as [number, number, number];

function partBounds(doc: Document): Map<string, THREE.Box3> {
  const out = new Map<string, THREE.Box3>();
  const el: number[] = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const world = new THREE.Matrix4().fromArray(node.getWorldMatrix());
    const box = new THREE.Box3();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION')!;
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, el);
        box.expandByPoint(new THREE.Vector3(el[0], el[1], el[2]).applyMatrix4(world));
      }
    }
    out.set(node.getName(), box);
  }
  return out;
}

/** Tells the Blender script where the app puts each part, and the engine's own figures. */
function writeMechanicsSpec(slug: string) {
  const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/vehicles', `${slug}.json`), 'utf8'));
  const { crankY, zE, engLen, deckD, bore, stroke, rodLen, pitch, endGap, bankAngle } = deriveContext(record);
  const tidy = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);
  const parts = mechanicalParts(record).map((p) => ({ id: p.genericId, pos: p.pos, rot: p.rot, shape: p.shape, motion: p.motion }));
  fs.writeFileSync(path.join(ROOT, 'blender/specs', `mechanics-${slug}.json`), `${JSON.stringify({ engine: { crankY, zE, engLen, deckD, bore, stroke, rodLen, pitch, endGap, bankAngle: (bankAngle * 180) / Math.PI, valveLift: VALVE_LIFT }, gearRatios: record.transmission.gearRatios.map((g: { ratio: number }) => g.ratio), finalDrive: record.transmission.finalDriveRatio?.value ?? null, parts }, tidy, 1)}\n`);
}

const mechanicalParts = (record: Parameters<typeof buildFleetModel>[0]) => buildFleetModel(record, null).parts.filter((p) => !isBodywork(p));

/** A fleet car's own mechanical parts, drawn in the car's frame and named after the app's part ids. */
async function publishMechanics(slug: string): Promise<string> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const raw = fs.readFileSync(path.join(ROOT, 'blender/exports', `mechanics-${slug}.raw.glb`));
  const known = new Set(mechanicalParts(JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/vehicles', `${slug}.json`), 'utf8'))).map((p) => p.genericId));
  const sizes: string[] = [];
  let count = 0;
  for (const [file, slack] of [['mechanics.glb', 0.0004], ['mechanics.low.glb', 0.003]] as const) {
    const doc = await io.readBinary(raw);
    await doc.transform(prune({ keepAttributes: true }), weld());
    const nodes = doc.getRoot().listScenes()[0].listChildren().map((n) => n.getName());
    const unknown = nodes.filter((n) => !known.has(n));
    if (unknown.length) throw new Error(`${slug}: these are not parts of this car in the app: ${unknown.join(', ')}`);
    count = nodes.length;
    let tris = 0;
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const { min, max } = getBounds(prim);
        simplifyShaded(prim, slack / Math.max(...max.map((v, i) => v - min[i])), slack < 0.001 ? 0.2 : 0.7);
        tris += prim.getIndices()!.getCount() / 3;
      }
    }
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const bytes = await io.writeBinary(doc);
    fs.writeFileSync(path.join(ROOT, 'public/models', slug, file), Buffer.from(bytes));
    sizes.push(`${Math.round(tris / 1000)}k triangles ${(bytes.byteLength / 1024).toFixed(0)} kB`);
  }
  console.log(`Mechanics ${slug}: ${count} parts, full ${sizes[0]}, light ${sizes[1]}`);
  return createHash('sha1').update(raw).digest('hex').slice(0, 8);
}

async function publish(system: string, index: Record<string, any>) {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const doc = await io.read(path.join(ROOT, 'blender/exports', `${system}.raw.glb`));

  const expected = Object.keys(index).filter((id) => index[id].systemCode === system).sort();
  const bounds = partBounds(doc);
  const missing = expected.filter((id) => !bounds.has(id));
  const extra = Array.from(bounds.keys()).filter((id) => !expected.includes(id));
  if (missing.length || extra.length) {
    throw new Error(`System ${system}: part names do not match anatomy.index.json. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`);
  }
  for (const mesh of doc.getRoot().listMeshes()) {
    if (mesh.listPrimitives().length !== 1) throw new Error(`System ${system}: ${mesh.getName()} must use exactly one material.`);
  }

  // Positions stay in metres at full precision, so every part keeps its authored pivot.
  const sizes: string[] = [];
  for (const low of [false, true]) {
    await doc.transform(prune(), weld());
    let tris = 0;
    for (const mesh of doc.getRoot().listMeshes()) {
      const prim = mesh.listPrimitives()[0];
      // The light copy, for phones and weak devices: same parts and pivots, about a third to a half of the triangles.
      if (low) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: ['50', '55'].includes(system) ? 0.6 : 0.35, error: 0.0025 });
      tris += prim.getIndices()!.getCount() / 3;
    }
    const out = cloneDocument(doc);
    await out.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/ }));
    out.createExtension(EXTMeshoptCompression).setRequired(true);
    const bytes = await io.writeBinary(out);
    fs.writeFileSync(path.join(MODEL_DIR, 'systems', `${system}${low ? '.low' : ''}.glb`), Buffer.from(bytes));
    sizes.push(`${Math.round(tris / 1000)}k triangles ${(bytes.byteLength / 1024).toFixed(0)} kB`);
  }

  for (const [id, box] of Array.from(bounds)) {
    index[id].bbox = { min: round(box.min), max: round(box.max) };
    index[id].centroid = round(box.getCenter(new THREE.Vector3()));
  }
  console.log(`System ${system}: ${bounds.size} parts, full ${sizes[0]}, light ${sizes[1]}`);
}

/** Exterior and cabin: full detail for normal devices, a simplified copy for weak ones. */
async function publishBody() {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const manifest = JSON.parse(fs.readFileSync(path.join(MODEL_DIR, 'manifest.json'), 'utf8'));
  for (const [file, keep] of [['model.glb', 0.8], ['model.low.glb', 0.3]] as const) {
    const doc = await io.read(path.join(ROOT, 'blender/exports/body.raw.glb'));
    const names = new Set(doc.getRoot().listNodes().map((n) => n.getName()));
    const absent = manifest.parts.flatMap((p: { nodeNames: string[] }) => p.nodeNames).filter((n: string) => !names.has(n));
    if (absent.length) throw new Error(`manifest.json names nodes the body does not have: ${absent.join(', ')}`);

    await doc.transform(prune({ keepAttributes: true }), weld());
    let tris = 0;
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const hidden = prim.getMaterial()?.getName() === 'BodyDark';
        // Borders stay locked so neighbouring panels keep an even gap.
        simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: hidden ? keep * 0.25 : keep, error: hidden ? 0.004 : keep < 0.5 ? 0.0015 : 0.0002, lockBorder: !hidden });
        tris += prim.getIndices()!.getCount() / 3;
      }
    }
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const bytes = await io.writeBinary(doc);
    fs.writeFileSync(path.join(MODEL_DIR, file), Buffer.from(bytes));
    console.log(`Body ${file}: ${Math.round(tris / 1000)}k triangles, ${(bytes.byteLength / 1024).toFixed(0)} kB`);
  }
}

/** Every other car's body: nodes are named after the app's own part ids (see src/vehicles/fleet/blenderBody.ts). */
async function publishFleetBody(slug: string): Promise<BlenderBodyEntry> {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const raw = fs.readFileSync(path.join(ROOT, 'blender/exports', `body-${slug}.raw.glb`));
  const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/vehicles', `${slug}.json`), 'utf8'));
  const all = buildFleetModel(record, null).parts;
  const source = await io.readBinary(raw);
  const poke = pokingParts(source, all);
  const drawn = all.filter(isBodywork).map((p) => p.genericId!);
  const nodes = source.getRoot().listScenes()[0].listChildren().map((n) => n.getName());
  const unknown = nodes.filter((n) => !drawn.includes(n));
  if (unknown.length) throw new Error(`${slug}: these are not parts of this car in the app: ${unknown.join(', ')}`);

  const outDir = path.join(ROOT, 'public/models', slug);
  fs.mkdirSync(outDir, { recursive: true });
  const sizes: string[] = [];
  for (const [file, slack] of [['body.glb', 0.0003], ['body.low.glb', 0.002]] as const) {
    const doc = await io.readBinary(raw);
    await doc.transform(prune({ keepAttributes: true }), weld());
    const kept = doc.getRoot().listScenes()[0].listChildren().length;
    if (kept !== nodes.length) throw new Error(`${slug}: ${nodes.length - kept} parts have no surface.`);
    let tris = 0;
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const { min, max } = getBounds(prim);
        const extent = Math.max(...max.map((v, i) => v - min[i]));
        const hidden = prim.getMaterial()?.getName() === 'BodyDark';
        // How far a surface may move, in metres. Linings nobody sees up close get much more room.
        if (hidden) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.03, error: 0.004 / extent });
        else simplifyShaded(prim, slack / extent, slack < 0.001 ? 0.08 : 0.2);
        tris += prim.getIndices()!.getCount() / 3;
      }
    }
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const bytes = await io.writeBinary(doc);
    fs.writeFileSync(path.join(outDir, file), Buffer.from(bytes));
    sizes.push(`${Math.round(tris / 1000)}k triangles ${(bytes.byteLength / 1024).toFixed(0)} kB`);
  }
  // The version follows the content, so browsers fetch a changed body and keep an unchanged one.
  console.log(`Body ${slug}: ${nodes.length} parts, full ${sizes[0]}, light ${sizes[1]}`);
  return { version: createHash('sha1').update(raw).digest('hex').slice(0, 8), drop: drawn.filter((id) => !nodes.includes(id)), ...(poke.length ? { poke } : {}) };
}

/** Compresses several bodies at once, each lane in a process of its own. Returns the registry entries. */
async function publishBodies(cars: string[]): Promise<Record<string, BlenderBodyEntry>> {
  const entries: Record<string, BlenderBodyEntry> = {};
  await Promise.all(lanes(cars).map((lane) => new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, __filename, '--bodies', ...lane], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.on('exit', (code) => {
      for (const line of out.split('\n').filter(Boolean)) {
        if (line.startsWith('ENTRY ')) Object.assign(entries, JSON.parse(line.slice(6)));
        else console.log(line);
      }
      if (code === 0) resolve();
      else reject(new Error(`Publishing failed for one of: ${lane.join(', ')}`));
    });
  })));
  return entries;
}

const lanes = (cars: string[]) => Array.from({ length: LANES }, (_, i) => cars.filter((__, k) => k % LANES === i)).filter((l) => l.length);

/** Drops triangles only where neither the shape nor the shading would show it, so reflections stay smooth on flat panels. */
function simplifyShaded(prim: Primitive, error: number, normalSlack: number) {
  const weight = error / normalSlack; // a normal this far off counts as much as the largest allowed move
  const indices = new Uint32Array(prim.getIndices()!.getArray()!);
  const positions = new Float32Array(prim.getAttribute('POSITION')!.getArray()!);
  const normals = new Float32Array(prim.getAttribute('NORMAL')!.getArray()!);
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, normals, 3, [weight, weight, weight], null, 0, error);
  prim.getIndices()!.setArray(new Uint32Array(kept));
  compactPrimitive(prim);
}

function getBounds(prim: Primitive) {
  const pos = prim.getAttribute('POSITION')!;
  return { min: pos.getMin([]), max: pos.getMax([]) };
}

async function main() {
  const args = process.argv.slice(2);
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  if (args[0] === '--bodies') {
    for (const car of args.slice(1)) console.log(`ENTRY ${JSON.stringify({ [car]: await publishFleetBody(car) })}`);
    return;
  }
  const named = args.filter((a) => !a.startsWith('--') && !a.startsWith('car:'));
  const fleet = fs.readdirSync(path.join(ROOT, 'src/data/vehicles')).map((f) => path.basename(f, '.json')).filter((c) => !OWN_SCRIPT.includes(c));
  const one = args.filter((a) => a.startsWith('car:')).map((a) => a.slice(4));
  const strange = one.filter((c) => !fleet.includes(c));
  if (strange.length) throw new Error(`Not a fleet car: ${strange.join(', ')}.`);
  const unknown = named.filter((n) => !ASSEMBLIES[n]);
  if (unknown.length) throw new Error(`Unknown assembly: ${unknown.join(', ')}. Use: ${Object.keys(ASSEMBLIES).join(', ')}.`);
  const names = named.length || one.length ? named : Object.keys(ASSEMBLIES);
  const picked = names.map((n) => ASSEMBLIES[n]);

  const drawn = names.includes('fleet') ? fleet : one;
  const mechanics = names.flatMap((n) => MECHANICS[n] ?? []);
  mechanics.forEach(writeMechanicsSpec);
  if (!args.includes('--publish-only')) {
    await Promise.all(picked.filter((a) => a.script !== FLEET_SCRIPT).map((a) => runBlender(a.script, args.includes('--render'))));
    await Promise.all(lanes(drawn).map((lane) => runBlender(FLEET_SCRIPT, args.includes('--render'), lane)));
  }

  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  for (const system of picked.flatMap((a) => a.systems)) await publish(system, index);
  fs.writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2));
  if (picked.includes(ASSEMBLIES.body)) await publishBody();
  for (const slug of mechanics) {
    const registry = JSON.parse(fs.readFileSync(BODIES_PATH, 'utf8'));
    registry[slug].mechanics = await publishMechanics(slug);
    fs.writeFileSync(BODIES_PATH, `${JSON.stringify(registry, null, 1)}\n`);
  }
  const cars = [...picked.flatMap((a) => (a.car ? [a.car] : [])), ...drawn];
  if (cars.length) {
    const before = JSON.parse(fs.readFileSync(BODIES_PATH, 'utf8')) as Record<string, BlenderBodyEntry>;
    const fresh = await publishBodies(cars);
    for (const [slug, entry] of Object.entries(fresh)) if (before[slug]?.mechanics) entry.mechanics = before[slug].mechanics;
    const registry = { ...before, ...fresh };
    fs.writeFileSync(BODIES_PATH, `${JSON.stringify(Object.fromEntries(Object.entries(registry).sort(([a], [b]) => a.localeCompare(b))), null, 1)}\n`);
  }
  console.log('Before shipping, bump ANATOMY_VERSION (systems) or the version in manifest.json (body) so browsers fetch the new files.');
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
