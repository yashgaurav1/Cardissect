import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { classifyParts } from '../vehicles/fleet/fleetBatches';
import { getGuidedTour } from '../data/guidedTours';
import { getVehiclePartContext } from '../data/vehiclePartContext';
import { getEncyclopediaEntry } from '../data/componentEncyclopedia';

const DOSSIER_DIR = path.resolve(process.cwd(), 'public/dossiers');

describe('OEM Engineering Reconstruction: dossiers, architecture & context', () => {
  it('generates 60 truthful JSON dossiers matching the registry with 15 gates each', () => {
    const cars = Object.values(VEHICLE_REGISTRY) as any[];
    assert.strictEqual(cars.length, 60);
    for (const car of cars) {
      const p = path.join(DOSSIER_DIR, `${car.id}.json`);
      assert.ok(fs.existsSync(p), `Missing dossier JSON for ${car.id}`);
      const d = JSON.parse(fs.readFileSync(p, 'utf8'));
      assert.strictEqual(d.slug, car.id);
      assert.strictEqual(d.identity.make, car.make);
      assert.strictEqual(d.identity.model, car.model);
      assert.strictEqual(d.qualityGates.length, 15, `${car.id} must have 15 quality gates`);
      // Honesty rule: no vehicle may claim OEM-authentic CAD without real licensed CAD assets
      assert.notStrictEqual(d.classification, 'OEM-authentic');
      assert.notStrictEqual(d.classification, 'Licensed accurate model');
      assert.strictEqual(
        d.gateCounts.pass + d.gateCounts.partial + d.gateCounts.gap,
        15,
        `${car.id} gate counts must sum to 15`
      );
    }
  });

  it('places front-mid rear-transaxle gearboxes at the rear axle with a rigid torque tube', () => {
    for (const slug of [
      'aston-martin-vanquish-2025',
      'aston-martin-one-77',
      'ferrari-12cilindri',
      'ferrari-purosangue',
      'lexus-lfa',
    ]) {
      const rec = (VEHICLE_REGISTRY as any)[slug];
      const model = getFleetModel(rec);
      const gearbox = model.parts.find((p) => p.system === '30' && p.assembly === 'Gearbox' && p.shape.kind === 'block');
      const torqueTube = model.parts.find((p) => p.system === '30' && /torque tube/i.test(p.baseName ?? p.name));
      assert.ok(gearbox, `${slug} missing gearbox mesh`);
      assert.ok(torqueTube, `${slug} missing rigid torque tube mesh`);
      assert.ok(gearbox.pos[2] > 0.7, `${slug} gearbox should sit at rear axle (got z=${gearbox.pos[2].toFixed(2)})`);
    }
  });

  it('differentiates W16 quad-turbo cooling, mid-engine turbo intercoolers, and NA cars', () => {
    const chiron = getFleetModel((VEHICLE_REGISTRY as any)['bugatti-chiron-super-sport']);
    const chironRadiators = chiron.parts.filter((p) => p.system === '60' && p.shape.kind === 'radiator');
    assert.ok(chironRadiators.length >= 6, `Chiron W16 should have >= 6 cooling cores (got ${chironRadiators.length})`);

    const huracan = getFleetModel((VEHICLE_REGISTRY as any)['lamborghini-huracan-sto']);
    const huracanIntercoolers = huracan.parts.filter((p) => /intercooler/i.test(p.baseName ?? p.name));
    assert.strictEqual(huracanIntercoolers.length, 0, 'NA Huracán STO must not have turbo charge-air intercoolers');

    const { carbonParts, metalParts } = classifyParts(huracan.parts);
    assert.ok(carbonParts.some((r) => r.part.id.includes('65-30')), 'Huracán STO front splitter must route to carbon batch');
    assert.ok(metalParts.some((r) => r.part.id.includes('65-34')), 'Huracán STO splitter tie rods must route to metal batch');
  });

  it('builds architecture-specific Power Flow tours without cross-architecture leakage', () => {
    const gt3 = getGuidedTour('power', true, (VEHICLE_REGISTRY as any)['porsche-911-gt3-rs-992'])!;
    assert.strictEqual(gt3.steps.length, 8);
    assert.ok(gt3.title.includes('911 GT3 RS'));

    const nevera = getGuidedTour('power', false, (VEHICLE_REGISTRY as any)['rimac-nevera'])!;
    assert.ok(nevera.title.toLowerCase().includes('quad-motor'));
    assert.ok(nevera.steps.every((s) => !/piston|crank|exhaust|turbo/i.test(s.title)));

    const chiron = getGuidedTour('power', true, (VEHICLE_REGISTRY as any)['bugatti-chiron-super-sport'])!;
    assert.ok(chiron.title.includes('W16'));
    assert.ok(chiron.steps.some((s) => /quad turbo/i.test(s.title)));
    assert.ok(chiron.steps.some((s) => /AWD/i.test(s.title)));

    const vanquish = getGuidedTour('power', true, (VEHICLE_REGISTRY as any)['aston-martin-vanquish-2025'])!;
    assert.ok(vanquish.steps.some((s) => /torque tube/i.test(s.title)));
    assert.ok(vanquish.steps.some((s) => /rear transaxle/i.test(s.title)));

    const huracan = getGuidedTour('power', true, (VEHICLE_REGISTRY as any)['lamborghini-huracan-sto'])!;
    assert.ok(huracan.steps.some((s) => /natural aspiration/i.test(s.title)));
    assert.ok(huracan.steps.every((s) => !/turbo/i.test(s.title)));
  });

  it('contextualizes component inspector notes strictly from each vehicle record', () => {
    const huracanCtx = getVehiclePartContext((VEHICLE_REGISTRY as any)['lamborghini-huracan-sto'], 'Crankshaft', '20')!;
    assert.ok(huracanCtx.lines.some((l) => l.value.includes('V10')));
    assert.ok(huracanCtx.lines.some((l) => l.value.includes('1-6-5-10-2-7-3-8-4-9')));

    const gt3Ctx = getVehiclePartContext((VEHICLE_REGISTRY as any)['porsche-911-gt3-rs-992'], 'Crankshaft', '20')!;
    assert.ok(gt3Ctx.lines.some((l) => l.value.includes('Flat-6')));
    assert.ok(gt3Ctx.lines.some((l) => l.value.includes('1-6-2-4-3-5')));

    const neveraCtx = getVehiclePartContext((VEHICLE_REGISTRY as any)['rimac-nevera'], 'Battery pack tray', '25')!;
    assert.ok(neveraCtx.lines.some((l) => l.value.includes('4 electric')));
    assert.ok(neveraCtx.lines.some((l) => l.value.includes('120 kWh')));

    const vanquishCtx = getVehiclePartContext((VEHICLE_REGISTRY as any)['aston-martin-vanquish-2025'], 'Gearbox casing', '30')!;
    assert.ok(vanquishCtx.note.toLowerCase().includes('torque tube'));

    const neveraBat = getEncyclopediaEntry('120 kWh Structural H-Shaped Carbon Battery Housing', '25');
    assert.strictEqual(neveraBat?.label, 'Traction battery pack');

    // Rimac Nevera official PDF reconciliation regression checks (standard 150-unit Nevera)
    const nevera = (VEHICLE_REGISTRY as any)['rimac-nevera'];
    assert.strictEqual(nevera.electricDrive.combinedOutputTorqueNM.value, 2340);
    assert.strictEqual(nevera.dimensions.heightMM.value, 1240);
    assert.strictEqual(nevera.dimensions.widthMM.value, 2052);
    assert.ok(nevera.partsTree.some((p: any) => p.name.includes('220 kW')));
    assert.ok(nevera.partsTree.some((p: any) => p.name.includes('480 kW')));
    assert.ok(nevera.electricDrive.thermalManagement.includes('5 cooling systems'));

    // Bugatti Chiron Super Sport official Newsroom reconciliation regression checks
    const chiron = (VEHICLE_REGISTRY as any)['bugatti-chiron-super-sport'];
    assert.strictEqual(chiron.engine.peakPowerKW.value, 1176);
    assert.strictEqual(chiron.performance.acceleration0to200KMH.value, 5.5);
  });
});
