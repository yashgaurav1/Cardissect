// Dev-only: repeat the shots low-end profile (low tier, 4x CPU throttle) and sample fps over time.
import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://localhost:3100';
const throttle = Number(process.argv[3] || 4);
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript('window.__name = (f) => f;');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(BASE + '/car/porsche-911-gt3-rs-992?tier=low', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  const fps = () => page.evaluate(() => new Promise<number>((res) => { let f = 0; const s = performance.now(); const t = () => { f++; const e = performance.now() - s; if (e > 2000) res(Math.round((f / e) * 10000) / 10); else requestAnimationFrame(t); }; requestAnimationFrame(t); }));
  const out: number[] = [];
  for (let i = 0; i < 6; i++) out.push(await fps());
  const st = await page.evaluate(() => { const u = (window as any).__cardissectStores.ui.getState(); const v = (window as any).__cardissectStores.vehicle.getState(); return { tier: u.qualityTier, low: u.lowPolyModel, level: v.dissectionLevel, preset: u.cameraPreset }; });
  console.log(`throttle ${throttle}x fps samples:`, out.join(', '), JSON.stringify(st));
  await browser.close();
})();
