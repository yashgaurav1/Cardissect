/**
 * scripts/measure/fps.ts
 *
 * Measures workbench frame rate and draw metrics under progressive material isolation
 * (baseline, without transmission, without clearcoat, and frame loop paused).
 *
 * Usage:
 *   npx tsx scripts/measure/fps.ts [BASE_URL] [QueryString]
 */
import { chromium } from 'playwright';

const BASE = process.argv[2] || process.env.BASE_URL || 'http://localhost:3000';
const QS = process.argv[3] || '?tier=low';

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
  const headless = process.env.HEADLESS !== 'false';
  const browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless,
    args: [
      '--ignore-gpu-blocklist',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
    ],
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto(`${BASE}/car/porsche-911-gt3-rs-992${QS}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 60000 });
  await page.waitForTimeout(3000);

  const fps = () =>
    page.evaluate(
      () =>
        new Promise<number>((res) => {
          let f = 0;
          const s = performance.now();
          const t = () => {
            f++;
            const e = performance.now() - s;
            if (e > 2500) res(Math.round((f / e) * 10000) / 10);
            else requestAnimationFrame(t);
          };
          requestAnimationFrame(t);
        })
    );

  const info = await page.evaluate(() => {
    const s = (window as any).__cardissect?.get?.();
    if (!s) return null;
    let tris = 0;
    let meshes = 0;
    let trans = 0;
    s.scene.traverse((o: any) => {
      if (o.isMesh && o.visible) {
        meshes++;
        const g = o.geometry;
        tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
        const m = o.material;
        if (m && m.transmission > 0) trans++;
      }
    });
    return {
      tris: Math.round(tris),
      meshes,
      trans,
      dpr: s.gl.getPixelRatio(),
      uiState: (window as any).__cardissectStores?.ui?.getState?.(),
    };
  });

  console.log('Scene Geometry Metrics:', JSON.stringify(info, null, 2));
  console.log('Baseline FPS:', await fps());

  await page.evaluate(() => {
    const s = (window as any).__cardissect?.get?.();
    s?.scene.traverse((o: any) => {
      if (o.isMesh && o.material && o.material.transmission > 0) {
        o.material.transmission = 0;
        o.material.needsUpdate = true;
      }
    });
  });
  await page.waitForTimeout(2000);
  console.log('Without transmission:', await fps());

  await page.evaluate(() => {
    const s = (window as any).__cardissect?.get?.();
    s?.scene.traverse((o: any) => {
      if (o.isMesh && o.material && o.material.clearcoat > 0) {
        o.material.clearcoat = 0;
        o.material.needsUpdate = true;
      }
    });
  });
  await page.waitForTimeout(2000);
  console.log('+ Without clearcoat:', await fps());

  await page.evaluate(() => {
    const s = (window as any).__cardissect?.get?.();
    s?.setFrameloop('never');
  });
  console.log('Idle rAF (no WebGL render):', await fps());

  await browser.close();
})();
