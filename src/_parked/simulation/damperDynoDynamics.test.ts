import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateDamperDynoDynamics,
  calculateDampingForceAtVelocity,
  PASM_PRESET_SETTINGS,
  OEM_GT3RS_KNEE_VELOCITY_MPS,
  OEM_GT3RS_GAS_PRECHARGE_BAR,
} from './damperDynoDynamics';

describe('Dynamic Damper Force-Velocity (F vs v) Dyno Model (ADS-2026 Ch. 45)', () => {
  it('should calculate asymmetric damping with rebound forces higher than compression forces', () => {
    // At same absolute velocity: +0.05 m/s (low-speed bump) vs -0.05 m/s (low-speed droop)
    const bumpRes = calculateDamperDynoDynamics({
      selectedAxle: 'FRONT',
      calibrationMode: 'TRACK_NORDSCHLEIFE',
      shaftVelocityMPS: 0.05,
    });

    const droopRes = calculateDamperDynoDynamics({
      selectedAxle: 'FRONT',
      calibrationMode: 'TRACK_NORDSCHLEIFE',
      shaftVelocityMPS: -0.05,
    });

    assert.ok(bumpRes.dampingForceN > 0, 'Bump force must be positive');
    assert.ok(droopRes.dampingForceN < 0, 'Rebound force must be negative');
    assert.ok(
      Math.abs(droopRes.dampingForceN) > Math.abs(bumpRes.dampingForceN) * 1.5,
      `Rebound force (${Math.abs(droopRes.dampingForceN)}N) must be at least 1.5x bump force (${bumpRes.dampingForceN}N)`
    );
  });

  it('should display digressive blow-off knee attenuation above knee velocity (>0.055 m/s)', () => {
    const kneeV = OEM_GT3RS_KNEE_VELOCITY_MPS;
    const forceAtKnee = calculateDampingForceAtVelocity(kneeV, 4800, 1900, 8600, 3400, kneeV, 1.0);
    const forceAtDoubleKnee = calculateDampingForceAtVelocity(kneeV * 2, 4800, 1900, 8600, 3400, kneeV, 1.0);

    // If linear, force at 2x knee would be 2x forceAtKnee
    // With digressive blow-off, it must be significantly less than 2x
    const linearProjection = forceAtKnee * 2;
    assert.ok(
      forceAtDoubleKnee < linearProjection * 0.85,
      `High-speed force (${forceAtDoubleKnee}N) must show digressive attenuation vs linear (${linearProjection}N)`
    );
  });

  it('should modulate damping rates cleanly across 4-way rotary dial settings (-4 to +4)', () => {
    const softRes = calculateDamperDynoDynamics({
      selectedAxle: 'FRONT',
      calibrationMode: 'MANUAL_CUSTOM',
      compressionSetting: -4,
      reboundSetting: -4,
      shaftVelocityMPS: 0.05,
    });

    const stiffRes = calculateDamperDynoDynamics({
      selectedAxle: 'FRONT',
      calibrationMode: 'MANUAL_CUSTOM',
      compressionSetting: +4,
      reboundSetting: +4,
      shaftVelocityMPS: 0.05,
    });

    assert.ok(
      stiffRes.dampingForceN > softRes.dampingForceN * 1.4,
      `+4 dial setting force (${stiffRes.dampingForceN}N) must be > 1.4x -4 dial setting (${softRes.dampingForceN}N)`
    );
    assert.ok(
      stiffRes.zetaEffective > softRes.zetaEffective,
      `Damping ratio zeta must scale up with dial stiffness (${stiffRes.zetaEffective} vs ${softRes.zetaEffective})`
    );
  });

  it('should apply verified PASM preset profiles correctly', () => {
    const street = calculateDamperDynoDynamics({
      calibrationMode: 'STREET_COMFORT',
      selectedAxle: 'FRONT',
    });

    const silverstone = calculateDamperDynoDynamics({
      calibrationMode: 'SILVERSTONE_FLAT_CURB',
      selectedAxle: 'FRONT',
    });

    assert.strictEqual(street.compressionSetting, -4);
    assert.strictEqual(street.reboundSetting, -4);
    assert.strictEqual(silverstone.compressionSetting, +2);
    assert.strictEqual(silverstone.reboundSetting, +2);

    assert.ok(
      street.zetaEffective < silverstone.zetaEffective,
      `Street damping ratio (${street.zetaEffective}) must be softer than Silverstone aero platform (${silverstone.zetaEffective})`
    );
  });

  it('should calculate hydraulic pressure drop and power dissipation', () => {
    const res = calculateDamperDynoDynamics({
      selectedAxle: 'FRONT',
      shaftVelocityMPS: 0.20, // 200 mm/s curb strike
    });

    assert.ok(res.hydraulicPressureDropBar > 0, 'Pressure drop must be positive');
    assert.ok(res.powerDissipationWatts > 0, 'Mechanical dissipation power must be positive');
    assert.ok(res.powerDissipationWatts > 50, `Power dissipation during 200mm/s strike must exceed 50W`);
  });

  it('should account for fluid thermal viscosity fade at elevated track temperatures', () => {
    const coldRes = calculateDamperDynoDynamics({
      shaftVelocityMPS: 0.10,
      fluidTemperatureC: 25,
    });

    const hotRes = calculateDamperDynoDynamics({
      shaftVelocityMPS: 0.10,
      fluidTemperatureC: 110,
    });

    assert.ok(coldRes.fluidViscosityFactor === 1.0, 'Cold fluid viscosity factor must be 1.0');
    assert.ok(
      hotRes.fluidViscosityFactor < 0.90,
      `Hot fluid viscosity factor (${hotRes.fluidViscosityFactor}) must reflect thermal thinning`
    );
    assert.ok(
      hotRes.dampingForceN < coldRes.dampingForceN,
      `Hot damping force (${hotRes.dampingForceN}N) must be lower than cold (${coldRes.dampingForceN}N)`
    );
  });

  it('should verify cavitation threshold and positive gas precharge margin', () => {
    const res = calculateDamperDynoDynamics({
      selectedAxle: 'FRONT',
      shaftVelocityMPS: -0.80, // High-speed rebound droop
      gasPrechargeBar: OEM_GT3RS_GAS_PRECHARGE_BAR,
    });

    assert.ok(res.cavitationThresholdForceN > 3000, '46mm piston with 25 bar gas must provide > 3000N holding force');
    assert.ok(res.cavitationRiskMarginN > 0, 'Must maintain positive cavitation margin under nominal stroke');
  });
});
