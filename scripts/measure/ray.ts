/**
 * scripts/measure/ray.ts
 *
 * Casts a ray at a named object's projected centre and reports intersected meshes and materials,
 * nearest first. Useful for debugging raycast occlusion and click-through bugs.
 *
 * Usage:
 *   npx tsx scripts/measure/ray.ts [ObjectName] [Level]
 */
import { chromium } from 'playwright';

const URL = process.env.BASE_URL ? `${process.env.BASE_URL}/car/porsche-911-gt3-rs-992` : 'http://localhost:3000/car/porsche-911-gt3-rs-992';
const [name, level] = [process.argv[2] || 'BodyDoorRColor1', Number(process.argv[3] || 0)];

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
  const headless = process.env.HEADLESS !== 'false';
  const browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless,
    args: ['--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });

  await page.evaluate((l) => (window as any).__cardissectStores?.vehicle?.setState({ dissectionLevel: l }), level);
  await page.waitForTimeout(3000);

  const r = await page.evaluate((name) => {
    const s = (window as any).__cardissect?.get?.();
    if (!s) return ['Error: __cardissect not available'];
    const o = s.scene.getObjectByName(name);
    if (!o) return [`Error: Object '${name}' not found in scene`];

    const V = s.camera.position.constructor;
    const min = new V(1e9, 1e9, 1e9), max = new V(-1e9, -1e9, -1e9);
    const v = new V();
    o.traverse((m: any) => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 7) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        min.min(v);
        max.max(v);
      }
    });
    const c = min.add(max).multiplyScalar(0.5).project(s.camera);
    s.raycaster.setFromCamera({ x: c.x, y: c.y }, s.camera);
    const hits = s.raycaster.intersectObject(s.scene, true).slice(0, 8);
    const owner = (m: any) => {
      let p = m;
      while (p && (!p.name || /^mesh_\d/.test(p.name))) p = p.parent;
      return p?.name;
    };
    return hits.map((h: any) => `${owner(h.object)} (d=${h.distance.toFixed(2)}, vis=${h.object.visible}, mat=${h.object.material?.type || ''})`);
  }, name);

  console.log(`Raycast to '${name}' at Level ${level}:`);
  r.forEach((hit: string) => console.log('  -> ' + hit));
  await browser.close();
})();
