import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getGuidedTour } from '../data/guidedTours';
import { getDepthNote } from '../data/encyclopediaDepth';
import { resolveSmartFocus } from '../scene/focusTargets';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getFleetModel } from '../vehicles/fleet/fleetModel';

describe('Breakthrough features: Guided Tours, Encyclopedia Depth & Smart Focus', () => {
  it('provides adapted guided tours for both ICE and pure EV architectures', () => {
    for (const id of ['power', 'air', 'braking', 'aero'] as const) {
      const ice = getGuidedTour(id, true);
      const ev = getGuidedTour(id, false);
      assert.ok(ice && ice.steps.length >= 3, `ICE tour ${id} should have >= 3 steps`);
      assert.ok(ev && ev.steps.length >= 3, `EV tour ${id} should have >= 3 steps`);
    }
    const evPower = getGuidedTour('power', false)!;
    assert.ok(evPower.title.toLowerCase().includes('electric'));
    assert.strictEqual(getGuidedTour(null, true), null);
  });

  it('provides failureMode and architectureDiff notes across core systems', () => {
    for (const [name, code] of [
      ['Turbocharger 1', '20'],
      ['Piston, cylinder 1', '20'],
      ['Brake caliper (front left)', '50'],
      ['Battery pack tray', '25'],
      ['Rear wing', '65'],
      ['Gearbox casing', '30'],
    ] as const) {
      const note = getDepthNote(name, code);
      assert.ok(note && note.failureMode.length > 20, `Missing failureMode for ${name}`);
      assert.ok(note && note.architectureDiff.length > 20, `Missing architectureDiff for ${name}`);
    }
  });

  it('computes finite smart focus poses for mid-engine ICE, front-engine GT, and pure EVs', () => {
    for (const slug of ['lamborghini-huracan-sto', 'aston-martin-vanquish-2025', 'rimac-nevera']) {
      const rec = (VEHICLE_REGISTRY as any)[slug];
      assert.ok(rec, `Missing record ${slug}`);
      const parts = getFleetModel(rec).parts;
      for (const preset of ['engine_bay', 'wheel_brake'] as const) {
        const pose = resolveSmartFocus(preset, parts, 0, false);
        assert.ok(pose, `No smart focus pose for ${slug} ${preset}`);
        assert.ok([...pose.pos, ...pose.target].every(Number.isFinite));
      }
    }
  });
});
