import { describe, it } from 'node:test';
import assert from 'node:assert';
import { storyFor, geometryKindFor, levelFor, GEOMETRY_NOTE, isDeadSource } from '../data/partStories';

describe('Part Inspector Logic & Footnotes (T1)', () => {
  it('correctly retrieves part stories and falls back for uncatalogued parts', () => {
    const radiator = storyFor('60-10-C-central-racing-radiator');
    assert.ok(radiator, 'Radiator story must exist');
    assert.strictEqual(radiator?.title, 'Centre radiator');
    assert.strictEqual(radiator?.geometry, 'illustration');
    assert.ok(radiator?.what.length > 10, 'Radiator what explanation present');
    assert.ok(radiator?.why.length > 10, 'Radiator why explanation present');
    assert.ok(radiator?.detail, 'Radiator detail with citation present');
    assert.strictEqual(radiator?.detail?.evidence, 'published');

    const unknown = storyFor('99-99-Z-nonexistent-part');
    assert.strictEqual(unknown, null, 'Unknown part must return null story');
  });

  it('identifies unmodelled parts and provides honest "not modelled" note', () => {
    // The rear wing is verified in the specification record but has no geometry in the stand-in model
    const wingKind = geometryKindFor('65-30-C-rear-wing-drs-assembly');
    assert.strictEqual(wingKind, 'none', 'Rear wing geometry must be "none"');
    assert.strictEqual(
      GEOMETRY_NOTE[wingKind],
      'Not modelled: the stand-in body has no geometry for this part.',
      'Must give honest not modelled note'
    );
  });

  it('maps stand-in and procedural illustration geometry kinds correctly', () => {
    const hoodKind = geometryKindFor('15-10-C-bonnet-carbon');
    assert.strictEqual(hoodKind, 'stand-in');
    assert.ok(GEOMETRY_NOTE[hoodKind].includes('stand-in geometry'));

    const crankcaseKind = geometryKindFor('20-10-C-boxer6-crankcase');
    assert.strictEqual(crankcaseKind, 'illustration');
    assert.ok(GEOMETRY_NOTE[crankcaseKind].includes('procedural illustration'));
  });

  it('determines the minimum required dissection level for components', () => {
    assert.strictEqual(levelFor('15-10-C-bonnet-carbon'), 0, 'Exterior panels visible at L0');
    assert.strictEqual(levelFor('60-10-C-central-racing-radiator'), 1, 'Internal components require L1');
    assert.strictEqual(levelFor('20-10-C-boxer6-crankcase'), 1, 'Engine components require L1');
  });

  it('flags dead sources correctly without false positives on live URLs', () => {
    assert.strictEqual(isDeadSource(null), false);
    assert.strictEqual(isDeadSource({ source: 'https://newsroom.porsche.com/en/article.html' }), false);
    assert.strictEqual(isDeadSource({ notes: 'Primary press release page returns 404' }), true);
    assert.strictEqual(isDeadSource({ sourceStatus: 'dead' }), true);
    assert.strictEqual(isDeadSource({ sourceStatus: 'live' }), false);
  });
});
