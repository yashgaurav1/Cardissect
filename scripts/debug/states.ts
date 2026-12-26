// Dev-only: capture loading state (throttled network) and error state (GLB request aborted).
import { chromium } from 'playwright';
const SP = process.argv[2];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  // Error: abort the model request.
  let page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 160)); });
  await page.route('**/models/**/*.glb', (r) => r.abort());
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  await page.screenshot({ path: SP + '/state_error.png' });
  await page.close();
  // Loading: slow 4G-ish throttle via CDP.
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992', { waitUntil: 'commit' });
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1000);
    const txt = await page.evaluate(() => document.body.innerText.match(/Loading model · \d+%/)?.[0] ?? '');
    if (txt) { console.log('seen:', txt); await page.waitForTimeout(1500); await page.screenshot({ path: SP + '/state_loading.png' }); break; }
  }
  await browser.close();
})();
