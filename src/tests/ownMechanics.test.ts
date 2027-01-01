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
import { getDepthNote } from '../data/encyclopediaDepth';
import { getEncyclopediaEntry } from '../data/componentEncyclopedia';
import { P959_SHAFTS } from '../vehicles/fleet/p959Mechanics';
import { F1_SHAFTS } from '../vehicles/fleet/f1Mechanics';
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

/** Every piston at the top of its stroke when its cylinder fires, and clear of its valves all the way round. */
function checkTiming(slug: string, cylinders: number, crownHeight: number) {
  const car = read(slug);
  const { deckD, banks } = deriveContext(car);
  const { parts } = buildFleetModel(car, blenderBodyOf(slug));
  const pistons = parts.filter((p) => p.motion?.role === 'piston');
  assert.equal(pistons.length, cylinders);
  const order = String(car.engine.firingOrder).split('-').map(Number);
  for (const piston of pistons) {
    const n = Number(/(\d+)$/.exec(piston.name)![1]);
    const { phase = 0, throw: r = 0, rodLen: l = 0 } = piston.motion!;
    const fires = banks[0].a + (order.indexOf(n) * 2 * TURN) / cylinders;
    assert.ok(Math.abs(wristDistance(fires + phase, r, l) - (r + l)) < 1e-6, `${slug} cylinder ${n}`);
    const valves = parts.filter((p) => p.motion?.role === 'valve' && p.name.endsWith(`cylinder ${n}`));
    assert.equal(valves.length, 2);
    for (const v of valves) {
      assert.equal(valveOpening(fires, v.motion!.phase!), 0, `${v.name} is shut at the firing point`);
      for (let d = 0; d < 720; d += 2) {
        const at = (d * Math.PI) / 180;
        const crown = wristDistance(at + phase, r, l) + crownHeight - 0.0016; // the pockets cut for the valves
        const valve = deckD - 0.001 - v.motion!.lift! * valveOpening(at, v.motion!.phase!);
        assert.ok(valve - crown > 0, `${slug}: ${v.name} meets the piston at ${d} degrees`);
      }
    }
  }
}

test('every piston is at the top of its stroke when its cylinder fires, and no valve touches it', () => {
  checkTiming('ferrari-f40', 8, 0.0355);
  checkTiming('mclaren-f1', 12, 0.0368);
  checkTiming('porsche-959', 6, 0.037);
});

test('the F1 has the layout its makers described, and its gears reach each other', () => {
  const parts = buildFleetModel(read('mclaren-f1'), blenderBodyOf('mclaren-f1')).parts;
  const named = (re: RegExp) => parts.filter((p) => re.test(p.baseName ?? p.name));
  assert.equal(named(/^Catalytic converter/).length, 4);
  assert.equal(named(/^Water pump/).length, 2);
  assert.equal(named(/^Underbody fan/).length, 2);
  assert.equal(named(/^Timing chain/).length, 2);
  assert.equal(named(/^Anti-roll bar/).length, 1);
  assert.equal(named(/^Brake disc/).every((p) => !/airbrake/i.test(p.name)), true);
  assert.ok(Math.abs(named(/^Differential ring gear/)[0].pos[0]) > 0.1, 'the final drive sits to one side');
  const { input, output } = F1_SHAFTS;
  const pairs = named(/^Gear pair/).map((p) => p.pos[0]);
  assert.equal(pairs.length, 6);
  const gap = Math.hypot(input.y - output.y, input.z - output.z);
  assert.ok(gap > 0.07 && gap < 0.1);
  pairs.sort((a, b) => a - b).forEach((x, i) => i && assert.ok(x - pairs[i - 1] > 0.033, 'gears must not overlap'));
  for (const p of parts.filter((q) => ['20', '30', '35', '60', '70'].includes(q.system))) assert.ok(getPartFunction(p.genericId, p.name, p.geomKind)?.functionText, p.name);
  for (const re of [/^Timing chain/, /^Transverse gear shaft/, /^Underbody fan/]) assert.equal(getPartFunction(named(re)[0].genericId, named(re)[0].name, null)?.ownText, true);
});

test('the 959 keeps its engine behind the rear axle, its differential in the gearbox and two dampers at every wheel', () => {
  const car = read('porsche-959');
  const parts = buildFleetModel(car, blenderBodyOf('porsche-959')).parts;
  const named = (re: RegExp) => parts.filter((p) => re.test(p.baseName ?? p.name));
  const one = (re: RegExp) => named(re)[0];
  const axle = one(/^Rear differential$/).pos[2];
  assert.ok(one(/^Flywheel$/).pos[2] > axle && one(/^Crankcase$/).pos[2] > axle + 0.3);
  assert.ok(named(/^Gear pair/).length === 6 && named(/^Gear pair/).every((p) => p.pos[2] < axle));
  assert.ok(P959_SHAFTS.input - P959_SHAFTS.pinion > 0.07, 'the input shaft passes over the differential');
  assert.equal(named(/^Damper \(/).length, 4);
  assert.equal(named(/^Ride-height damper \(/).length, 4);
  assert.equal(named(/^Turbocharger \d$/).length, 2);
  assert.ok(one(/^PSK clutch plates$/).pos[2] < -0.8, 'the clutch that shares the drive sits by the front axle');
  // A boxer: opposite pistons have crank pins half a turn apart, so they move out and in together
  const throws = crankThrows(3, car).map((a) => Math.round((a / TURN) * 360));
  assert.deepEqual(throws, [0, 120, 240]);
  const phase = (n: number) => parts.find((p) => p.motion?.role === 'piston' && p.name.endsWith(`cylinder ${n}`))!.motion!.phase!;
  for (const n of [1, 2, 3]) assert.ok(Math.abs(Math.cos(phase(n) - phase(n + 3)) - 1) < 1e-9, `cylinders ${n} and ${n + 3}`);
  for (const p of parts.filter((q) => ['20', '30', '35', '60', '70'].includes(q.system))) assert.ok(getPartFunction(p.genericId, p.name, p.geomKind)?.functionText, p.name);
  for (const re of [/^PSK clutch plates/, /^Engine cooling fan$/, /^Ride-height damper spring/, /^Chain cover$/]) assert.equal(getPartFunction(one(re).genericId, one(re).name, null)?.ownText, true);
});

test('a part with its own text is not given the general text of its whole system', () => {
  assert.equal(getDepthNote('Chain cover', '20', false), null);
  assert.equal(getEncyclopediaEntry('Chain cover', '20', false), null);
  assert.equal(getDepthNote('Engine cooling fan', '20'), null, 'not a radiator fan');
  assert.match(getDepthNote('PSK clutch plates', '30', false)!.typicalConstruction, /clutch/);
  assert.match(getDepthNote('Radiator cooling fan (left)', '60')!.typicalConstruction, /fin-and-tube/);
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
  for (const [name, word] of [['Cylinder liner, cylinder 1', /sleeve/], ['Intake valves, cylinder 1', /let air and fuel/], ['Exhaust valve springs, cylinder 3', /Close the valves/], ['Turbocharger rotor 1', /one shaft/], ['Limited-slip clutch plates', /rear wheel/], ['Centre-lock nut (front left)', /One large nut/], ['Brake pads (front left)', /friction/], ['Gearbox input shaft', /clutch/]] as const) {
    assert.match(getPartFunction(name)?.functionText ?? '', word, name);
  }
  assert.ok(!buildFleetModel(read('ferrari-458-speciale'), null).parts.some((p) => p.motion?.role === 'valve'));
});
