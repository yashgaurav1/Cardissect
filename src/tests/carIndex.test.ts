import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';

const CAR_INDEX: [string, string, string][] = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../public/car-index.json'), 'utf8'));

test('car-index.json lists exactly the cars in the registry, with their names', () => {
  assert.equal(CAR_INDEX.length, Object.keys(VEHICLE_REGISTRY).length);
  for (const [id, make, model] of CAR_INDEX) {
    assert.ok(VEHICLE_REGISTRY[id], `${id} is not in the registry`);
    assert.deepEqual([make, model], [VEHICLE_REGISTRY[id].make, VEHICLE_REGISTRY[id].model]);
  }
});
