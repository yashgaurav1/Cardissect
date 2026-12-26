import { describe, it } from 'node:test';
import assert from 'node:assert';
import { safeHostname, isValidUrl } from './url';

describe('Safe URL utilities (X5)', () => {
  it('extracts clean hostname from valid https URL without www', () => {
    assert.strictEqual(safeHostname('https://newsroom.porsche.com/en/article'), 'newsroom.porsche.com');
    assert.strictEqual(safeHostname('https://www.caranddriver.com/reviews/test'), 'caranddriver.com');
  });

  it('handles invalid or malformed URL strings without throwing', () => {
    assert.strictEqual(safeHostname('not-a-url'), 'source');
    assert.strictEqual(safeHostname(''), 'source');
    assert.strictEqual(safeHostname(null), 'source');
    assert.strictEqual(safeHostname(undefined), 'source');
  });

  it('validates URLs correctly', () => {
    assert.strictEqual(isValidUrl('https://porsche.com'), true);
    assert.strictEqual(isValidUrl('http://porsche.com'), true);
    assert.strictEqual(isValidUrl('javascript:alert(1)'), false);
    assert.strictEqual(isValidUrl('invalid-url'), false);
    assert.strictEqual(isValidUrl(''), false);
    assert.strictEqual(isValidUrl(null), false);
  });
});
