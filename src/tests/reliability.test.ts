import { describe, it } from 'node:test';
import assert from 'node:assert';
import { trackEvent, reportError } from '../utils/telemetry';
import nextConfig from '../../next.config.mjs';

describe('Phase 6: Reliability, Performance & Telemetry (R1, R3, P6, S4)', () => {
  it('records privacy-respecting analytics events without throwing', () => {
    assert.doesNotThrow(() => {
      trackEvent({ name: 'cta_click', target: '/car/porsche-911-gt3-rs-992' });
      trackEvent({ name: 'part_select', partId: '60-10-C-central-racing-radiator', carSlug: 'porsche-911-gt3-rs-992', level: 1 });
      trackEvent({ name: 'source_click', url: 'https://newsroom.porsche.com' });
      trackEvent({ name: 'dissection_level_change', level: 2, carSlug: 'porsche-911-gt3-rs-992' });
    });
  });

  it('safely handles error reporting without throwing in any environment', () => {
    assert.doesNotThrow(() => {
      reportError(new Error('Test WebGL context loss simulated'), { component: 'StudioCanvas' });
    });
  });

  it('configures long-term immutable cache headers for 3D models and benchmarks (S4)', async () => {
    const headersConfig = await nextConfig.headers?.();
    assert.ok(Array.isArray(headersConfig), 'nextConfig.headers() must return an array');

    const modelHeader = headersConfig.find((h: { source: string }) => h.source === '/models/:path*');
    assert.ok(modelHeader, 'Must configure headers for /models/:path*');
    const cacheControl = modelHeader.headers.find((h: { key: string }) => h.key === 'Cache-Control');
    assert.ok(cacheControl, 'Must specify Cache-Control header for /models/:path*');
    assert.ok(cacheControl.value.includes('immutable'), 'Cache-Control must specify immutable for models');
    assert.ok(cacheControl.value.includes('31536000'), 'Cache-Control must specify 1-year max-age');

    const benchHeader = headersConfig.find((h: { source: string }) => h.source === '/benchmarks/:path*');
    assert.ok(benchHeader, 'Must configure headers for /benchmarks/:path*');
  });
});
