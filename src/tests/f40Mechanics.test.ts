import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { buildFleetModel } from '../vehicles/fleet/fleetModel';
import { deriveContext } from '../vehicles/fleet/fleetContext';
import { crankThrows, firesSideToSide, valveOpening, wristDistance } from '../vehicles/fleet/engineMotion';
import { turnWithEngine } from '../vehicles/fleet/partMotion';
import { MECHANICS_SLUGS, blenderBodyOf } from '../vehicles/fleet/blenderBodies';
import { getPartFunction } from '../vehicles/fleet/partFunctions';

const read = (slug: string) => JSON.parse(fs.readFileSync(`src/data/vehicles/${slug}.json`, 'utf8'));
const record = read('ferrari-f40');
const model = buildFleetModel(record, blenderBodyOf('ferrari-f40'));
const TURN = Math.PI * 2;

test('each car with its own mechanics has both files, and every shape in them is a part of that car', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const slug of MECHANICS_SLUGS) {
    assert.match(String(blenderBodyOf(slug)?.mechanics), /^[0-9a-f]{8}$/);
    const parts = buildFleetModel(read(slug), blenderBodyOf(slug)).parts;
    const known = new Set(parts.map((p) => p.genericId));
    for (const file of ['mechanics.glb', 'mechanics.low.glb']) {
      const names = (await io.read(`public/models/${slug}/${file}`)).getRoot().listScenes()[0].listChildren().map((n) => n.getName());
      assert.deepEqual(names.filter((n) => !known.has(n)), []);
      const made = new Set(names);
      const missing = parts.filter((p) => ['20', '30', '35', '40', '45', '50', '60', '70'].includes(p.system) && !made.has(p.genericId!)).map((p) => p.name);
      assert.deepEqual(missing, [], `${file}: still generic`);
    }
  }
});

test('the F40 fires left and right in turn, so its crank pins lie in one plane', () => {
  assert.ok(firesSideToSide(record.engine.firingOrder));
  assert.deepEqual(crankThrows(4, record).map((a) => Math.round((a / TURN) * 360)), [0, 180, 180, 0]);
  assert.equal(firesSideToSide('1-8-4-3-6-5-7-2'), false);
});

test('every piston is at the top of its stroke when its cylinder fires, and no valve touches it', () => {
  const { deckD, banks } = deriveContext(record);
  const pistons = model.parts.filter((p) => p.motion?.role === 'piston');
  assert.equal(pistons.length, 8);
  const order = String(record.engine.firingOrder).split('-').map(Number);
  for (const piston of pistons) {
    const n = Number(/(\d+)$/.exec(piston.name)![1]);
    const { phase = 0, throw: r = 0, rodLen: l = 0 } = piston.motion!;
    const fires = banks[0].a + order.indexOf(n) * (Math.PI / 2);
    assert.ok(Math.abs(wristDistance(fires + phase, r, l) - (r + l)) < 1e-6, `cylinder ${n}`);
    const valves = model.parts.filter((p) => p.motion?.role === 'valve' && p.name.endsWith(`cylinder ${n}`));
    assert.equal(valves.length, 2);
    for (const v of valves) {
      assert.equal(valveOpening(fires, v.motion!.phase!), 0, `${v.name} is shut at the firing point`);
      for (let d = 0; d < 720; d += 2) {
        const at = (d * Math.PI) / 180;
        const crown = wristDistance(at + phase, r, l) + 0.0355 - 0.0016; // the pockets cut for the valves
        const valve = deckD - 0.001 - v.motion!.lift! * valveOpening(at, v.motion!.phase!);
        assert.ok(valve - crown > 0, `${v.name} meets the piston at ${d} degrees`);
      }
    }
  }
});

test('a valve moves down its stem by its lift and comes back', () => {
  const p = model.parts.find((q) => q.motion?.role === 'valve')!;
  const move = (crank: number) => {
    const pos = new THREE.Vector3();
    turnWithEngine(p, crank, 0, pos, new THREE.Quaternion());
    return pos.length();
  };
  assert.ok(Math.abs(move(p.motion!.phase!) - p.motion!.lift!) < 1e-9);
  assert.equal(move(p.motion!.phase! + TURN), 0);
});

test('the F40 has its own text for the parts only it has, and other cars keep the generic layout', () => {
  for (const [name, word] of [['Cylinder liner, cylinder 1', /sleeve/], ['Intake valves, cylinder 1', /let compressed air/], ['Exhaust valve springs, cylinder 3', /Close the valves/], ['Turbocharger rotor 1', /one shaft/], ['Limited-slip clutch plates', /rear wheel/], ['Centre-lock nut (front left)', /One large nut/], ['Brake pads (front left)', /friction/], ['Gearbox input shaft', /clutch/]] as const) {
    assert.match(getPartFunction(name)?.functionText ?? '', word, name);
  }
  assert.ok(!buildFleetModel(read('ferrari-458-speciale'), null).parts.some((p) => p.motion?.role === 'valve'));
});
