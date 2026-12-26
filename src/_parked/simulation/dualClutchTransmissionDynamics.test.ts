import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateDualClutchDynamics,
  DEFAULT_PDK_RATIOS,
  MAX_CLUTCH_PRESSURE_BAR,
} from './dualClutchTransmissionDynamics';

describe('PDK Dual-Clutch Pre-Selection & Gearshift Kinematics (ADS-2026 Ch. 25/30)', () => {
  it('should maintain steady in-gear state with full hydraulic clamping pressure', () => {
    // Gear 3 (Odd gear -> Shaft 1 / K1 clamped)
    const result = calculateDualClutchDynamics({
      currentGear: 3,
      shiftProgress: null,
      engineRPM: 6000,
      engineTorqueNm: 465,
    });

    assert.strictEqual(result.shiftPhase, 'STEADY_IN_GEAR');
    assert.strictEqual(result.currentGear, 3);
    assert.strictEqual(result.k1PressureBar, MAX_CLUTCH_PRESSURE_BAR);
    assert.strictEqual(result.k2PressureBar, 0.0);
    assert.strictEqual(result.shaft1Active, true);
    assert.strictEqual(result.shaft1TorqueNm, 465);
    assert.strictEqual(result.shaft2TorqueNm, 0);
    assert.strictEqual(result.totalTransmittedTorqueNm, 465);
    assert.strictEqual(result.preselectedGear, 4); // Next gear preselected on Shaft 2
    assert.strictEqual(result.isShiftActive, false);
    assert.strictEqual(result.isIgnitionCutActive, false);
    assert.strictEqual(result.ignitionRetardDeg, 0);
  });

  it('should pre-charge oncoming clutch to touch point during TORQUE_RAMP phase', () => {
    // Upshift from Gear 3 to 4, progress = 0.10 (within 0.0 - 0.20 range)
    const result = calculateDualClutchDynamics({
      currentGear: 3,
      targetGear: 4,
      shiftProgress: 0.10,
      engineRPM: 7000,
      engineTorqueNm: 450,
    });

    assert.strictEqual(result.shiftPhase, 'TORQUE_RAMP');
    assert.strictEqual(result.shiftType, 'UPSHIFT');
    assert.ok(result.k1PressureBar < MAX_CLUTCH_PRESSURE_BAR && result.k1PressureBar > 10.0);
    assert.ok(result.k2PressureBar > 0.0 && result.k2PressureBar <= 3.5); // Near kiss point
    assert.strictEqual(result.totalTransmittedTorqueNm, 450);
    assert.strictEqual(result.torqueContinuityPct, 100);
  });

  it('should execute seamless torque handover without tractive drop during CLUTCH_CROSSOVER', () => {
    // Upshift Gear 3 -> 4, progress = 0.375 (midway in crossover 0.20 - 0.55)
    const result = calculateDualClutchDynamics({
      currentGear: 3,
      targetGear: 4,
      shiftProgress: 0.375,
      engineRPM: 8000,
      engineTorqueNm: 465,
    });

    assert.strictEqual(result.shiftPhase, 'CLUTCH_CROSSOVER');
    // Both clutches should have non-zero pressure
    assert.ok(result.k1PressureBar > 0.0, 'K1 should be venting');
    assert.ok(result.k2PressureBar > 3.5, 'K2 should be clamping');
    // Both shafts share the engine torque
    assert.ok(result.shaft1TorqueNm > 0 && result.shaft1TorqueNm < 465);
    assert.ok(result.shaft2TorqueNm > 0 && result.shaft2TorqueNm < 465);
    // Total torque is 100% continuous (zero tractive torque hole)
    assert.strictEqual(result.totalTransmittedTorqueNm, 465);
    assert.strictEqual(result.torqueContinuityPct, 100);
  });

  it('should trigger ECU ignition cut and -25 deg spark retard during upshift INERTIA_PHASE', () => {
    // Upshift Gear 2 -> 3, progress = 0.70 (within 0.55 - 0.90)
    const result = calculateDualClutchDynamics({
      currentGear: 2,
      targetGear: 3,
      shiftProgress: 0.70,
      engineRPM: 8500,
      engineTorqueNm: 465,
    });

    assert.strictEqual(result.shiftPhase, 'INERTIA_PHASE');
    assert.strictEqual(result.shiftType, 'UPSHIFT');
    assert.strictEqual(result.isIgnitionCutActive, true);
    assert.strictEqual(result.ignitionRetardDeg, -25.0);
    assert.strictEqual(result.acousticEvent, 'UPSHIFT_CRACKLE');
    // Engine RPM is pulled down towards the new gear synchronous speed
    assert.ok(result.instantaneousEngineRPM < 8500);
  });

  it('should trigger electronic throttle blip rev-matching during downshift INERTIA_PHASE', () => {
    // Downshift Gear 4 -> 3, progress = 0.75
    const result = calculateDualClutchDynamics({
      currentGear: 4,
      targetGear: 3,
      shiftProgress: 0.75,
      engineRPM: 5000,
      engineTorqueNm: 400,
    });

    assert.strictEqual(result.shiftPhase, 'INERTIA_PHASE');
    assert.strictEqual(result.shiftType, 'DOWNSHIFT');
    assert.strictEqual(result.isRevMatching, true);
    assert.strictEqual(result.throttleBlipPct, 35.0);
    assert.strictEqual(result.acousticEvent, 'THROTTLE_BLIP');
    // Engine RPM increases to rev-match
    assert.ok(result.instantaneousEngineRPM > 5000);
  });

  it('should track electro-hydraulic shift fork engagement and pre-selection', () => {
    // In Gear 3 (Shaft 1), Fork 1 (1st/3rd) is ENGAGED, Fork 3 (2nd/4th) is PRESELECTING Gear 4
    const result = calculateDualClutchDynamics({
      currentGear: 3,
      shiftProgress: null,
    });

    const fork13 = result.shiftForks.find((f) => f.forkId === 'Fork_1_3');
    const fork24 = result.shiftForks.find((f) => f.forkId === 'Fork_2_4');

    assert.ok(fork13);
    assert.ok(fork24);
    assert.strictEqual(fork13.status, 'ENGAGED');
    assert.strictEqual(fork13.activeGear, 3);
    assert.strictEqual(fork24.status, 'PRESELECTING');
    assert.strictEqual(fork24.activeGear, 4);
  });

  it('should reach LOCKED phase with full target clutch pressure and zero slip', () => {
    const result = calculateDualClutchDynamics({
      currentGear: 3,
      targetGear: 4,
      shiftProgress: 0.98,
      engineRPM: 7000,
    });

    assert.strictEqual(result.shiftPhase, 'LOCKED');
    assert.strictEqual(result.k2PressureBar, MAX_CLUTCH_PRESSURE_BAR);
    assert.strictEqual(result.k1PressureBar, 0.0);
    assert.strictEqual(result.isIgnitionCutActive, false);
    assert.strictEqual(result.ignitionRetardDeg, 0);
  });
});
