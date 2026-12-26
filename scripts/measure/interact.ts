/**
 * scripts/measure/interact.ts
 *
 * Runs interactive regression scenarios: clicking parts, testing Escape reset,
 * GPU memory churn across dissection level switches, and keyboard shortcuts.
 *
 * Usage:
 *   npx tsx scripts/measure/interact.ts [BASE_URL]
 */
import { chromium, Page } from 'playwright';

const BASE = process.argv[2] || process.env.BASE_URL || 'http://localhost:3000';
const WB = `${BASE}/car/porsche-911-gt3-rs-992`;

const st = (p: Page) =>
  p.evaluate(() => {
    const s = (window as any).__cardissectStores;
    const v = s.vehicle.getState();
    const u = s.ui.getState();
    const m = s.sim.getState();
    return {
      level: v.dissectionLevel,
      explode: v.explodeAmount,
      sel: v.selectedPartId,
      iso: v.isolatedPartId,
      doors: v.closures?.doors,
      preset: u.cameraPreset,
      playing: m.isPlaying,
      t: +m.timelineT.toFixed(3),
      rpm: m.telemetry.engineRPM,
    };
  });

const screenOf = (p: Page, name: string) =>
  p.evaluate((name) => {
    const s = (window as any).__cardissect?.get?.();
    if (!s) return null;
    let o = s.scene.getObjectByName(name.replace('largest:', ''));
    if (!o) return null;
    if (name.startsWith('largest:')) {
      let best: any = null;
      let r = 0;
      o.traverse((m: any) => {
        if (m.isMesh) {
          m.geometry.computeBoundingSphere();
          if (m.geometry.boundingSphere.radius > r) {
            r = m.geometry.boundingSphere.radius;
            best = m;
          }
        }
      });
      o = best;
    }
    const V = s.camera.position.constructor;
    const min = new V(1e9, 1e9, 1e9);
    const max = new V(-1e9, -1e9, -1e9);
    const v = new V();
    o.updateMatrixWorld(true);
    o.traverse((m: any) => {
      if (!m.isMesh) return;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 7) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        min.min(v);
        max.max(v);
      }
    });
    const c = min.add(max).multiplyScalar(0.5).project(s.camera);
    const rect = s.gl.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((c.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - c.y) / 2) * rect.height,
    };
  }, name);

const wait = (p: Page, ms: number) => p.waitForTimeout(ms);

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
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });

  const log = (k: string, v: unknown) => console.log(k.padEnd(34), typeof v === 'string' ? v : JSON.stringify(v));
  await page.goto(WB, { waitUntil: 'load' });
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await wait(page, 3000);

  // 1. Click a door at L0
  let pt = await screenOf(page, 'BodyDoorRColor1');
  if (pt) {
    await page.mouse.click(pt.x, pt.y);
    await wait(page, 600);
  }
  log('L0 click right door ->', (await st(page)).sel);
  await page.keyboard.press('Escape');
  await wait(page, 300);
  log('Esc ->', (await st(page)).sel);

  // 2. Memory across level toggles
  const mem = () =>
    page.evaluate(() => {
      const i = (window as any).__cardissect?.get?.().gl.info.memory;
      return i ? { geometries: i.geometries, textures: i.textures } : null;
    });
  const m0 = await mem();
  for (let i = 0; i < 6; i++) {
    await page.evaluate((l) => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: l }), i % 2 ? 0 : 1);
    await wait(page, 700);
  }
  await page.evaluate(() => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: 0 }));
  await wait(page, 700);
  log('GPU memory L0 -> 3x(L1,L0) ->', { before: m0, after: await mem() });

  // 3. L3 via keyboard shortcut and click through ghosted body
  await page.mouse.click(700, 140);
  await page.keyboard.press('Escape');
  await page.keyboard.press('4');
  await wait(page, 2500);
  log('Key "4" ->', await st(page));

  pt = await screenOf(page, 'largest:Engine_Flat6');
  if (pt) {
    await page.mouse.click(pt.x, pt.y);
    await wait(page, 600);
  }
  log('Click Engine_Flat6 ->', (await st(page)).sel);

  console.log('Errors logged during interaction run:', errors.length ? errors : 'None');
  await browser.close();
})();
