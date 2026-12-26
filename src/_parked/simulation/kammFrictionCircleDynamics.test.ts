import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateKammFrictionCircle,
  generateKammEllipsePoints,
  KAMM_MOTORSPORT_PRESETS,
  TIRE_COMPOUND_PRESETS,
} from './kammFrictionCircleDynamics';

describe('Dynamic Kamm Friction Circle & Combined Traction Model (ADS-2026 Ch. 55)', () => {
  it('should calculate pure longitudinal force when lateral slip is zero', () => {
    const res = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 0.0,
      slipRatioPct: 8.5, // Peak drive slip
      baseFrictionMu: 1.45,
    });

    assert.ok(res.actualFxLongitudinalN > 0, 'Drive force must be positive');
    assert.strictEqual(res.actualFyLateralN, 0, 'Lateral force must be zero at zero slip angle');
    assert.strictEqual(res.quadrant, 'PURE_LONGITUDINAL');
    assert.ok(res.longitudinalForcePct > 80, 'Peak slip ratio should achieve > 80% longitudinal capacity');
    assert.ok(!res.isSaturated, 'Operating within peak friction should not saturate');
  });

  it('should calculate pure lateral cornering force when slip ratio is zero', () => {
    const res = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 6.5, // Peak cornering slip angle
      slipRatioPct: 0.0,
      baseFrictionMu: 1.45,
    });

    assert.ok(res.actualFyLateralN > 0, 'Lateral cornering force must be positive');
    assert.strictEqual(res.actualFxLongitudinalN, 0, 'Longitudinal force must be zero');
    assert.strictEqual(res.quadrant, 'PURE_LATERAL');
    assert.ok(res.lateralForcePct > 80, 'Peak slip angle should achieve > 80% lateral capacity');
    assert.ok(res.selfAligningTorqueNm < 0, 'Self-aligning torque Mz must oppose slip angle');
  });

  it('should enforce Kamm friction ellipse coupling and clamp forces when saturated', () => {
    // Demanding high braking (-14%) AND high steering (8.5°) simultaneously
    const res = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 8.5,
      slipRatioPct: -14.0,
      baseFrictionMu: 1.45,
    });

    assert.ok(res.isSaturated, 'Combined extreme demand must saturate friction ellipse');
    assert.strictEqual(res.tractionRegime, 'SATURATED_MACRO_SLIDE');
    assert.strictEqual(res.gripUtilizationPct, 100.0, 'Utilization must clamp to 100%');
    assert.ok(res.excessGripDeficitN > 0, 'Deficit must be positive when saturated');
    assert.strictEqual(res.quadrant, 'QUADRANT_IV_BRAKE_RIGHT');

    // Clamped resultant force must not exceed the theoretical limit by more than 6%
    assert.ok(
      res.resultantForceN <= res.fXMaxLongitudinalN * 1.02,
      `Resultant (${res.resultantForceN}N) must be bounded by FxMax (${res.fXMaxLongitudinalN}N)`
    );
  });

  it('should model normal load sensitivity (Fz load de-rating)', () => {
    const lightRes = calculateKammFrictionCircle({
      normalLoadFzN: 2500,
      slipAngleDeg: 4.0,
      slipRatioPct: 0.0,
      baseFrictionMu: 1.45,
    });

    const heavyRes = calculateKammFrictionCircle({
      normalLoadFzN: 7500,
      slipAngleDeg: 4.0,
      slipRatioPct: 0.0,
      baseFrictionMu: 1.45,
    });

    // Heavier load generates higher absolute force...
    assert.ok(heavyRes.actualFyLateralN > lightRes.actualFyLateralN, 'Absolute force must be higher with heavier load');
    // ...but lower effective friction coefficient mu due to tire carcass load sensitivity
    assert.ok(
      heavyRes.effectiveFrictionMu < lightRes.effectiveFrictionMu,
      `Effective mu under 7500N (${heavyRes.effectiveFrictionMu}) must be lower than under 2500N (${lightRes.effectiveFrictionMu})`
    );
  });

  it('should model tire thermal adhesion window with peak grip at 75-105°C', () => {
    const coldRes = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 5.0,
      slipRatioPct: 0.0,
      tireTemperatureC: 30.0, // Cold rubber glaze
    });

    const optRes = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 5.0,
      slipRatioPct: 0.0,
      tireTemperatureC: 90.0, // Optimal track temp
    });

    const hotRes = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 5.0,
      slipRatioPct: 0.0,
      tireTemperatureC: 130.0, // Overheated blister
    });

    assert.ok(optRes.thermalFrictionFactor > coldRes.thermalFrictionFactor, 'Optimal temp must yield higher mu than cold');
    assert.ok(optRes.thermalFrictionFactor > hotRes.thermalFrictionFactor, 'Optimal temp must yield higher mu than overheated');
    assert.ok(optRes.actualFyLateralN > coldRes.actualFyLateralN, 'Cornering grip must be higher at 90°C than 30°C');
  });

  it('should model pneumatic trail collapse as slip angle exceeds peak grip', () => {
    const linearRes = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 2.0,
      slipRatioPct: 0.0,
    });

    const peakRes = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 6.5,
      slipRatioPct: 0.0,
    });

    const slideRes = calculateKammFrictionCircle({
      normalLoadFzN: 4500,
      slipAngleDeg: 12.0,
      slipRatioPct: 0.0,
    });

    // Pneumatic trail must decrease as slip angle increases towards and past peak
    assert.ok(linearRes.pneumaticTrailMm > peakRes.pneumaticTrailMm, 'Trail must be higher in linear regime than at peak');
    assert.ok(peakRes.pneumaticTrailMm > slideRes.pneumaticTrailMm, 'Trail must collapse in macro-slide regime');
  });

  it('should generate valid 360-degree friction ellipse boundary points', () => {
    const pts = generateKammEllipsePoints(6500, 6000, 15);
    assert.ok(pts.length >= 24, 'Must generate full circle points');
    // At 0 deg (cos=1, sin=0) -> fx = 6500, fy = 0
    assert.strictEqual(pts[0].fxBoundaryN, 6500);
    assert.strictEqual(pts[0].fyBoundaryN, 0);
  });

  it('should execute all curated motorsport cornering presets without error', () => {
    for (const preset of KAMM_MOTORSPORT_PRESETS) {
      const res = calculateKammFrictionCircle({
        normalLoadFzN: preset.normalLoadFzN,
        slipAngleDeg: preset.slipAngleDeg,
        slipRatioPct: preset.slipRatioPct,
        tireTemperatureC: preset.tireTemperatureC,
      });

      assert.ok(res.resultantForceN > 0, `Preset ${preset.id} resultant force must be > 0`);
      assert.ok(res.contactPatchAreaCm2 > 50, `Preset ${preset.id} contact area must be > 50 cm²`);
      assert.ok(res.effectiveFrictionMu > 0.8, `Preset ${preset.id} mu must be realistic`);
    }
  });
});
