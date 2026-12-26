// Dev-only: open a route, apply store state and camera, screenshot.
// usage: tsx state.ts <url> <out.png> '<json: {vehicle:{...}, ui:{...}, sim:{...}, cam:[px,py,pz,tx,ty,tz]}>' [w] [h] [waitMs]
import { chromium } from 'playwright';
const [url, out, json, w = '1440', h = '900', wait = '4000'] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.addInitScript('window.__name = (f) => f;');
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
  await page.goto(url);
  await page.waitForTimeout(8000);
  const res = await page.evaluate(async (j) => {
    const st = (window as any).__cardissectStores; const s = JSON.parse(j || '{}');
    if (!st) return 'no stores';
    if (s.vehicle) st.vehicle.setState(s.vehicle);
    if (s.ui) st.ui.setState(s.ui);
    if (s.sim) st.sim.setState(s.sim);
    if (s.cam) { await new Promise((r) => setTimeout(r, 300)); const c = (window as any).__cardissect.get().controls; c.setLookAt(...s.cam, false); }
    return 'ok';
  }, json);
  console.log(res);
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  await browser.close();
})();
