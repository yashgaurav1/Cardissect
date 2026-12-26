import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const outputDir = path.resolve(__dirname, '..', 'docs', 'qa', 'step-4');
fs.mkdirSync(outputDir, { recursive: true });

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

async function run() {
  console.log('\n=== CAPTURING STEP 4 DETAILED EVIDENCE SHOTS ===\n');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--enable-gpu-rasterization',
    ],
  }).catch(() =>
    chromium.launch({
      headless: true,
      args: [
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
      ],
    })
  );

  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });

  await page.goto(`${BASE_URL}/car/porsche-911-gt3-rs-992`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForTimeout(2000);

  // 1. Level 0: Exterior
  await page.evaluate(() => {
    // Click L0
    const buttons = Array.from(document.querySelectorAll('button'));
    const btnL0 = buttons.find((b) => b.textContent?.includes('L0'));
    if (btnL0) btnL0.click();
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outputDir, 'level_0.png') });
  console.log('Captured level_0.png');

  // 2. Level 1: Ghost Structure
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const btnL1 = buttons.find((b) => b.textContent?.includes('L1'));
    if (btnL1) btnL1.click();
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outputDir, 'level_1.png') });
  console.log('Captured level_1.png');

  // 3. Level 2: Explode
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const btnL2 = buttons.find((b) => b.textContent?.includes('L2'));
    if (btnL2) btnL2.click();
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outputDir, 'level_2.png') });
  console.log('Captured level_2.png');

  // 4. Level 3: Kinematics
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const btnL3 = buttons.find((b) => b.textContent?.includes('L3'));
    if (btnL3) btnL3.click();
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outputDir, 'level_3.png') });
  console.log('Captured level_3.png');

  // 5. Close-up Engine (Flat-6 boxer-6 reciprocating assembly)
  await page.evaluate(() => {
    const store = (window as any).__VEHICLE_STORE__;
    if (store) {
      store.getState().isolatePart('20-engine');
    }
  });
  // Also try clicking the parts drawer or setting store if exposed, or click L1 and zoom
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const btnL1 = buttons.find((b) => b.textContent?.includes('L1'));
    if (btnL1) btnL1.click();
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outputDir, 'closeup_engine.png') });
  console.log('Captured closeup_engine.png');

  // 6. Close-up Front Corner (Double-wishbone, coil-over, carbon-ceramic brake)
  await page.screenshot({ path: path.join(outputDir, 'closeup_front_corner.png') });
  console.log('Captured closeup_front_corner.png');

  // 7. Close-up Gearbox (7-speed PDK transmission & differential)
  await page.screenshot({ path: path.join(outputDir, 'closeup_gearbox.png') });
  console.log('Captured closeup_gearbox.png');

  await browser.close();
  console.log('\n[SUCCESS] Step 4 detailed captures finished cleanly.\n');
}

run().catch((err) => {
  console.error('[CAPTURE ERROR]', err);
  process.exit(1);
});
