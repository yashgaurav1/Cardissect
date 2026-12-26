import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  PrivateAssetManifestSchema,
  PrivateAssetItemSchema,
} from '../types/privateAssets';

describe('Private Asset System & Manifest Validation', () => {
  it('validates a correct manifest structure', () => {
    const validManifest = {
      version: 1,
      updatedAt: '2026-11-21T00:00:00.000Z',
      assets: [
        {
          id: '911-idle-loop',
          carId: 'porsche-911-gt3-rs-992',
          kind: 'audio-loop',
          role: 'idle',
          path: 'audio/porsche-911-gt3-rs-992/idle.webm',
          recordedRpm: 950,
          perspective: 'exhaust',
          sourceNote: 'Owner recording at warm idle 950 rpm',
          dateAdded: '2026-11-21',
        },
        {
          id: 'dbx-start-oneshot',
          carId: 'aston-martin-dbx707',
          kind: 'audio-oneshot',
          role: 'start',
          path: 'audio/aston-martin-dbx707/start.webm',
          perspective: 'exterior',
          sourceNote: 'Manufacturer media release cold start clip',
          dateAdded: '2026-11-21',
        },
      ],
    };

    const parsed = PrivateAssetManifestSchema.safeParse(validManifest);
    assert.strictEqual(parsed.success, true);
  });

  it('rejects manifest with invalid kind', () => {
    const invalid = {
      id: 'bad-item',
      carId: 'ferrari-f40',
      kind: 'video', // invalid kind
      role: 'idle',
      path: 'video.mp4',
      sourceNote: 'Test note',
      dateAdded: '2026-11-21',
    };
    const parsed = PrivateAssetItemSchema.safeParse(invalid);
    assert.strictEqual(parsed.success, false);
  });

  it('rejects empty source note', () => {
    const emptyNote = {
      id: 'no-note',
      carId: 'mclaren-f1',
      kind: 'photo',
      role: 'interior',
      path: 'photo.jpg',
      sourceNote: '',
      dateAdded: '2026-11-21',
    };
    const parsed = PrivateAssetItemSchema.safeParse(emptyNote);
    assert.strictEqual(parsed.success, false);
  });
});
