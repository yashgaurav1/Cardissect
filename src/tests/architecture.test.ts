import { describe, it } from 'node:test';
import assert from 'node:assert';
import { geometryKindFor, levelFor, storyFor } from '../data/partStories';
import { deriveFrames } from '../vehicles/porsche-911-gt3-rs-992/framing';
import { manifest } from '../vehicles/porsche-911-gt3-rs-992/generators';
import { getStoriesForVehicle } from '../vehicles';
import { PartStorySchema } from '../types/story';

describe('Architecture & Vehicle Module Decoupling (A1-A8)', () => {
  it('correctly maps geometry kind for modelled body parts, procedural illustration, and unmodelled parts', () => {
    // 60-10-C central racing radiator is procedural illustration
    assert.strictEqual(geometryKindFor('60-10-C-central-racing-radiator'), 'illustration');
    assert.strictEqual(levelFor('60-10-C-central-racing-radiator'), 1);

    // 20-10-C crankcase is procedural illustration
    assert.strictEqual(geometryKindFor('20-10-C-boxer6-crankcase'), 'illustration');
    assert.strictEqual(levelFor('20-10-C-boxer6-crankcase'), 1);

    // 15-10-C carbon front hood / bonnet is in the GLB parts manifest
    assert.strictEqual(geometryKindFor('15-10-C-bonnet-carbon'), 'illustration');
    assert.strictEqual(levelFor('15-10-C-bonnet-carbon'), 0);

    // Unknown or unmodelled part returns 'none'
    assert.strictEqual(geometryKindFor('99-99-Z-unknown-part'), 'none');
    assert.strictEqual(levelFor('99-99-Z-unknown-part'), 0);
  });

  it('validates that exactly 20 sourced stories exist for Porsche 911 GT3 RS and conform to PartStorySchema', () => {
    const stories = getStoriesForVehicle('porsche-911-gt3-rs-992');
    assert.strictEqual(stories.length, 20, 'Must have exactly 20 stories for the 911 exhibit');

    for (const story of stories) {
      const parsed = PartStorySchema.safeParse(story);
      assert.ok(parsed.success, `Story for ${story.partId} failed schema: ${parsed.error?.message}`);
      assert.ok(story.what.length > 10, `Story ${story.partId} 'what' is too short`);
      assert.ok(story.why.length > 10, `Story ${story.partId} 'why' is too short`);
      if (story.detail) {
        assert.ok(story.detail.text.length > 10, `Story ${story.partId} detail text is too short`);
        assert.ok(story.detail.source.url.startsWith('http'), `Story ${story.partId} source must be valid http(s) URL`);
      }
    }
  });

  it('dynamically derives camera frames from vehicle manifest hardpoints without hardcoded coordinates', () => {
    const frames = deriveFrames(manifest);
    assert.ok(frames['20'], 'Must have engine camera frame for code 20');
    assert.ok(frames['30'], 'Must have gearbox camera frame for code 30');
    assert.ok(frames['60'], 'Must have cooling camera frame for code 60');
    assert.ok(frames['50'], 'Must have brakes camera frame for code 50');

    // Engine camera position should be positioned near engine origin
    const engFrame = frames['20'];
    const engOrigin = manifest.hardpoints.engineOrigin;
    assert.ok(Math.abs(engFrame.look[2] - engOrigin[2]) < 0.5, 'Camera look-at should target engine origin Z');
  });

  it('resolves stories correctly with storyFor helper', () => {
    const radiatorStory = storyFor('60-10-C-central-racing-radiator');
    assert.ok(radiatorStory, 'Radiator story must be found');
    assert.strictEqual(radiatorStory?.title, 'Centre radiator');
    assert.strictEqual(radiatorStory?.geometry, 'illustration');

    const nullStory = storyFor(null);
    assert.strictEqual(nullStory, null);
  });
});
