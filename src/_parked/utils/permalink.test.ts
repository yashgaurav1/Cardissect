import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateMetrologyURL, parseMetrologyURL, MetrologyURLState } from './permalink';

describe('Metrology Permalink & URL State Synchronization Engine', () => {
  const BASE_ORIGIN = 'http://localhost:3000';

  it('should encode complete multi-parameter workbench configuration into canonical URL', () => {
    const inputState: MetrologyURLState = {
      vehicle: 'porsche-911-gt3-rs-992',
      tab: 'model',
      level: 2,
      explode: 0.65,
      view: 'iso',
      compare: 'bugatti-chiron-super-sport',
      compareMode: 'split_view',
      part: '10-composite-tub',
      overlays: ['airflow', 'thermal'],
      theme: 'direction_b',
      units: 'metric',
    };

    const url = generateMetrologyURL(BASE_ORIGIN, inputState);
    assert(url.includes('vehicle=porsche-911-gt3-rs-992'));
    assert(url.includes('tab=model'));
    assert(url.includes('level=2'));
    assert(url.includes('explode=0.65'));
    assert(url.includes('compare=bugatti-chiron-super-sport'));
    assert(url.includes('mode=split_view'));
    assert(url.includes('overlays=airflow%2Cthermal') || url.includes('overlays=airflow,thermal'));
  });

  it('should parse URL search parameters into valid verified MetrologyURLState', () => {
    const searchString = '?vehicle=ferrari-f80&tab=model&level=1&view=top&compare=mclaren-w1&mode=ghost_overlay&overlays=torque,coolant&units=us';
    const parsed = parseMetrologyURL(searchString);

    assert.strictEqual(parsed.vehicle, 'ferrari-f80');
    assert.strictEqual(parsed.tab, 'model');
    assert.strictEqual(parsed.level, 1);
    assert.strictEqual(parsed.view, 'top');
    assert.strictEqual(parsed.compare, 'mclaren-w1');
    assert.strictEqual(parsed.compareMode, 'ghost_overlay');
    assert.deepStrictEqual(parsed.overlays, ['torque', 'coolant']);
    assert.strictEqual(parsed.units, 'us');
  });

  it('should cleanly perform round-trip encoding and decoding without loss', () => {
    const original: MetrologyURLState = {
      vehicle: 'rimac-nevera',
      tab: 'cockpit',
      level: 3,
      explode: 0.8,
      view: 'three_quarter',
      part: '25-traction-motor-fl',
      theme: 'direction_a',
      units: 'uk',
    };

    const encoded = generateMetrologyURL(BASE_ORIGIN, original);
    const parsed = parseMetrologyURL(new URL(encoded).search);

    assert.strictEqual(parsed.vehicle, original.vehicle);
    assert.strictEqual(parsed.tab, original.tab);
    assert.strictEqual(parsed.level, original.level);
    assert.strictEqual(parsed.explode, original.explode);
    assert.strictEqual(parsed.view, original.view);
    assert.strictEqual(parsed.part, original.part);
    assert.strictEqual(parsed.theme, original.theme);
    assert.strictEqual(parsed.units, original.units);
  });
});
