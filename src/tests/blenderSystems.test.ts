import { before, describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { evaluateFlat6Cylinder } from '../generators/engine/flat6Kinematics';
import { GEAR_TEETH, GT3_RS_GEAR_RATIOS } from '../generators/driveline/pdkRatios';
import anatomy from '../vehicles/porsche-911-gt3-rs-992/anatomy.json';
import { restorePartBases } from '../generators/batchedPartBases';

const MODEL_DIR = path.resolve(process.cwd(), 'public/models/porsche-911-gt3-rs-992');
const index = JSON.parse(fs.readFileSync(path.join(MODEL_DIR, 'anatomy.index.json'), 'utf8'));

interface Part { id: string; points: THREE.Vector3[]; box: THREE.Box3 }
const systems: Record<string, Part[]> = {};

async function loadSystem(code: string): Promise<Part[]> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(path.join(MODEL_DIR, 'systems', `${code}.glb`));
  return doc.getRoot().listNodes().filter((n) => n.getMesh()).map((node) => {
    const world = new THREE.Matrix4().fromArray(node.getWorldMatrix());
    const pos = node.getMesh()!.listPrimitives()[0].getAttribute('POSITION')!;
    const el: number[] = [];
    const points = Array.from({ length: pos.getCount() }, (_, i) => {
      pos.getElement(i, el);
      return new THREE.Vector3(el[0], el[1], el[2]).applyMatrix4(world);
    });
    return { id: node.getName(), points, box: new THREE.Box3().setFromPoints(points) };
  });
}

describe('Blender-built 911 systems', () => {
  before(async () => {
    await MeshoptDecoder.ready;
    for (const code of ['10', '20', '30', '35', '40', '45', '50', '55', '60', '70', '75', '85']) systems[code] = await loadSystem(code);
  });

  it('keeps anatomy.index.json in step with the shipped models', () => {
    for (const code of ['10', '20', '30', '35', '40', '45', '50', '55', '60', '70', '75', '85']) {
      for (const { id, box } of systems[code]) {
        for (const axis of [0, 1, 2]) {
          assert.ok(Math.abs(index[id].bbox.min[axis] - box.min.getComponent(axis)) < 0.002, `${id} min bound is stale; run npm run blender:build`);
          assert.ok(Math.abs(index[id].bbox.max[axis] - box.max.getComponent(axis)) < 0.002, `${id} max bound is stale; run npm run blender:build`);
        }
      }
    }
  });

  it('gives every part in the tree a real shape, and the home page the true part count', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(MODEL_DIR, 'manifest.json'), 'utf8'));
    const drawn = new Set([...Object.keys(index), ...manifest.parts.map((p: { partId: string }) => p.partId)]);
    const tree = new Set(JSON.stringify(anatomy).match(/"id":"\d\d-\d\d[^"]*"/g)!.map((m) => m.slice(6, -1)));
    assert.deepStrictEqual(Array.from(tree).filter((id) => !drawn.has(id)), [], 'in the tree but never drawn');
    assert.deepStrictEqual(Array.from(drawn).filter((id) => !tree.has(id)), [], 'drawn but missing from the tree');
    const home = fs.readFileSync(path.resolve(process.cwd(), 'src/app/page.tsx'), 'utf8');
    assert.ok(home.includes(`${Object.keys(index).length} mechanical components`), `home page should say ${Object.keys(index).length}`);
  });

  it('ships a light copy of every system with the same parts in the same places', async () => {
    for (const code of Object.keys(systems)) {
      const light = new Map((await loadSystem(`${code}.low`)).map((p) => [p.id, p.box]));
      assert.strictEqual(light.size, systems[code].length, `system ${code}`);
      for (const { id, box } of systems[code]) {
        const b = light.get(id)!;
        assert.ok(b.min.distanceTo(box.min) < 0.02 && b.max.distanceTo(box.max) < 0.02, `${id} changed shape in the light copy`);
      }
    }
  });

  it('keeps suspension, steering and brakes out of the tyre rubber', () => {
    for (const tyre of systems['55'].filter((p) => p.id.includes('tyre'))) {
      const c = tyre.box.getCenter(new THREE.Vector3());
      const radius = (v: THREE.Vector3) => Math.hypot(v.y - c.y, v.z - c.z);
      const radii = tyre.points.map(radius);
      const inner = Math.min(...radii) + 0.004;
      const outer = Math.max(...radii) - 0.004;
      for (const part of ['10', '30', '35', '40', '45', '50', '60', '70', '75'].flatMap((code) => systems[code])) {
        const hit = part.points.some((v) => v.x > tyre.box.min.x + 0.004 && v.x < tyre.box.max.x - 0.004 && radius(v) > inner && radius(v) < outer);
        assert.ok(!hit, `${part.id} passes through ${tyre.id}`);
      }
    }
  });

  it('draws the ceramic discs at the published 410 mm and 390 mm', () => {
    for (const [corner, mm] of [['FL', 410], ['FR', 410], ['RL', 390], ['RR', 390]] as const) {
      const disc = systems['50'].find((p) => p.id === `50-10-${corner}-rotor-pccb`)!;
      assert.ok(Math.abs((disc.box.max.y - disc.box.min.y) * 1000 - mm) < 2, `${corner} disc`);
    }
  });

  it('keeps the fuel tank ahead of the bulkhead and clear of the steering rack', () => {
    const box = (code: string, id: string) => systems[code].find((p) => p.id === id)!.box;
    const tank = box('70', '70-10-C-fuel-tank-composite');
    assert.ok(tank.max.z < box('10', '10-30-C-bulkhead-firewall').min.z, 'tank reaches into the cabin');
    assert.ok(tank.min.z > box('45', '45-10-C-steering-rack').max.z, 'tank meets the steering rack');
  });

  it('puts every rod on its crank pin and keeps pistons clear of the valves through two turns', () => {
    const find = (id: string) => systems['20'].find((p) => p.id === id)!;
    const crankAt = (z: number) => find('20-20-C-crankshaft-flat6').points.filter((v) => Math.abs(v.z - z) < 0.0113);
    for (let cyl = 1; cyl <= 6; cyl++) {
      const bank = cyl <= 3 ? 1 : -1;
      const rod = find(`20-20-FL-rod-cyl-${cyl}`);
      const z = rod.box.getCenter(new THREE.Vector3()).z;
      const crown = Math.max(...find(`20-25-C-piston-cyl-${cyl}`).points.map((v) => v.x * bank));
      const valves = ['intake', 'exhaust'].map((kind) => ({ kind, face: Math.min(...find(`20-34-${kind}-valve-cyl-${cyl}-v1`).points.map((v) => v.x * bank)) }));
      for (let deg = 0; deg < 720; deg += 15) {
        const pose = evaluateFlat6Cylinder(cyl, deg);
        // Where the app's rod animation puts the big end.
        const pinX = bank * (pose.wristPinOutwardM - 0.13 * Math.cos(pose.rodSwingRad));
        const pinY = 0.45 - bank * 0.13 * Math.sin(pose.rodSwingRad);
        // Where the crank model's own pin is after the app turns it.
        const a = (-deg * Math.PI) / 180;
        const pins = crankAt(z).map((v) => [v.x * Math.cos(a) - (v.y - 0.45) * Math.sin(a), 0.45 + v.x * Math.sin(a) + (v.y - 0.45) * Math.cos(a)]);
        const onPin = pins.filter(([x, y]) => Math.abs(Math.hypot(x - pinX, y - pinY) - 0.026) < 0.0006);
        assert.ok(onPin.length > 12, `cylinder ${cyl} at ${deg} degrees: rod is off its crank pin`);
        for (const { kind, face } of valves) {
          const lift = kind === 'intake' ? pose.intakeLiftM : pose.exhaustLiftM;
          assert.ok(face - lift > crown + pose.pistonTravelM, `cylinder ${cyl} at ${deg} degrees: piston meets the ${kind} valve`);
        }
      }
    }
  });

  it('sizes each gear pair to its published ratio', () => {
    GT3_RS_GEAR_RATIOS.forEach((ratio, i) => {
      const [a, b] = GEAR_TEETH[i];
      assert.ok(Math.abs(b / a - ratio) / ratio < 0.02, `gear ${i + 1}: ${b}/${a} against ${ratio}`);
    });
  });

  it('keeps smooth normals on the meshes used to draw a selected part', () => {
    const geometry = new THREE.SphereGeometry(1, 12, 8);
    const mesh = new THREE.Mesh(geometry);
    mesh.position.set(2, 0, 0);
    const root = new THREE.Group().add(mesh);
    const batch = new THREE.BatchedMesh(1, geometry.attributes.position.count, geometry.index!.count, new THREE.MeshBasicMaterial());
    const instance = batch.addInstance(batch.addGeometry(geometry));
    const [proxy] = restorePartBases(batch, root, [{ id: 'part', mesh }], { part: instance });
    assert.ok(proxy.mesh.geometry.getAttribute('normal'));
    assert.strictEqual(proxy.mesh.geometry.userData.batchProxy, true);
  });
});
