// Dev-only: hold the GLB response for 12 s and capture the loading state.
import { chromium } from 'playwright';
const SP = process.argv[2];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const t0 = Date.now();
  page.on('request', (r) => { if (r.url().endsWith('.glb')) console.log('glb requested at', Date.now() - t0, 'ms'); });
  await page.route('**/models/**/*.glb', async (r) => { await new Promise((res) => setTimeout(res, 12000)); await r.continue(); });
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  let seen = '';
  for (let i = 0; i < 30 && !seen; i++) {
    await page.waitForTimeout(500);
    seen = await page.evaluate(() => (document.body.textContent || '').match(/Loading model[^%]*%/)?.[0] ?? '');
  }
  console.log(seen || 'no loading text', 'after', Date.now() - t0, 'ms');
  await page.screenshot({ path: SP + '/state_loading.png' });
  await browser.close();
})();
