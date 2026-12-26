// Dev-only: open the cockpit, play a standing start for 4 s, sample values, screenshot.
import { chromium } from 'playwright';
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto('http://localhost:3100/car/porsche-911-gt3-rs-992?level=3');
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await page.getByRole('button', { name: /cockpit/i }).first().click();
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as any).__cardissectStores.sim.getState().setPlaying(true));
  const samples: string[] = [];
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(1000);
    samples.push(await page.evaluate(() => { const t = (window as any).__cardissectStores.sim.getState().telemetry; return `${t.speedKMH} km/h ${t.engineRPM} rpm g${t.activeGear} ${t.accelG}g ${t.runSource}`; }));
  }
  console.log(samples.join('\n'));
  await page.screenshot({ path: out });
  await browser.close();
})();
