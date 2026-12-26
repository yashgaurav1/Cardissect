/**
 * scripts/measure/native.ts
 *
 * Measures per-vertex bounding boxes of named nodes in the GLB's native frame (pre-transform).
 *
 * Usage:
 *   npx tsx scripts/measure/native.ts [comma-separated-node-names]
 */
import { chromium } from 'playwright';

const URL = process.env.BASE_URL ? `${process.env.BASE_URL}/car/porsche-911-gt3-rs-992` : 'http://localhost:3000/car/porsche-911-gt3-rs-992';
const names = (process.argv[2] || 'BodyDoorLColor1,BodyDoorRColor1,BodyHood,InteriorSeatsColor1,InteriorFloor,BodyRearPanelsColor1').split(',');

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
  const headless = process.env.HEADLESS !== 'false';
  const browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless,
    args: ['--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });

  const r = await page.evaluate((names) => {
    const s = (window as any).__cardissect.get();
    let hood: any = null;
    s.scene.traverse((o: any) => { if (o.name === 'BodyHood') hood = o; });
    if (!hood) return { error: 'BodyHood not found' };

    let root = hood;
    while (root.parent && root.parent.type !== 'Scene' && root.parent.type !== 'Group') {
      root = root.parent;
    }
    const V = hood.position.constructor;
    const inv = root.matrixWorld.clone().invert();
    const out: any = { rootType: root.type, rootName: root.name };

    for (const n of names) {
      let node: any = null;
      root.traverse((o: any) => { if (o.name === n && !node) node = o; });
      if (!node) {
        out[n] = 'missing';
        continue;
      }
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      const v = new V();
      node.traverse((o: any) => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
          const a = [v.x, v.y, v.z];
          for (let k = 0; k < 3; k++) {
            mn[k] = Math.min(mn[k], a[k]);
            mx[k] = Math.max(mx[k], a[k]);
          }
        }
      });
      out[n] = {
        parent: node.parent?.name || node.parent?.type,
        min: mn.map((x) => +x.toFixed(3)),
        max: mx.map((x) => +x.toFixed(3)),
      };
    }
    return out;
  }, names);

  console.log(JSON.stringify(r, null, 2));
  await browser.close();
})();
