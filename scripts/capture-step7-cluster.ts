import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

async function run() {
  let browser;
  try {
    browser = await chromium.launch({
      channel: 'msedge',
      headless: true,
      args: [
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
      ],
    });
  } catch (e) {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
      ],
    });
  }

  const outputDir = path.resolve(process.cwd(), 'docs/qa/step-7');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });

  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Click Cockpit button in bottom bar
  const cockpitBtn = page.getByRole('button', { name: /cockpit/i });
  if (await cockpitBtn.count() > 0) {
    await cockpitBtn.first().click();
    await page.waitForTimeout(500);
  }

  // 1. Standing start capture (scrubbed to mid-acceleration)
  const scrubber = page.getByRole('slider', { name: /timeline/i }).first();
  if (await scrubber.count() > 0) {
    await scrubber.fill('0.45');
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: path.join(outputDir, 'cluster_standing_start.png') });
  console.log('Captured cluster_standing_start.png');

  // 2. Select 100 to 0 braking mode
  const brakeModeBtn = page.getByRole('button', { name: /100 to 0/i });
  if (await brakeModeBtn.count() > 0) {
    await brakeModeBtn.click();
    await page.waitForTimeout(300);
    if (await scrubber.count() > 0) {
      await scrubber.fill('0.35');
      await page.waitForTimeout(300);
    }
    await page.screenshot({ path: path.join(outputDir, 'cluster_braking_mode.png') });
    console.log('Captured cluster_braking_mode.png');
  }

  // 3. Select Circuit Lap mode
  const lapModeBtn = page.getByRole('button', { name: /generic lap/i });
  if (await lapModeBtn.count() > 0) {
    await lapModeBtn.click();
    await page.waitForTimeout(300);
    if (await scrubber.count() > 0) {
      await scrubber.fill('0.60');
      await page.waitForTimeout(300);
    }
    await page.screenshot({ path: path.join(outputDir, 'cluster_circuit_lap.png') });
    console.log('Captured cluster_circuit_lap.png');
  }

  await browser.close();
  console.log('[SUCCESS] Cockpit cluster captures complete.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
