/**
 * interiorErgonomicsDynamics.test.ts
 *
 * Unit test suite for Interior & Coachwork Ergonomics, H-Point Coordinates,
 * Pedal Box Kinematics & FIA 8862-2009 Deceleration Dissipation (ADS-2026 Chapter 80).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateInteriorDynamics,
  INTERIOR_CONSTANTS,
  INTERIOR_PRESETS,
} from './interiorErgonomicsDynamics';

describe('Interior & Coachwork Ergonomics (ADS-2026 Chapter 80)', () => {
  it('should verify SAE J1100 H-Point coordinates and helmet-to-roof clearance', () => {
    const res = calculateInteriorDynamics(INTERIOR_PRESETS[1].state);

    assert.ok(res.hPointCoordsMm.x > 1100 && res.hPointCoordsMm.x < 1250);
    assert.ok(res.hPointCoordsMm.z > 250 && res.hPointCoordsMm.z < 320);
    assert.ok(res.helmetRoofClearanceMm > 35.0, `Helmet clearance ${res.helmetRoofClearanceMm}mm expected > 35mm`);
    assert.ok(res.apexSightlineOverBonnetDeg > 10.0 && res.apexSightlineOverBonnetDeg < 18.0);
  });

  it('should calculate pedal box leverage and threshold hydraulic pressure up to 160 bar', () => {
    // Light braking
    const lightRes = calculateInteriorDynamics({
      driverHeightCm: 180,
      driverWeightKg: 75,
      brakePedalForceN: 150,
      decelerationG: 0.3,
    });
    assert.strictEqual(lightRes.pedalEffortRating, 'MODERATE');
    assert.ok(lightRes.masterCylinderPressureBar < 50);

    // Threshold racing braking (850 N)
    const thresholdRes = calculateInteriorDynamics(INTERIOR_PRESETS[1].state);
    assert.strictEqual(thresholdRes.pedalEffortRating, 'THRESHOLD_LOCKUP');
    assert.ok(
      thresholdRes.masterCylinderPressureBar >= 140.0 && thresholdRes.masterCylinderPressureBar <= 165.0,
      `Pressure ${thresholdRes.masterCylinderPressureBar} bar expected ~140-165 bar`
    );
    assert.strictEqual(thresholdRes.pedalLeverRatio, INTERIOR_CONSTANTS.brakePedalRatio);
  });

  it('should pass FIA 8862-2009 60G crash deceleration bounds with harness load limiting', () => {
    const crashRes = calculateInteriorDynamics(INTERIOR_PRESETS[0].state);

    assert.strictEqual(crashRes.crashDecelerationG, 60.0);
    assert.strictEqual(crashRes.fiaPassStatus, 'PASSED');
    assert.ok(crashRes.hansHeadExcursionMm <= INTERIOR_CONSTANTS.maxAllowedHeadExcursionMm, 'HANS head excursion violated FIA limit');
    assert.ok(crashRes.chestDecelerationG <= INTERIOR_CONSTANTS.maxAllowedChestDecelG, 'Chest deceleration violated FIA limit');
    assert.ok(crashRes.harnessShoulderTensionKN > 6.0 && crashRes.harnessShoulderTensionKN < 8.5);
  });

  it('should compute cockpit volume and HVAC pull-down cooling thermal balance', () => {
    const res = calculateInteriorDynamics(INTERIOR_PRESETS[2].state);

    assert.strictEqual(res.cockpitAirVolumeM3, INTERIOR_CONSTANTS.cabinVolumeM3);
    assert.ok(res.glazingSolarHeatLoadWatts > 400 && res.glazingSolarHeatLoadWatts < 900);
    assert.ok(res.cabinAirTempC >= 18.0 && res.cabinAirTempC <= 26.0);
  });

  it('should execute and validate all 5 curated interior presets without physical violations', () => {
    for (const preset of INTERIOR_PRESETS) {
      const res = calculateInteriorDynamics(preset.state);
      assert.ok(res.stations.length === 5);
      assert.ok(res.dynoSweep.length >= 10);
      assert.ok(typeof res.steeringWheelReachDistanceMm === 'number');
    }
  });
});
