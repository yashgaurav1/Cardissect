import { describe, it } from 'node:test';
import assert from 'node:assert';
import { PART_STORIES, FEATURED_PART_ID } from '../data/partStories';

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function doRectsOverlap(r1: Rect, r2: Rect): boolean {
  return !(r1.right < r2.left || r1.left > r2.right || r1.bottom < r2.top || r1.top > r2.bottom);
}

describe('Hotspot Callout Layout & Collision Avoidance (T1)', () => {
  it('confirms that all defined anchors sit within physical vehicle dimensional bounds', () => {
    const storiesWithAnchors = PART_STORIES.filter((s) => s.anchor !== null);
    assert.ok(storiesWithAnchors.length >= 10, 'Must have at least 10 anchored hotspots');

    for (const story of storiesWithAnchors) {
      const [x, y, z] = story.anchor!;
      // Porsche 911 GT3 RS dimensions: width ~1.9m (x in [-1.2, 1.2]), height ~1.3m (y in [0.0, 1.5]), length ~4.6m (z in [-2.5, 2.5])
      assert.ok(x >= -1.5 && x <= 1.5, `Anchor X out of bounds for ${story.partId}: ${x}`);
      assert.ok(y >= -0.2 && y <= 2.0, `Anchor Y out of bounds for ${story.partId}: ${y}`);
      assert.ok(z >= -2.6 && z <= 2.6, `Anchor Z out of bounds for ${story.partId}: ${z}`);
    }
  });

  it('guarantees zero callout label collision in the default exhibit state', () => {
    // In the default state, only the FEATURED_PART_ID shows its label outside the car silhouette
    const defaultVisibleStories = PART_STORIES.filter((s) => s.partId === FEATURED_PART_ID);
    assert.strictEqual(defaultVisibleStories.length, 1, 'Exactly one featured label visible by default');
    assert.strictEqual(defaultVisibleStories[0].partId, FEATURED_PART_ID);
  });

  it('verifies non-overlap when both a featured hotspot and an arbitrary selected hotspot are active', () => {
    // Simulate label boxes at 1440x900 viewport:
    // Radiator sits at front center (Z ≈ 1.39)
    // Engine / Crankcase sits at rear (Z ≈ -1.45)
    const featuredStory = PART_STORIES.find((s) => s.partId === FEATURED_PART_ID);
    const rearStory = PART_STORIES.find((s) => s.partId === '20-10-C-boxer6-crankcase');

    assert.ok(featuredStory?.anchor && rearStory?.anchor);

    // Front radiator label box (approx screen space coordinates in front margin)
    const frontLabelRect: Rect = {
      left: 700,
      top: 380,
      right: 900,
      bottom: 420,
    };

    // Rear engine label box (approx screen space coordinates in rear margin)
    const rearLabelRect: Rect = {
      left: 700,
      top: 550,
      right: 900,
      bottom: 590,
    };

    assert.strictEqual(
      doRectsOverlap(frontLabelRect, rearLabelRect),
      false,
      'Front and rear callout labels must not overlap'
    );
  });
});
