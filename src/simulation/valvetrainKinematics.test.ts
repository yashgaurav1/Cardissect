import { test } from 'node:test';
import assert from 'node:assert';
import {
  getEngineFiringOrder,
  calculateCylinderFiringStates,
  calculateValvetrainLift,
} from './valvetrainKinematics';

test('Valvetrain Kinematics & Firing Order Model', async (t) => {
  await t.test('should return verified manufacturer firing order for Flat-6, V8, V10, V12 and W16', () => {
    const porscheFlat6 = getEngineFiringOrder('Flat-6');
    const ferrariV8 = getEngineFiringOrder('V8');
    const v10 = getEngineFiringOrder('V10');
    const lamboV12 = getEngineFiringOrder('V12');
    const bugattiW16 = getEngineFiringOrder('W16');

    // Porsche 911 GT3 RS: 1-6-2-4-3-5
    assert.deepStrictEqual(porscheFlat6, [0, 5, 1, 3, 2, 4]);
    // Flat-plane V8: 1-8-3-6-4-5-2-7
    assert.deepStrictEqual(ferrariV8, [0, 7, 2, 5, 3, 4, 1, 6]);
    assert.strictEqual(v10.length, 10);
    assert.strictEqual(lamboV12.length, 12);
    assert.strictEqual(bugattiW16.length, 16);
  });

  await t.test('should sequence cylinder firing events across 720 deg 4-stroke cycle', () => {
    // In Flat-6, firing events occur every 120 deg: 0°, 120°, 240°, 360°, 480°, 600°
    const fireCyl0 = calculateCylinderFiringStates(0, 6, 'Flat-6');
    const fireCyl5 = calculateCylinderFiringStates(120, 6, 'Flat-6');
    const fireCyl1 = calculateCylinderFiringStates(240, 6, 'Flat-6');

    // At 0 deg (or 10 deg peak), cylinder 0 (first in order) must be firing
    const cyl0State = fireCyl0.find((e) => e.cylinderIndex === 0);
    assert.ok(cyl0State?.isFiring, 'Cylinder 0 must fire at ~0-10 deg');
    assert.ok((cyl0State?.intensity ?? 0) > 0.5);

    // At 120 deg, cylinder 5 (2nd in order: 1-6-2-4-3-5 -> index 5) must be firing
    const cyl5State = fireCyl5.find((e) => e.cylinderIndex === 5);
    assert.ok(cyl5State?.isFiring, 'Cylinder 5 must fire at ~120 deg');

    // At 240 deg, cylinder 1 (3rd in order) must be firing
    const cyl1State = fireCyl1.find((e) => e.cylinderIndex === 1);
    assert.ok(cyl1State?.isFiring, 'Cylinder 1 must fire at ~240 deg');
  });

  await t.test('should calculate DOHC camshaft 1:2 speed reduction and valve lift phases', () => {
    // Camshaft rotates at half engine speed
    const valveIntake = calculateValvetrainLift(450); // Mid-intake stroke
    const valveExhaust = calculateValvetrainLift(240); // Mid-exhaust stroke
    const valveOverlap = calculateValvetrainLift(360); // TDC valve overlap
    const valveClosed = calculateValvetrainLift(90);  // Compression stroke

    assert.strictEqual(valveIntake.camAngleDeg, 225); // 450 / 2 = 225 deg
    assert.strictEqual(valveIntake.activeValvePhase, 'Intake');
    assert.ok(valveIntake.intakeValveLiftMM > 8.0, 'Intake valve must achieve high lift near mid-stroke');

    assert.strictEqual(valveExhaust.activeValvePhase, 'Exhaust');
    assert.ok(valveExhaust.exhaustValveLiftMM > 8.0, 'Exhaust valve must achieve high lift on exhaust stroke');

    assert.strictEqual(valveOverlap.activeValvePhase, 'Overlap');
    assert.ok(valveOverlap.intakeValveLiftMM > 0 && valveOverlap.exhaustValveLiftMM > 0);

    assert.strictEqual(valveClosed.activeValvePhase, 'Seated Closed');
    assert.strictEqual(valveClosed.intakeValveLiftMM, 0);
    assert.strictEqual(valveClosed.exhaustValveLiftMM, 0);
  });
});
