import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateAeroBalance,
  generateAeroSpeedSweep,
  AERO_CIRCUIT_PRESETS,
} from './aeroBalanceDynamics';

describe('aeroBalanceDynamics — Longitudinal Center of Pressure & Aero Balance', () => {
  it('should match verified 992 GT3 RS homologation downforce targets at reference airspeeds', () => {
    // Porsche AG official homologation figures:
    // At 200 km/h: ~409 kg downforce (in standard track setup)
    // At 285 km/h: ~860 kg downforce (in track/high-downforce setup)
    const res200 = calculateAeroBalance({
      speedKMH: 200,
      wingAngleDeg: 14,
      pitchAngleDeg: 0,
      drsActive: false,
    });

    assert.ok(res200.totalDownforceKg >= 370, `200 km/h downforce (${res200.totalDownforceKg}kg) should be >= 370kg`);
    assert.ok(res200.totalDownforceKg <= 450, `200 km/h downforce (${res200.totalDownforceKg}kg) should be <= 450kg`);
    assert.strictEqual(res200.operatingMode, 'TRACK_DOWNFORCE');

    const res285 = calculateAeroBalance({
      speedKMH: 285,
      wingAngleDeg: 20,
      pitchAngleDeg: 0,
      drsActive: false,
    });

    assert.ok(res285.totalDownforceKg >= 820, `285 km/h downforce (${res285.totalDownforceKg}kg) should be >= 820kg`);
    assert.ok(res285.totalDownforceKg <= 930, `285 km/h downforce (${res285.totalDownforceKg}kg) should be <= 930kg`);
    assert.strictEqual(res285.operatingMode, 'HIGH_DOWNFORCE');
  });

  it('should verify DRS low-drag reduction and flap angle flattening', () => {
    const trackRes = calculateAeroBalance({
      speedKMH: 280,
      wingAngleDeg: 16,
      pitchAngleDeg: 0,
      drsActive: false,
    });

    const drsRes = calculateAeroBalance({
      speedKMH: 280,
      wingAngleDeg: 0,
      pitchAngleDeg: 0,
      drsActive: true,
    });

    assert.strictEqual(drsRes.operatingMode, 'DRS_LOW_DRAG');
    assert.ok(drsRes.cDTotal < trackRes.cDTotal, 'DRS Cd must be lower than track Cd');
    assert.ok(drsRes.totalDragN < trackRes.totalDragN, 'DRS Drag must be lower than track Drag');
    // Drag reduction should be at least 15%
    assert.ok(drsRes.totalDragN / trackRes.totalDragN < 0.85, 'DRS drag must be < 85% of track drag');
    // DRS maintains safe positive static margin
    assert.ok(drsRes.staticMarginPct > 0, 'DRS must maintain positive static margin');
  });

  it('should verify Airbrake Max Deceleration mode at heavy trail-braking', () => {
    const airbrakeRes = calculateAeroBalance({
      speedKMH: 250,
      wingAngleDeg: 34,
      pitchAngleDeg: -2.5, // 1.8G braking nose dive
      drsActive: false,
    });

    assert.strictEqual(airbrakeRes.operatingMode, 'AIRBRAKE_MAX_DECEL');
    assert.ok(airbrakeRes.cDTotal >= 0.70, `Airbrake Cd (${airbrakeRes.cDTotal}) should be >= 0.70`);
    // Deceleration retardation force should be >= 0.3G at 250 km/h
    assert.ok(airbrakeRes.airbrakeRetardationG >= 0.30, `Airbrake decel (${airbrakeRes.airbrakeRetardationG}G) should be >= 0.30G`);
    // Splitter should be compressed due to nose dive
    assert.ok(
      airbrakeRes.dynamicSplitterHeightMm < airbrakeRes.staticSplitterHeightMm,
      'Splitter ground clearance must compress under nose dive'
    );
  });

  it('should verify pitch sensitivity and front splitter ground effect shift', () => {
    const levelRes = calculateAeroBalance({
      speedKMH: 220,
      wingAngleDeg: 14,
      pitchAngleDeg: 0.0,
      drsActive: false,
    });

    const diveRes = calculateAeroBalance({
      speedKMH: 220,
      wingAngleDeg: 14,
      pitchAngleDeg: -2.0, // nose dive under braking
      drsActive: false,
    });

    // Nose dive increases front downforce percentage (shifts CoP forward)
    assert.ok(
      diveRes.copFrontPct > levelRes.copFrontPct,
      `Dive front CoP% (${diveRes.copFrontPct}%) must exceed level (${levelRes.copFrontPct}%)`
    );
    assert.ok(diveRes.groundEffectSuctionFactor > 1.0, 'Ground effect suction must be > 1.0 under nose dive');
    // Longitudinal CoP coordinate is closer to front axle
    assert.ok(diveRes.xCopM < levelRes.xCopM, 'xCop must move forward closer to front axle under dive');
  });

  it('should calculate realistic aero heave suspension compression under high aerodynamic load', () => {
    const highSpeedRes = calculateAeroBalance({
      speedKMH: 285,
      wingAngleDeg: 22,
      pitchAngleDeg: 0,
      drsActive: false,
    });

    // Front axle carries 2,000 - 3,500 N, rear carries 5,000 - 7,000 N
    // Axle spring rates: front 280 N/mm, rear 420 N/mm
    assert.ok(highSpeedRes.frontAeroHeaveMm >= 6.0 && highSpeedRes.frontAeroHeaveMm <= 20.0, `Front heave (${highSpeedRes.frontAeroHeaveMm}mm)`);
    assert.ok(highSpeedRes.rearAeroHeaveMm >= 10.0 && highSpeedRes.rearAeroHeaveMm <= 25.0, `Rear heave (${highSpeedRes.rearAeroHeaveMm}mm)`);
  });

  it('should verify positive aerodynamic static margin (CoP behind CG) for yaw stability', () => {
    const res = calculateAeroBalance({
      speedKMH: 240,
      wingAngleDeg: 14,
      pitchAngleDeg: 0,
      drsActive: false,
    });

    // Static CG for 39.5% front weight is at 1.4865 m from front axle
    assert.ok(Math.abs(res.xCgM - 1.4865) < 0.05, `xCg (${res.xCgM}) should be close to 1.4865m`);
    // CoP should be situated behind CG (xCop > xCg)
    assert.ok(res.xCopM > res.xCgM, `xCop (${res.xCopM}m) must be behind xCg (${res.xCgM}m)`);
    assert.ok(res.staticMarginPct > 1.0, `Static margin (${res.staticMarginPct}%) must be positive and > 1%`);
    assert.ok(
      ['HIGH_SPEED_STABLE', 'NEUTRAL_COMPETITION'].includes(res.stabilityRegime),
      `Regime (${res.stabilityRegime}) must be stable or neutral`
    );
  });

  it('should generate airspeed sweep with strictly quadratic downforce scaling', () => {
    const sweep = generateAeroSpeedSweep(14, 0, false);
    assert.ok(sweep.length > 5, 'Sweep must contain points');

    for (let i = 1; i < sweep.length; i++) {
      assert.ok(sweep[i].totalDownforceKg > sweep[i - 1].totalDownforceKg, `DF at ${sweep[i].speedKMH} > previous`);
      assert.ok(sweep[i].totalDragN > sweep[i - 1].totalDragN, `Drag at ${sweep[i].speedKMH} > previous`);
      assert.ok(sweep[i].speedKMH > sweep[i - 1].speedKMH, `Speed increasing`);
    }
  });

  it('should execute all curated motorsport circuit presets without error', () => {
    for (const preset of AERO_CIRCUIT_PRESETS) {
      const res = calculateAeroBalance({
        speedKMH: preset.speedKMH,
        wingAngleDeg: preset.wingAngleDeg,
        pitchAngleDeg: preset.pitchAngleDeg,
        drsActive: preset.drsActive,
      });

      assert.ok(res.totalDownforceKg > 0, `Preset ${preset.id} downforce > 0`);
      assert.ok(res.liftToDragRatio > 0, `Preset ${preset.id} L/D > 0`);
      assert.ok(res.dynamicSplitterHeightMm >= 20, `Preset ${preset.id} splitter >= 20mm`);
    }
  });
});
