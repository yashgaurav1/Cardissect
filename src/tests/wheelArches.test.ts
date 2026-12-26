import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { deriveContext } from '../vehicles/fleet/fleetContext';

test('wheel arches: for every car, tyre outer x at each axle <= body half-width at that z + 0.02m', () => {
  const cars = Object.entries(VEHICLE_REGISTRY);
  assert.equal(cars.length, 60, 'Expected 60 vehicles in registry');

  const violations: string[] = [];

  for (const [slug, record] of cars) {
    const c = deriveContext(record as any);
    const model = getFleetModel(record as any);

    const bodyPart = model.parts.find((p) => p.id.includes('body-envelope') || (p.system === '15' && p.shape.kind === 'body'));
    assert.ok(bodyPart, `Vehicle ${slug} missing body part`);
    assert.equal(bodyPart.shape.kind, 'body', `Vehicle ${slug} body part is not shape kind body`);

    const stations = (bodyPart.shape as any).stations;
    assert.ok(Array.isArray(stations) && stations.length > 0, `Vehicle ${slug} has no body stations`);

    const zF = c.zF;
    const tyreOuterF = c.tF / 2 + c.tyreF.w / 2;
    const stationF = stations.reduce((closest, s) => (Math.abs(s.z - zF) < Math.abs(closest.z - zF) ? s : closest), stations[0]);

    const zR = c.zR;
    const tyreOuterR = c.tR / 2 + c.tyreR.w / 2;
    const stationR = stations.reduce((closest, s) => (Math.abs(s.z - zR) < Math.abs(closest.z - zR) ? s : closest), stations[0]);

    const diffF = tyreOuterF - (stationF.halfWidth + 0.02);
    const diffR = tyreOuterR - (stationR.halfWidth + 0.02);

    if (diffF > 1e-4) {
      violations.push(`${slug} FRONT: tyreOuter=${tyreOuterF.toFixed(3)}m > bodyHalfWidth=${stationF.halfWidth.toFixed(3)}m + 0.02m (diff=${(diffF * 100).toFixed(2)}cm)`);
    }
    if (diffR > 1e-4) {
      violations.push(`${slug} REAR: tyreOuter=${tyreOuterR.toFixed(3)}m > bodyHalfWidth=${stationR.halfWidth.toFixed(3)}m + 0.02m (diff=${(diffR * 100).toFixed(2)}cm)`);
    }
  }

  assert.deepEqual(violations, [], `Found wheel arch violations:\n${violations.join('\n')}`);
});
