import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { getGuidedTour } from '../data/guidedTours';
import { getDepthNote } from '../data/encyclopediaDepth';
import { computeWheelSpeed, GT3_RS_GEAR_RATIOS } from '../generators/driveline/pdkRatios';
import { useSimulationStore } from '../stores/simulationStore';

const INDEX_PATH = path.resolve(
  process.cwd(),
  'public/models/porsche-911-gt3-rs-992/anatomy.index.json'
);
const RECORD_PATH = path.resolve(
  process.cwd(),
  'src/data/vehicles/porsche-911-gt3-rs-992.json'
);
const anatomyIndex = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8')) as Record<string, unknown>;
const gt3rsRecord = JSON.parse(fs.readFileSync(RECORD_PATH, 'utf8')) as {
  transmission: { gearRatios: { gear: number; ratio: number }[] };
};

describe('Engineering Intelligence wave regressions', () => {
  it('defines the exact 8-stage ICE Power Flow with valid 911 GT3 RS 3D node IDs', () => {
    const tour = getGuidedTour('power', true);
    assert.ok(tour, 'Power flow tour must exist');
    assert.deepStrictEqual(
      tour.steps.map((s) => s.title),
      [
        'Combustion',
        'Pistons',
        'Connecting rods',
        'Crankshaft',
        'PDK gearbox',
        'Differential',
        'Driveshafts',
        'Wheels',
      ]
    );
    for (const step of tour.steps) {
      assert.ok(step.partId911, `Step "${step.title}" must target a real 911 GLB node`);
      assert.ok(
        Object.prototype.hasOwnProperty.call(anatomyIndex, step.partId911),
        `Target node "${step.partId911}" missing from anatomy.index.json`
      );
    }
  });

  it('matches GT3 RS PDK gear ratios directly to the vehicle JSON record', () => {
    const recordRatios = gt3rsRecord.transmission.gearRatios.map((r) => r.ratio);
    assert.deepStrictEqual([...GT3_RS_GEAR_RATIOS], recordRatios);
    const first = computeWheelSpeed(9000, 1);
    const seventh = computeWheelSpeed(9000, 7);
    assert.ok(first.wheelRPM > 0 && seventh.wheelRPM > first.wheelRPM);
    assert.ok(seventh.roadKMH > first.roadKMH * 4);
    assert.ok(Math.abs(first.crankRadPerSec - (9000 * 2 * Math.PI) / 60) < 1e-6);
  });

  it('clamps and resets interactive mechanical control overrides safely', () => {
    const s = useSimulationStore.getState();
    s.setManualGear(99);
    s.setSteeringAngleDeg(90);
    s.setSuspensionCompressionMM(120);
    s.setBrakeApplication(2.5);
    let cur = useSimulationStore.getState();
    assert.strictEqual(cur.manualGear, 7);
    assert.strictEqual(cur.steeringAngleDeg, 30);
    assert.strictEqual(cur.suspensionCompressionMM, 45);
    assert.strictEqual(cur.brakeApplication, 1);

    s.setManualGear(0);
    s.setSteeringAngleDeg(-90);
    s.setSuspensionCompressionMM(-90);
    s.setBrakeApplication(-1);
    cur = useSimulationStore.getState();
    assert.strictEqual(cur.manualGear, 1);
    assert.strictEqual(cur.steeringAngleDeg, -30);
    assert.strictEqual(cur.suspensionCompressionMM, -35);
    assert.strictEqual(cur.brakeApplication, 0);

    s.resetMechanicalControls();
    cur = useSimulationStore.getState();
    assert.strictEqual(cur.manualGear, null);
    assert.strictEqual(cur.steeringAngleDeg, 0);
    assert.strictEqual(cur.suspensionCompressionMM, 0);
    assert.strictEqual(cur.brakeApplication, 0);
  });

  it('provides typical construction, failure modes, and architecture comparisons across systems', () => {
    for (const [name, code] of [
      ['Piston', '20'],
      ['PDK transmission', '30'],
      ['PCCB brake caliper', '50'],
      ['Double wishbone', '40'],
      ['Central radiator', '60'],
      ['Rear wing', '65'],
      ['Battery pack', '25'],
    ] as const) {
      const note = getDepthNote(name, code);
      assert.ok(note && note.typicalConstruction.length > 15 && note.failureMode.length > 15 && note.architectureDiff.length > 15);
    }
  });
});
