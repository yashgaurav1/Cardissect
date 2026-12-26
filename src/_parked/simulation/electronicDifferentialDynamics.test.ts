import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateELSDDynamics,
  MAX_ELSD_LOCKING_TORQUE_NM,
} from './electronicDifferentialDynamics';

describe('Electronic Limited-Slip Differential & Torque Vectoring (ADS-2026 Ch. 30/32/34)', () => {
  it('should deliver symmetric 50/50 torque split in Open Differential mode with zero lockup', () => {
    const result = calculateELSDDynamics({
      scenario: 'MANUAL',
      manualLockPct: 0.0,
      turnDirection: 'STRAIGHT',
      engineTorqueNm: 400,
      gearRatio: 1.58,
      finalDriveRatio: 4.19,
    });

    assert.strictEqual(result.lockupPct, 0.0);
    assert.strictEqual(result.lockingTorqueNm, 0.0);
    assert.strictEqual(result.clutchPressureBar, 0.0);
    assert.strictEqual(result.leftWheelTorqueNm, result.rightWheelTorqueNm);
    assert.strictEqual(result.torqueTransferDeltaNm, 0.0);
    assert.strictEqual(result.inducedYawMomentNm, 0.0);
    assert.strictEqual(result.torqueBiasRatio, '50% / 50%');
  });

  it('should apply deceleration pre-load locking during CORNER_ENTRY_BRAKING', () => {
    const result = calculateELSDDynamics({
      scenario: 'CORNER_ENTRY_BRAKING',
      turnDirection: 'RIGHT',
      engineTorqueNm: 300,
    });

    assert.strictEqual(result.scenario, 'CORNER_ENTRY_BRAKING');
    assert.strictEqual(result.lockupPct, 42.0);
    assert.ok(result.lockingTorqueNm > 800 && result.lockingTorqueNm < 900);
    assert.strictEqual(result.yawMomentDirection, 'STABILIZING_ANTI_SPIN');
    assert.ok(result.clutchPressureBar > 10.0);
  });

  it('should generate proactive yaw moment Mz into apex during APEX_TURN_IN', () => {
    const result = calculateELSDDynamics({
      scenario: 'APEX_TURN_IN',
      turnDirection: 'RIGHT',
      engineTorqueNm: 465,
      gearRatio: 1.58,
      finalDriveRatio: 4.19,
      steeringAngleDeg: 40,
    });

    assert.strictEqual(result.scenario, 'APEX_TURN_IN');
    assert.strictEqual(result.lockupPct, 24.0);
    assert.strictEqual(result.yawMomentDirection, 'PRO_STEER_INTO_APEX');
    // Outer wheel (Left in right turn) gets more torque than inside wheel
    assert.ok(result.leftWheelTorqueNm > result.rightWheelTorqueNm);
    // Active yaw moment Mz should be positive and substantial
    assert.ok(result.inducedYawMomentNm > 1000, 'Induced yaw moment should be > 1000 Nm');
    assert.ok(result.leftWheelTorqueNm + result.rightWheelTorqueNm === result.crownWheelTorqueNm);
  });

  it('should clamp high locking torque to channel traction through outside tire during POWER_EXIT', () => {
    const result = calculateELSDDynamics({
      scenario: 'POWER_EXIT',
      turnDirection: 'LEFT',
      engineTorqueNm: 465,
    });

    assert.strictEqual(result.scenario, 'POWER_EXIT');
    assert.strictEqual(result.lockupPct, 85.0);
    assert.strictEqual(result.lockingTorqueNm, MAX_ELSD_LOCKING_TORQUE_NM * 0.85);
    // In left turn, Right wheel is outer and gets more torque
    assert.ok(result.rightWheelTorqueNm > result.leftWheelTorqueNm);
    assert.ok(result.clutchPressureBar >= 25.0);
  });

  it('should lock differential completely at 100% in SPLIT_MU_LAUNCH', () => {
    const result = calculateELSDDynamics({
      scenario: 'SPLIT_MU_LAUNCH',
      turnDirection: 'STRAIGHT',
      engineTorqueNm: 465,
    });

    assert.strictEqual(result.scenario, 'SPLIT_MU_LAUNCH');
    assert.strictEqual(result.lockupPct, 100.0);
    assert.strictEqual(result.lockingTorqueNm, MAX_ELSD_LOCKING_TORQUE_NM);
    assert.strictEqual(result.clutchPressureBar, 30.0);
    assert.strictEqual(result.clutchClampingForceKN, 25.0);
    assert.strictEqual(result.wheelSpeedDeltaRPM, 0);
    assert.strictEqual(result.spiderPinionRPM, 0); // Pinions locked solid with carrier
  });

  it('should calculate relative spider bevel pinion rotation speed when wheels differ', () => {
    // Open diff turning right at 110 km/h with 40 deg steer
    const result = calculateELSDDynamics({
      scenario: 'MANUAL',
      manualLockPct: 0.0,
      turnDirection: 'RIGHT',
      vehicleSpeedKMH: 110,
      steeringAngleDeg: 40,
    });

    assert.ok(result.leftAxleRPM > result.rightAxleRPM, 'Left (outer) axle rotates faster in right turn');
    assert.ok(result.spiderPinionRPM > 0, 'Spider pinions rotate on cross pin');
    assert.strictEqual(result.spiderPinionRPM, Math.round(result.wheelSpeedDeltaRPM / 2));
  });

  it('should track clutch slip thermal dissipation and bulk temperature', () => {
    const result = calculateELSDDynamics({
      scenario: 'APEX_TURN_IN',
      turnDirection: 'RIGHT',
      vehicleSpeedKMH: 120,
    });

    assert.ok(result.thermalDissipationKW >= 0);
    assert.ok(result.clutchPackTempC >= 85.0);
    assert.ok(result.tractiveEfficiencyPct > 90.0);
  });
});
