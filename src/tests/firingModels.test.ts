import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getFiringConfiguration,
  getFundamentalFiringFrequency,
  computeEqualPowerGains,
  computePlaybackRate,
} from '../audio/firingModels';
import { engineCycles, LOOP_RPM } from '../audio/engineCycles';

describe('Engine Firing Interval & Kinematic Frequency Model', () => {
  it('correctly models Flat-6 even firing (Porsche 911 GT3 RS)', () => {
    const config = getFiringConfiguration('flat-6', 6, '1-6-2-4-3-5');
    assert.strictEqual(config.cylinders, 6);
    assert.strictEqual(config.isEvenFiring, true);
    assert.deepStrictEqual(config.firingIntervals, [120, 120, 120, 120, 120, 120]);
    assert.strictEqual(config.crankAngles.length, 6);
  });

  it('correctly models Inline-6 even firing (classic I6)', () => {
    const config = getFiringConfiguration('inline-6', 6, '1-5-3-6-2-4');
    assert.strictEqual(config.cylinders, 6);
    assert.strictEqual(config.isEvenFiring, true);
    assert.deepStrictEqual(config.firingIntervals, [120, 120, 120, 120, 120, 120]);
  });

  it('correctly models V6 60°, 90°, and 120° hot-V', () => {
    const v6_60 = getFiringConfiguration('v6', 6);
    assert.strictEqual(v6_60.architecture, 'v6-60');
    assert.strictEqual(v6_60.isEvenFiring, true);

    const v6_90 = getFiringConfiguration('v6-90', 6);
    assert.strictEqual(v6_90.isEvenFiring, false);
    assert.deepStrictEqual(v6_90.firingIntervals, [90, 150, 90, 150, 90, 150]);

    const v6_120 = getFiringConfiguration('v6-120', 6);
    assert.strictEqual(v6_120.architecture, 'v6-120');
    assert.strictEqual(v6_120.isEvenFiring, true);
  });

  it('correctly differentiates V8 flat-plane vs cross-plane', () => {
    const flatPlane = getFiringConfiguration('v8-flatplane', 8, '1-8-3-6-4-5-2-7');
    assert.strictEqual(flatPlane.architecture, 'v8-flatplane');
    assert.strictEqual(flatPlane.isEvenFiring, true);
    assert.deepStrictEqual(flatPlane.firingIntervals, [90, 90, 90, 90, 90, 90, 90, 90]);

    const crossPlane = getFiringConfiguration('v8-crossplane', 8);
    assert.strictEqual(crossPlane.architecture, 'v8-crossplane');
    assert.strictEqual(crossPlane.isEvenFiring, false);
    assert.strictEqual(crossPlane.firingIntervals.reduce((a, b) => a + b, 0), 720);

    // Real flat-plane firing orders used in the 60-car registry (SF90/750S/W1, 288 GTO, ZR1 C8)
    for (const order of ['1-8-2-7-4-5-3-6', '1-5-3-7-4-8-2-6', '1-4-3-7-8-6-5-2']) {
      const cfg = getFiringConfiguration('V8', 8, order);
      assert.strictEqual(cfg.architecture, 'v8-flatplane', `Expected flat-plane for ${order}`);
      assert.strictEqual(cfg.isEvenFiring, true, `Expected even firing for ${order}`);
    }
  });

  it('correctly models V10 72° firing', () => {
    const v10 = getFiringConfiguration('v10', 10);
    assert.strictEqual(v10.cylinders, 10);
    assert.deepStrictEqual(v10.firingIntervals, Array(10).fill(72));
  });

  it('correctly models V12 60° firing', () => {
    const v12 = getFiringConfiguration('v12', 12);
    assert.strictEqual(v12.cylinders, 12);
    assert.deepStrictEqual(v12.firingIntervals, Array(12).fill(60));
  });

  it('correctly models W16 and V16 45° firing', () => {
    const w16 = getFiringConfiguration('w16', 16);
    assert.strictEqual(w16.cylinders, 16);
    assert.deepStrictEqual(w16.firingIntervals, Array(16).fill(45));

    const v16 = getFiringConfiguration('v16', 16);
    assert.strictEqual(v16.cylinders, 16);
    assert.deepStrictEqual(v16.firingIntervals, Array(16).fill(45));
  });

  it('calculates fundamental firing frequency f = rpm * cylinders / 120', () => {
    // 9,000 RPM Flat-6: (9000 / 60) * (6 / 2) = 150 * 3 = 450 Hz
    const f911 = getFundamentalFiringFrequency(9000, 6);
    assert.strictEqual(f911, 450);

    // 8,000 RPM V8: (8000 / 60) * (8 / 2) = 133.33 * 4 = 533.33 Hz
    const fV8 = getFundamentalFiringFrequency(8000, 8);
    assert.strictEqual(Math.round(fV8), 533);
  });

  it('verifies equal-power crossfade gains sum to 1 in acoustic power (gain1^2 + gain2^2 = 1.0)', () => {
    const testAlphas = [0.0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0];
    for (const alpha of testAlphas) {
      const { gain1, gain2 } = computeEqualPowerGains(alpha);
      const power = gain1 * gain1 + gain2 * gain2;
      assert.ok(
        Math.abs(power - 1.0) < 1e-6,
        `Power ${power} deviated from 1.0 for alpha ${alpha}`
      );
    }
  });

  it('clamps playback rate within bounds (0.7 to 1.4)', () => {
    const targetRpm = 3000;
    // Current RPM matches target
    assert.strictEqual(computePlaybackRate(3000, targetRpm), 1.0);
    // Low RPM clamped to 0.7
    assert.strictEqual(computePlaybackRate(1000, targetRpm), 0.7);
    // High RPM clamped to 1.4
    assert.strictEqual(computePlaybackRate(6000, targetRpm), 1.4);
    // Normal in-between rate
    assert.strictEqual(computePlaybackRate(3600, targetRpm), 1.2);
  });
});

describe('Exhaust pulse loop', () => {
  const RATE = 24000;
  /** Strength of one frequency in the loop. */
  const tone = (data: Float32Array, hz: number) => {
    let [re, im] = [0, 0];
    data.forEach((v, i) => { re += v * Math.cos((2 * Math.PI * hz * i) / RATE); im += v * Math.sin((2 * Math.PI * hz * i) / RATE); });
    return (Math.hypot(re, im) * 2) / data.length;
  };

  it('is loudest at the firing frequency for a V12', () => {
    const loop = engineCycles(getFiringConfiguration('v12', 12), RATE, 11);
    const fire = getFundamentalFiringFrequency(LOOP_RPM, 12);
    assert.ok(tone(loop, fire) > tone(loop, fire / 2));
    assert.ok(tone(loop, fire) > tone(loop, fire * 1.31) * 10);
    assert.ok(loop.every((v) => Math.abs(v) < 2), 'no runaway peaks');
  });

  it('gives a cross-plane V8 more low rumble than a flat-plane one', () => {
    // The banks fire left, right, left, right, right, left, right, left: that repeats at 1, 3 and 5 times the cycle rate
    const cycle = LOOP_RPM / 120;
    const rumble = (arch: string, order: string) => {
      const loop = engineCycles(getFiringConfiguration(arch, 8, order), RATE, 11);
      return [1, 3, 5].reduce((sum, k) => sum + tone(loop, cycle * k), 0);
    };
    assert.ok(rumble('v8 cross-plane', '1-5-4-8-6-3-7-2') > rumble('v8 flat-plane', '1-5-3-7-4-8-2-6') * 2);
  });
});
