import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { ModelManifestSchema, scaleFromLength } from './modelManifest';

describe('ModelManifest Schema & Scale Calculation', () => {
  it('should validate the CarConcept stand-in manifest against ModelManifestSchema', () => {
    const manifestPath = path.resolve(__dirname, '..', '..', 'public', 'models', 'car-concept', 'manifest.json');
    assert(fs.existsSync(manifestPath), 'car-concept manifest.json must exist');
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    const result = ModelManifestSchema.safeParse(raw);
    assert(result.success, `Manifest validation failed: ${result.error?.message}`);
    assert.strictEqual(result.data.slug, 'car-concept');
    assert(result.data.source.licence.startsWith('CC'), 'Licence must be CC');
    assert(result.data.source.attribution.length > 0, 'Attribution must be non-empty');
  });

  it('every shipped manifest scale equals lengthMM / nativeLengthMM (scale-from-length)', () => {
    const modelsDir = path.resolve(__dirname, '..', '..', 'public', 'models');
    const slugs = fs.readdirSync(modelsDir).filter((d) => fs.existsSync(path.join(modelsDir, d, 'manifest.json')));
    assert(slugs.length > 0, 'at least one manifest must exist');
    for (const slug of slugs) {
      const m = ModelManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(modelsDir, slug, 'manifest.json'), 'utf-8')));
      const expected = scaleFromLength(m.transform.lengthMM, m.transform.nativeLengthMM);
      assert(Math.abs(m.transform.scale - expected) / expected < 1e-3, `${slug}: scale ${m.transform.scale} != ${expected}`);
    }
  });

  it('scaleFromLength maps a 4354 mm raw model to the Phantom record (5762 mm)', () => {
    assert(Math.abs(scaleFromLength(5762, 4354) - 1.32338) < 1e-4);
  });

  it('should reject manifest with invalid licence or empty attribution', () => {
    const invalidManifest = {
      slug: 'test-car',
      version: '1.0.0',
      source: {
        title: 'Test',
        author: 'Anon',
        url: 'https://example.com',
        licence: 'GPL-3.0', // forbidden
        attribution: '',    // forbidden empty
        dateObtained: '2026-11-16',
      },
      transform: {
        axisUp: 'Y',
        axisForward: '-Z',
        lengthMM: 4500,
        nativeLengthMM: 4500,
        scale: 1.0,
        offset: [0, 0, 0],
        rotation: [0, 0, 0],
      },
      hardpoints: {
        wheelFrontLeft: [1, 0, -1],
        wheelFrontRight: [-1, 0, -1],
        wheelRearLeft: [1, 0, 1],
        wheelRearRight: [-1, 0, 1],
        groundPlaneY: 0,
        engineOrigin: [0, 0, 0],
        gearboxOrigin: [0, 0, 0],
        seatReference: [0, 0, 0],
      },
      roles: {
        paint: ['Body'],
        glass: [],
        carbon: [],
        trim: [],
        rubber: [],
        brakeDisc: [],
        caliper: [],
        lightLens: [],
        lightEmissive: [],
        interior: [],
        underbody: [],
        badge: [],
      },
      parts: [],
      hide: [],
      missing: [],
    };

    const res = ModelManifestSchema.safeParse(invalidManifest);
    assert.strictEqual(res.success, false, 'Should fail validation on invalid licence');
  });
});
