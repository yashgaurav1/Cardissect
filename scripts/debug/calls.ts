// Dev-only: report draw calls per frame on a route and save a screenshot.
import { chromium } from 'playwright';
const url = process.argv[2]; const out = process.argv[3];
const w = Number(process.argv[4] || 1440), h = Number(process.argv[5] || 900);
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 200)); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('[nav]', f.url()); });
  await page.goto(url);
  await page.waitForTimeout(9000);
  const r = await page.evaluate(async () => {
    const s = (window as any).__cardissect;
    if (!s) return 'no r3f state';
    s.gl.info.autoReset = false; s.gl.info.reset();
    await new Promise((r) => setTimeout(r, 1000));
    const i = s.gl.info.render;
    return { url: location.href, callsPerFrame: +(i.calls / Math.max(1, i.frame)).toFixed(1), frames: i.frame, renderer: s.gl.getContext().getParameter(s.gl.getContext().RENDERER) };
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: out });
  await browser.close();
})();
