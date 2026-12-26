/**
 * scripts/measure/measure3.ts
 *
 * Measures precise per-vertex world-space bounding boxes and centres of the loaded GLB
 * and wheel/brake components.
 *
 * Usage:
 *   npx tsx scripts/measure/measure3.ts [URL]
 */
import { chromium } from 'playwright';

const URL = process.argv[2] || process.env.BASE_URL ? `${process.env.BASE_URL}/car/porsche-911-gt3-rs-992` : 'http://localhost:3000/car/porsche-911-gt3-rs-992';

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
  const headless = process.env.HEADLESS !== 'false';
  const browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless,
    args: ['--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });

  const r = await page.evaluate(() => {
    const s = (window as any).__cardissect.get();
    let hood: any = null;
    s.scene.traverse((o: any) => { if (o.name === 'BodyHood') hood = o; });
    if (!hood) return { error: 'BodyHood not found' };

    const V = hood.position.constructor;
    let root = hood;
    while (root.parent && root.parent.name !== 'Porsche_911_GT3_RS_Assembly' && root.parent.type !== 'Scene') {
      root = root.parent;
    }
    root.updateMatrixWorld(true);

    const box = (obj: any) => {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      const v = new V();
      obj.traverse((o: any) => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
          const a = [v.x, v.y, v.z];
          for (let k = 0; k < 3; k++) {
            if (a[k] < mn[k]) mn[k] = a[k];
            if (a[k] > mx[k]) mx[k] = a[k];
          }
        }
      });
      return {
        min: mn.map((x) => +x.toFixed(3)),
        max: mx.map((x) => +x.toFixed(3)),
        centre: mn.map((x, k) => +((x + mx[k]) / 2).toFixed(3)),
      };
    };

    const out: any = { all: box(root) };
    root.traverse((o: any) => {
      if (/^Wheel(Front|Rear)[LR](BrakeDisc|Rim)?$/.test(o.name)) {
        out[o.name] = box(o);
      }
    });
    return out;
  });

  console.log(JSON.stringify(r, null, 2));
  await browser.close();
})();
