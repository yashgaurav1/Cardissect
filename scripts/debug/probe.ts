// Dev-only probe: loads a route in Edge, prints console, scene stats, and saves a screenshot.
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:3000/car/porsche-911-gt3-rs-992';
const out = process.argv[3] || 'probe.png';
const w = Number(process.argv[4] || 1440), h = Number(process.argv[5] || 900);
const waitMs = Number(process.argv[6] || 10000);
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('console', (m) => console.log(`[console.${m.type()}]`, m.text().slice(0, 300)));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(waitMs);
  const stats = await page.evaluate(() => {
    const s = (window as any).__cardissect;
    if (!s) return { state: 'none', canvases: document.querySelectorAll('canvas').length };
    let meshes = 0, visible = 0;
    s.scene.traverse((o: any) => { if (o.isMesh) { meshes++; if (o.visible) visible++; } });
    const c = s.camera.position;
    return { meshes, visible, cam: [c.x, c.y, c.z].map((v: number) => +v.toFixed(2)), calls: s.gl.info.render.calls, tris: s.gl.info.render.triangles, size: s.size, top: s.scene.children.map((c: any) => c.type + ':' + c.name) };
  });
  console.log(JSON.stringify(stats));
  await page.screenshot({ path: out });
  await browser.close();
})();
