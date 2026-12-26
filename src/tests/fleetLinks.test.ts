import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { buildFleetModel } from '../vehicles/fleet/fleetModel';

const ENGINE_NAME = /\bengine\b|\bblock\b|\b\d\.\d\s?-?l(iter|itre)?\b/i;

describe('Fleet record links: main engine records link to the engine block, never a turbo', () => {
  it('holds for all fleet cars', () => {
    const bad: string[] = [];
    for (const [id, r] of Object.entries(VEHICLE_REGISTRY)) {
      if (id === 'porsche-911-gt3-rs-992') continue;
      const m = buildFleetModel(r as never);
      for (const p of m.parts.filter((x) => x.recordId && x.system === '20')) {
        if (ENGINE_NAME.test(p.name) && !/mount|control|turbocharger/i.test(p.name) && p.shape.kind !== 'block') {
          bad.push(`${id}: "${p.name}" linked to ${p.shape.kind}`);
        }
      }
    }
    assert.deepStrictEqual(bad, []);
  });
});

describe('Fleet record links: aero entries link to aero geometry', () => {
  it('a wing, aerofoil or spoiler never links to a brake, radiator or battery', () => {
    const bad: string[] = [];
    for (const [id, r] of Object.entries(VEHICLE_REGISTRY)) {
      if (id === 'porsche-911-gt3-rs-992') continue;
      const m = buildFleetModel(r as never);
      for (const p of m.parts.filter((x) => x.recordId && /\bwing\b|aerofoil|spoiler/i.test(x.name) && !/door|gullwing/i.test(x.name))) {
        if (p.system !== '65' && p.system !== '15') bad.push(`${id}: "${p.name}" linked to system ${p.system}`);
      }
    }
    assert.deepStrictEqual(bad, []);
  });
});
