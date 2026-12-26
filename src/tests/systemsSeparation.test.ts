import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { getShapeAABB } from '../vehicles/fleet/fleetSeparation';
import type { Vec3 } from '../vehicles/fleet/fleetTypes';

function boxDistance(b1: { min: Vec3; max: Vec3 }, b2: { min: Vec3; max: Vec3 }): number {
  const dx = Math.max(0, b1.min[0] - b2.max[0], b2.min[0] - b1.max[0]);
  const dy = Math.max(0, b1.min[1] - b2.max[1], b2.min[1] - b1.max[1]);
  const dz = Math.max(0, b1.min[2] - b2.max[2], b2.min[2] - b1.max[2]);
  return Math.max(dx, dy, dz);
}

describe('Defect §4.7: Systems Level Separates Cleanly', () => {
  it('guarantees that for every vehicle at Systems (explode 0.45), no two systems intersect and clearance >= 0.15m', () => {
    const cars = Object.values(VEHICLE_REGISTRY);
    assert.strictEqual(cars.length, 60, 'Must validate all 60 vehicles');

    for (const car of cars) {
      const model = getFleetModel(car as any);

      // Compute bounding boxes for all active systems at explode 0.45
      // (At explode 0.45, sysK = 1.0, partK = 0.0, so effective position is pos + sys)
      const clusters = new Map<string, { min: Vec3; max: Vec3 }>();
      let overallMin: Vec3 = [Infinity, Infinity, Infinity];
      let overallMax: Vec3 = [-Infinity, -Infinity, -Infinity];

      for (const p of model.parts) {
        if (p.system === '15') continue; // Body is hidden at Systems level

        const isL = p.side.endsWith('L') || p.side === 'L' || (p.side === 'C' && p.pos[0] < -0.05);
        const isR = p.side.endsWith('R') || p.side === 'R' || (p.side === 'C' && p.pos[0] > 0.05);
        const isBilateral = ['55', '50', '40'].includes(p.system);
        const clusterKey = isBilateral ? `${p.system}-${isL ? 'L' : isR ? 'R' : 'C'}` : p.system;

        const effPos: Vec3 = [p.pos[0] + p.sys[0], p.pos[1] + p.sys[1], p.pos[2] + p.sys[2]];
        const b = getShapeAABB(p.shape, effPos);
        const cur = clusters.get(clusterKey);
        if (!cur) {
          clusters.set(clusterKey, { min: [...b.min], max: [...b.max] });
        } else {
          cur.min[0] = Math.min(cur.min[0], b.min[0]);
          cur.min[1] = Math.min(cur.min[1], b.min[1]);
          cur.min[2] = Math.min(cur.min[2], b.min[2]);
          cur.max[0] = Math.max(cur.max[0], b.max[0]);
          cur.max[1] = Math.max(cur.max[1], b.max[1]);
          cur.max[2] = Math.max(cur.max[2], b.max[2]);
        }

        overallMin[0] = Math.min(overallMin[0], b.min[0]);
        overallMin[1] = Math.min(overallMin[1], b.min[1]);
        overallMin[2] = Math.min(overallMin[2], b.min[2]);
        overallMax[0] = Math.max(overallMax[0], b.max[0]);
        overallMax[1] = Math.max(overallMax[1], b.max[1]);
        overallMax[2] = Math.max(overallMax[2], b.max[2]);
      }

      // 1. Assert no two systems intersect
      const list = Array.from(clusters.entries());
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const [k1, b1] = list[i];
          const [k2, b2] = list[j];
          const overlapX = b1.min[0] < b2.max[0] && b1.max[0] > b2.min[0];
          const overlapY = b1.min[1] < b2.max[1] && b1.max[1] > b2.min[1];
          const overlapZ = b1.min[2] < b2.max[2] && b1.max[2] > b2.min[2];

          assert.ok(
            !(overlapX && overlapY && overlapZ),
            `${car.id}: Systems ${k1} and ${k2} must not intersect at Systems level`
          );

          // 2. Assert clearance >= 0.15m
          const dist = boxDistance(b1, b2);
          assert.ok(
            dist >= 0.15,
            `${car.id}: Clearance between ${k1} and ${k2} must be >= 0.15m (actual: ${dist.toFixed(3)}m)`
          );
        }
      }

      // 3. Assert layout is wider than tall (aspect ratio > 1.0)
      const totalW = overallMax[0] - overallMin[0];
      const totalH = overallMax[1] - overallMin[1];
      const totalL = overallMax[2] - overallMin[2];
      const aspectWidth = totalW / totalH;
      const aspectLength = totalL / totalH;

      assert.ok(
        aspectWidth >= 1.0 && aspectLength >= 1.0,
        `${car.id}: Exploded layout must be wider than tall (aspectWidth: ${aspectWidth.toFixed(2)}, aspectLength: ${aspectLength.toFixed(2)})`
      );
    }
  });
});
