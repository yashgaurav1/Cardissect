import { describe, it } from 'node:test';
import assert from 'node:assert';
import { chooseTier } from '../scene/chooseTier';

describe('starting quality', () => {
  it('gives a GPU newer than the benchmark list the full model, not the phone one', () => {
    // What detect-gpu reports in Chrome on an M5 Mac: its list stops at the M4
    assert.strictEqual(chooseTier({ tier: 1, type: 'FALLBACK', isMobile: false, gpu: 'apple m5' }, 1440), 'high');
  });

  it('keeps known GPUs, phones and software renderers where they were', () => {
    assert.strictEqual(chooseTier({ tier: 3, type: 'BENCHMARK', gpu: 'nvidia geforce rtx 3080' }, 1440), 'ultra');
    assert.strictEqual(chooseTier({ tier: 3, type: 'BENCHMARK', gpu: 'apple m2' }, 1440), 'high');
    assert.strictEqual(chooseTier({ tier: 2, type: 'BENCHMARK', gpu: 'intel iris' }, 1440), 'high');
    assert.strictEqual(chooseTier({ tier: 1, type: 'BENCHMARK', gpu: 'intel hd 4000' }, 1440), 'performance');
    assert.strictEqual(chooseTier({ tier: 1, type: 'FALLBACK', isMobile: true }, 900), 'performance');
    assert.strictEqual(chooseTier({ tier: 3, type: 'BENCHMARK', gpu: 'apple m2' }, 390), 'performance');
    assert.strictEqual(chooseTier({ tier: 1, type: 'FALLBACK', gpu: 'Google SwiftShader' }, 1440), 'performance');
  });
});
