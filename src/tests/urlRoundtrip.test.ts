import { describe, it } from 'node:test';
import assert from 'node:assert';

interface UrlState {
  level: number | null;
  part: string | null;
  view: string | null;
  section: string | null;
  explode: number | null;
}

function parseUrlParams(search: string): UrlState {
  const params = new URLSearchParams(search);
  const levelRaw = params.get('level');
  const level = levelRaw !== null ? Math.min(3, Math.max(0, parseInt(levelRaw, 10))) : null;

  const explodeRaw = params.get('explode');
  const explode = explodeRaw !== null ? Math.min(1.0, Math.max(0.0, parseFloat(explodeRaw))) : null;

  return {
    level: Number.isNaN(level) ? null : level,
    part: params.get('part'),
    view: params.get('view'),
    section: params.get('section'),
    explode: Number.isNaN(explode) ? null : explode,
  };
}

function serializeUrlParams(state: Partial<UrlState>): string {
  const params = new URLSearchParams();
  if (state.level !== null && state.level !== undefined && state.level > 0) {
    params.set('level', String(state.level));
  }
  if (state.part) {
    params.set('part', state.part);
  }
  if (state.view && state.view !== 'three_quarter') {
    params.set('view', state.view);
  }
  if (state.section === '1') {
    params.set('section', '1');
  }
  if (state.explode !== null && state.explode !== undefined && state.explode > 0) {
    params.set('explode', String(Math.round(state.explode * 10) / 10));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

describe('URL Parameter Parsing & Roundtrip State (T1)', () => {
  it('correctly parses all query state parameters', () => {
    const query = '?level=2&part=60-10-C-central-racing-radiator&view=top&section=1&explode=0.6';
    const parsed = parseUrlParams(query);

    assert.strictEqual(parsed.level, 2);
    assert.strictEqual(parsed.part, '60-10-C-central-racing-radiator');
    assert.strictEqual(parsed.view, 'top');
    assert.strictEqual(parsed.section, '1');
    assert.strictEqual(parsed.explode, 0.6);
  });

  it('clamps out-of-range parameters within safe bounds', () => {
    const invalidQuery = '?level=99&explode=5.5';
    const parsed = parseUrlParams(invalidQuery);

    assert.strictEqual(parsed.level, 3, 'Level must be clamped to max 3');
    assert.strictEqual(parsed.explode, 1.0, 'Explode must be clamped to max 1.0');
  });

  it('executes loss-free roundtrip serialization', () => {
    const original: UrlState = {
      level: 1,
      part: '20-10-C-boxer6-crankcase',
      view: 'side',
      section: '1',
      explode: 0.5,
    };

    const serialized = serializeUrlParams(original);
    const roundtripped = parseUrlParams(serialized);

    assert.deepStrictEqual(roundtripped, original);
  });

  it('omits default state values from the query string to keep URLs clean', () => {
    const defaultState: UrlState = {
      level: 0,
      part: null,
      view: 'three_quarter',
      section: null,
      explode: 0,
    };

    const serialized = serializeUrlParams(defaultState);
    assert.strictEqual(serialized, '', 'Default state produces empty query string');
  });
});
