/**
 * epasSteeringDynamics.test.ts
 *
 * Unit test suite for EPAS Steering Dynamics, Variable Ratio Kinematics,
 * Torsion Bar Deflection & Aligning Feedback (ADS-2026 Chapter 45 - Steering System).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateVariableSteeringRatio,
  calculateEPASSteeringDynamics,
  EPAS_CONSTANTS,
  EPAS_PRESETS,
} from './epasSteeringDynamics';

describe('EPAS Steering Dynamics (ADS-2026 Chapter 45)', () => {
  it('should calculate variable steering ratio quickening correctly', () => {
    const onCenterRatio = calculateVariableSteeringRatio(0);
    const midLockRatio = calculateVariableSteeringRatio(180);
    const fullLockRatio = calculateVariableSteeringRatio(EPAS_CONSTANTS.maxHandwheelLockDeg);

    assert.ok(Math.abs(onCenterRatio - 14.2) < 0.2, `On-center ratio ${onCenterRatio} expected ~14.2`);
    assert.ok(Math.abs(fullLockRatio - 11.8) < 0.2, `Full-lock ratio ${fullLockRatio} expected ~11.8`);
    assert.ok(midLockRatio < onCenterRatio, 'Mid-lock ratio should be faster than on-center');
    assert.ok(midLockRatio > fullLockRatio, 'Mid-lock ratio should be slower than full-lock');
  });

  it('should bound torsion bar deflection to fail-safe mechanical limits', () => {
    // Light torque
    const lightRes = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 45,
      handwheelTorqueNm: 2.45,
      vehicleSpeedKmh: 100,
      lateralG: 0.5,
      frontAxleSlipAngleDeg: 2.0,
    });
    assert.ok(Math.abs(lightRes.torsionBarDeflectionDeg - 1.0) < 0.1, `Expected ~1.0 deg deflection, got ${lightRes.torsionBarDeflectionDeg}`);

    // Extreme torque exceeding mechanical dog stop
    const extremeRes = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 120,
      handwheelTorqueNm: 25.0,
      vehicleSpeedKmh: 50,
      lateralG: 1.0,
      frontAxleSlipAngleDeg: 3.5,
    });
    assert.ok(
      Math.abs(extremeRes.torsionBarDeflectionDeg) <= EPAS_CONSTANTS.maxTorsionDeflectionDeg,
      `Torsion bar deflection ${extremeRes.torsionBarDeflectionDeg} exceeded dog-tooth limit`
    );
  });

  it('should provide complementary dual-channel Hall effect sensor voltages', () => {
    const res = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 60,
      handwheelTorqueNm: 3.5,
      vehicleSpeedKmh: 120,
      lateralG: 1.1,
      frontAxleSlipAngleDeg: 3.8,
    });

    const [v1, v2] = res.dualHallSensorVoltageV;
    assert.ok(v1 > 0.5 && v1 < 4.5, `V1 voltage ${v1} out of bounds`);
    assert.ok(v2 > 0.5 && v2 < 4.5, `V2 voltage ${v2} out of bounds`);
    // Complementary sum should equal ~5.0V centered
    assert.ok(Math.abs((v1 + v2) - 5.0) < 0.15, `Voltage sum ${v1 + v2} deviated from 5.0V rail`);
  });

  it('should compute mechanical caster trail based on 8.5° caster angle', () => {
    const res = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 30,
      handwheelTorqueNm: 2.0,
      vehicleSpeedKmh: 100,
      lateralG: 0.8,
      frontAxleSlipAngleDeg: 2.5,
    });

    // 335mm * tan(8.5 deg) ~ 50.1mm
    assert.ok(res.mechanicalTrailMm > 45.0 && res.mechanicalTrailMm < 55.0, `Mechanical trail ${res.mechanicalTrailMm} mm out of range`);
  });

  it('should demonstrate pneumatic trail collapse and tactile understeer feedback drop', () => {
    // Linear grip range (slip 3.0 deg <= peak 6.2 deg)
    const linearRes = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 75,
      handwheelTorqueNm: 4.5,
      vehicleSpeedKmh: 130,
      lateralG: 1.3,
      frontAxleSlipAngleDeg: 3.0,
    });
    assert.ok(linearRes.pneumaticTrailMm > 15.0, `Linear pneumatic trail ${linearRes.pneumaticTrailMm} expected > 15mm`);
    assert.strictEqual(linearRes.understeerFeedbackDropPct, 0);

    // Over-the-limit understeer slide (slip 9.0 deg > peak 6.2 deg)
    const slidingRes = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 130,
      handwheelTorqueNm: 3.0,
      vehicleSpeedKmh: 120,
      lateralG: 1.2,
      frontAxleSlipAngleDeg: 9.0,
    });
    assert.ok(slidingRes.pneumaticTrailMm < 5.0, `Sliding pneumatic trail ${slidingRes.pneumaticTrailMm} expected collapsed < 5mm`);
    assert.ok(slidingRes.understeerFeedbackDropPct > 30, `Expected understeer drop > 30%, got ${slidingRes.understeerFeedbackDropPct}%`);
  });

  it('should roll off EPAS motor assist boost with vehicle speed', () => {
    // Low parking speed (10 km/h)
    const parkRes = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 180,
      handwheelTorqueNm: 2.0,
      vehicleSpeedKmh: 10,
      lateralG: 0.1,
      frontAxleSlipAngleDeg: 1.0,
    });

    // High track speed (220 km/h)
    const trackRes = calculateEPASSteeringDynamics({
      handwheelAngleDeg: 45,
      handwheelTorqueNm: 2.0,
      vehicleSpeedKmh: 220,
      lateralG: 1.2,
      frontAxleSlipAngleDeg: 3.5,
    });

    assert.ok(
      parkRes.ballScrewAssistForceN > trackRes.ballScrewAssistForceN,
      `Parking assist force (${parkRes.ballScrewAssistForceN} N) should exceed track assist (${trackRes.ballScrewAssistForceN} N)`
    );
    assert.ok(
      trackRes.roadFeelTransparencyPct > parkRes.roadFeelTransparencyPct,
      `Track road-feel (${trackRes.roadFeelTransparencyPct}%) should exceed parking mode (${parkRes.roadFeelTransparencyPct}%)`
    );
  });

  it('should produce 5 valid telemetry stations with realistic temperatures and loads', () => {
    const res = calculateEPASSteeringDynamics(EPAS_PRESETS[0].state);
    assert.strictEqual(res.stations.length, 5);
    assert.strictEqual(res.stations[0].stationId, 'ST.1');
    assert.strictEqual(res.stations[4].stationId, 'ST.5');

    res.stations.forEach((st) => {
      assert.ok(st.temperatureC >= 20 && st.temperatureC <= 120, `Station ${st.stationId} temp ${st.temperatureC}°C out of bounds`);
      assert.ok(typeof st.forceN === 'number');
    });
  });

  it('should execute and validate all 5 curated motorsport presets without physical violations', () => {
    for (const preset of EPAS_PRESETS) {
      const res = calculateEPASSteeringDynamics(preset.state);
      assert.ok(res.variableSteeringRatio >= 11.5 && res.variableSteeringRatio <= 14.5);
      assert.ok(typeof res.rackLinearDisplacementMm === 'number');
      assert.ok(res.totalRackForceN >= 0);
      assert.ok(res.dynoSweep.length > 20);
    }
  });
});
