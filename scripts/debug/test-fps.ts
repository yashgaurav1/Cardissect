import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992?tier=low', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const fps = await page.evaluate(`(async () => {
    return new Promise((resolve) => {
      let frames = 0; const start = performance.now();
      const tick = () => { frames++; const t = performance.now() - start; if (t >= 3000) resolve((frames / t) * 1000); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  })()`);
  console.log('Isolated Low End FPS with 4x throttle:', fps);
  await browser.close();
})();
