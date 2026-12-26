import { describe, it } from 'node:test';
import assert from 'node:assert';
import { pistonDrop, pistonPinDistance, rodAngle, parseFiringOrder, firingPhases, advanceCrank, shaftRpm } from './engineKinematics';

const r = 0.0815 / 2; // 911 GT3 RS stroke 81.5 mm (record)
const l = 0.1405; // rod length, estimated

describe('crank-slider kinematics', () => {
  it('piston is at TDC at 0 deg and BDC at 180 deg; travel equals stroke', () => {
    assert(Math.abs(pistonDrop(0, r, l)) < 1e-12);
    assert(Math.abs(pistonDrop(Math.PI, r, l) - 2 * r) < 1e-12);
  });
  it('piston is past mid-stroke at 90 deg (finite rod length)', () => {
    assert(pistonDrop(Math.PI / 2, r, l) > r);
  });
  it('pin distance is symmetric about TDC', () => {
    assert(Math.abs(pistonPinDistance(0.7, r, l) - pistonPinDistance(-0.7, r, l)) < 1e-12);
  });
  it('rod angle is zero at TDC and maximal near 90 deg', () => {
    assert.strictEqual(rodAngle(0, r, l), 0);
    assert(Math.abs(rodAngle(Math.PI / 2, r, l) - Math.asin(r / l)) < 1e-12);
  });
});

describe('firing order', () => {
  it('parses the 911 firing order from the record string', () => {
    assert.deepStrictEqual(parseFiringOrder('1-6-2-4-3-5'), [1, 6, 2, 4, 3, 5]);
    assert.strictEqual(parseFiringOrder(null), null);
  });
  it('flat-six fires every 120 deg; opposed cylinders 1 and 4 are 360 deg apart (same piston position)', () => {
    const p = firingPhases([1, 6, 2, 4, 3, 5]);
    assert.strictEqual(p[1], 0);
    assert.strictEqual(p[6], 120);
    assert.strictEqual(p[4], 360);
    assert.strictEqual((p[4] - p[1]) % 360, 0);
    assert.strictEqual((p[5] - p[2]) % 360, 0);
    assert.strictEqual((p[6] - p[3] + 720) % 360, 0);
  });
});

describe('drivetrain', () => {
  it('crank advances 6*rpm deg/s scaled, wrapping at 720', () => {
    assert(Math.abs(advanceCrank(0, 1000, 1, 1) - (6000 % 720)) < 1e-9);
    assert(Math.abs(advanceCrank(700, 60, 1, 1) - 340) < 1e-9);
  });
  it('first gear 3.75 and final drive 4.19 at 9000 rpm', () => {
    assert(Math.abs(shaftRpm(9000, 3.75, 4.19) - 9000 / 3.75 / 4.19) < 1e-9);
    assert.strictEqual(shaftRpm(9000, 0), 0);
  });
});
