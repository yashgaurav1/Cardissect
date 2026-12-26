// Dev-only: fps on the workbench under several toggles, to find the frame-time cost.
import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto(BASE + '/car/porsche-911-gt3-rs-992' + (process.argv[3] || '?tier=low'));
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const fps = () => page.evaluate(() => new Promise<number>((res) => { let f = 0; const s = performance.now(); const t = () => { f++; const e = performance.now() - s; if (e > 2500) res(Math.round((f / e) * 10000) / 10); else requestAnimationFrame(t); }; requestAnimationFrame(t); }));
  const info = await page.evaluate(() => { const s = (window as any).__cardissect.get(); let tris = 0, meshes = 0, trans = 0; s.scene.traverse((o: any) => { if (o.isMesh && o.visible) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; const m = o.material; if (m && m.transmission > 0) trans++; } }); return { tris: Math.round(tris), meshes, trans, dpr: s.gl.getPixelRatio(), tier: (window as any).__cardissectStores.ui.getState() }; });
  console.log('scene', JSON.stringify({ ...info, tier: { q: info.tier.qualityTier, low: info.tier.lowPolyModel } }));
  console.log('baseline (tier=low):', await fps());
  await page.evaluate(() => { const s = (window as any).__cardissect.get(); s.scene.traverse((o: any) => { if (o.isMesh && o.material && o.material.transmission > 0) { o.material.transmission = 0; o.material.needsUpdate = true; } }); });
  await page.waitForTimeout(3000); await fps();
  console.log('no transmission:', await fps());
  await page.evaluate(() => { const s = (window as any).__cardissect.get(); s.scene.traverse((o: any) => { if (o.isMesh && o.material && (o.material.clearcoat > 0)) { o.material.clearcoat = 0; o.material.needsUpdate = true; } }); });
  await page.waitForTimeout(3000); await fps();
  console.log('+ no clearcoat:', await fps());
  await page.evaluate(() => { const s = (window as any).__cardissect.get(); s.setFrameloop('never'); });
  console.log('idle rAF (no rendering):', await fps());
  await browser.close();
})();
