import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateExhaustGasDynamics,
  EXHAUST_DYNAMICS_PRESETS,
  DEFAULT_992_GT3_RS_EXHAUST_SPEC,
} from './exhaustGasDynamics';

describe('Inconel Exhaust Gas Dynamics, Backpressure & Valved Acoustics (ADS-2026 Ch. 35)', () => {
  it('should calculate realistic exhaust mass flows and DI fuel injection pulse widths', () => {
    const res = calculateExhaustGasDynamics({
      engineRpm: 9000,
      throttlePct: 100,
      airFuelRatioLambda: 0.88,
    });

    assert.ok(res.exhaustMassFlowKgS > 0.25 && res.exhaustMassFlowKgS < 0.45, `Exhaust mass flow ${res.exhaustMassFlowKgS} out of expected bounds`);
    assert.ok(res.fuelMassFlowGPerS > 18.0 && res.fuelMassFlowGPerS < 35.0, `Fuel mass flow ${res.fuelMassFlowGPerS} out of bounds`);
    assert.ok(res.injectionPulseWidthMs > 1.0 && res.injectionPulseWidthMs < 6.0, `Injection pulse width ${res.injectionPulseWidthMs} ms out of bounds`);
    assert.strictEqual(res.airFuelRatioLambda, 0.88);
  });

  it('should establish strict monotonic EGT thermal degradation from exhaust port to tailpipe tips', () => {
    const res = calculateExhaustGasDynamics({
      engineRpm: 8500,
      throttlePct: 90,
      exhaustFlapState: 'OPEN',
    });

    const port = res.stations.find((s) => s.stationId === 'st_port')!;
    const collector = res.stations.find((s) => s.stationId === 'st_collector')!;
    const cat = res.stations.find((s) => s.stationId === 'st_cat')!;
    const muffler = res.stations.find((s) => s.stationId === 'st_muffler')!;
    const tips = res.stations.find((s) => s.stationId === 'st_tips')!;

    assert.ok(port && collector && cat && muffler && tips, 'Missing required thermal stations');
    assert.ok(port.gasTempC > collector.gasTempC, 'Port EGT must be higher than collector merge');
    assert.ok(collector.gasTempC > cat.gasTempC, 'Collector must be hotter than cat entry');
    assert.ok(cat.gasTempC > muffler.gasTempC, 'Cat exit must be hotter than muffler');
    assert.ok(muffler.gasTempC > tips.gasTempC, 'Muffler must be hotter than tailpipe tips');

    // Peak temperatures at 8500 RPM
    assert.ok(port.gasTempC >= 850 && port.gasTempC <= 960, `Port temp ${port.gasTempC}°C out of range`);
    assert.ok(tips.gasTempC >= 250 && tips.gasTempC <= 420, `Tip temp ${tips.gasTempC}°C out of range`);
  });

  it('should calculate thermodynamic sound speed and high gas velocity in equal-length runners', () => {
    const res = calculateExhaustGasDynamics({
      engineRpm: 9000,
      throttlePct: 100,
    });

    // Speed of sound at ~800°C should be ~640 - 700 m/s
    assert.ok(res.soundSpeedMS >= 620 && res.soundSpeedMS <= 720, `Speed of sound ${res.soundSpeedMS} m/s unexpected`);
    assert.ok(res.headerGasVelocityMS > 60 && res.headerGasVelocityMS < 220, `Header velocity ${res.headerGasVelocityMS} m/s unexpected`);
    assert.ok(res.peakMachNumber > 0.10 && res.peakMachNumber < 0.45, `Mach number ${res.peakMachNumber} unexpected`);
  });

  it('should modulate active exhaust flaps and reduce backpressure when bypass opens', () => {
    const closed = calculateExhaustGasDynamics({
      engineRpm: 7500,
      throttlePct: 80,
      exhaustFlapState: 'CLOSED',
    });

    const open = calculateExhaustGasDynamics({
      engineRpm: 7500,
      throttlePct: 80,
      exhaustFlapState: 'OPEN',
    });

    assert.strictEqual(closed.effectiveFlapPositionPct, 0);
    assert.strictEqual(closed.flapOperationalState, 'CLOSED');
    assert.strictEqual(open.effectiveFlapPositionPct, 100);
    assert.strictEqual(open.flapOperationalState, 'WIDE_OPEN');

    // Backpressure with open bypass must be significantly lower
    assert.ok(open.totalBackpressureMbar < closed.totalBackpressureMbar, 'Open valves must lower backpressure');
    assert.ok(closed.enginePumpingLossKW > open.enginePumpingLossKW, 'Closed valves must increase pumping loss');
    // Sound level with open bypass must be louder
    assert.ok(open.overallSoundLevelDbA > closed.overallSoundLevelDbA, 'Open valves must increase dBA');
  });

  it('should calculate acoustic scavenge wave resonance peak at 6500 RPM', () => {
    const peak = calculateExhaustGasDynamics({
      engineRpm: 6500,
      throttlePct: 85,
    });

    const offPeak = calculateExhaustGasDynamics({
      engineRpm: 3200,
      throttlePct: 85,
    });

    assert.ok(peak.scavengeTuningEfficiencyPct >= 95, `Peak scavenge efficiency ${peak.scavengeTuningEfficiencyPct}% should be >= 95%`);
    assert.ok(peak.scavengeTuningEfficiencyPct > offPeak.scavengeTuningEfficiencyPct, '6500 RPM should have higher scavenge efficiency than 3200 RPM');
    assert.ok(peak.optimalHeaderLengthMm > 400 && peak.optimalHeaderLengthMm < 950, `Header length ${peak.optimalHeaderLengthMm} mm unexpected`);
  });

  it('should accurately calculate cylinder firing harmonics and Helmholtz resonance', () => {
    const res = calculateExhaustGasDynamics({
      engineRpm: 9000,
      throttlePct: 100,
      cylinderCount: 6,
    });

    // For a 6-cylinder at 9000 RPM: f = 6 * 9000 / 120 = 450 Hz
    assert.strictEqual(res.primaryFiringFrequencyHz, 450);

    const firstOrder = res.harmonics.find((h) => h.order === 1)!;
    const secondOrder = res.harmonics.find((h) => h.order === 2)!;
    assert.strictEqual(firstOrder.frequencyHz, 450);
    assert.strictEqual(secondOrder.frequencyHz, 900);
    assert.ok(firstOrder.soundPressureDb > secondOrder.soundPressureDb, '1st order pulse should carry higher amplitude than 2nd order');
  });

  it('should evaluate catalytic converter CPSI matrix impact on exhaust backpressure', () => {
    const motorsport200 = calculateExhaustGasDynamics({
      engineRpm: 8500,
      throttlePct: 100,
      exhaustFlapState: 'OPEN',
      systemSpec: {
        ...DEFAULT_992_GT3_RS_EXHAUST_SPEC,
        catalystType: 'MOTORSPORT_200_CPSI',
      },
    });

    const restrictive600 = calculateExhaustGasDynamics({
      engineRpm: 8500,
      throttlePct: 100,
      exhaustFlapState: 'OPEN',
      systemSpec: {
        ...DEFAULT_992_GT3_RS_EXHAUST_SPEC,
        catalystType: 'RESTRICTIVE_600_CPSI',
      },
    });

    assert.ok(
      restrictive600.catalyticBackpressureMbar > motorsport200.catalyticBackpressureMbar * 2.0,
      '600 CPSI matrix must impose more than double the backpressure of 200 CPSI motorsport matrix'
    );
  });

  it('should successfully execute all 5 curated motorsport presets without error', () => {
    for (const preset of EXHAUST_DYNAMICS_PRESETS) {
      const res = calculateExhaustGasDynamics({
        engineRpm: preset.engineRpm,
        throttlePct: preset.throttlePct,
        airFuelRatioLambda: preset.airFuelRatioLambda,
        exhaustFlapState: preset.exhaustFlapState,
      });

      assert.ok(res.totalBackpressureMbar > 0, `Preset ${preset.id} failed backpressure check`);
      assert.ok(res.overallSoundLevelDbA >= 70, `Preset ${preset.id} failed sound level check`);
      assert.strictEqual(res.stations.length, 5, `Preset ${preset.id} must have 5 thermal stations`);
      assert.strictEqual(res.dynoCurve.length, 7, `Preset ${preset.id} must have 7 dyno sweep points`);
    }
  });
});
