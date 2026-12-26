import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const outputDir = path.resolve(__dirname, '..', 'docs', 'qa', 'step-5');
fs.mkdirSync(outputDir, { recursive: true });

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '390x844', width: 390, height: 844 },
];

async function run() {
  console.log('\n=== CAPTURING STEP 5 WORKBENCH ACCEPTANCE STATES ===\n');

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

  for (const vp of VIEWPORTS) {
    console.log(`\n--- Viewport: ${vp.name} (${vp.width}x${vp.height}) ---`);

    // 1. Default View
    {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
      await page.goto(`${BASE_URL}/car/porsche-911-gt3-rs-992`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const outPath = path.join(outputDir, `workbench_default_${vp.name}.png`);
      await page.screenshot({ path: outPath });
      console.log(`Captured default -> ${path.basename(outPath)}`);
      await page.close();
    }

    // 2. Part Selected (360px inspector visible, pushing viewport)
    {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
      await page.goto(`${BASE_URL}/car/porsche-911-gt3-rs-992?part=gt3rs-engine-block`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const outPath = path.join(outputDir, `workbench_part_selected_${vp.name}.png`);
      await page.screenshot({ path: outPath });
      console.log(`Captured part_selected -> ${path.basename(outPath)}`);
      await page.close();
    }

    // 3. Level 2 Exploded
    {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
      await page.goto(`${BASE_URL}/car/porsche-911-gt3-rs-992?level=2&explode=0.75`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const outPath = path.join(outputDir, `workbench_level_2_exploded_${vp.name}.png`);
      await page.screenshot({ path: outPath });
      console.log(`Captured level_2_exploded -> ${path.basename(outPath)}`);
      await page.close();
    }

    // 4. Section Cut Active
    {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
      await page.goto(`${BASE_URL}/car/porsche-911-gt3-rs-992?section=1`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const outPath = path.join(outputDir, `workbench_section_active_${vp.name}.png`);
      await page.screenshot({ path: outPath });
      console.log(`Captured section_active -> ${path.basename(outPath)}`);
      await page.close();
    }

    // 5. Command Palette Open
    {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
      await page.goto(`${BASE_URL}/car/porsche-911-gt3-rs-992`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      // Open palette via shortcut or button
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(600);
      const outPath = path.join(outputDir, `workbench_palette_open_${vp.name}.png`);
      await page.screenshot({ path: outPath });
      console.log(`Captured palette_open -> ${path.basename(outPath)}`);
      await page.close();
    }
  }

  await browser.close();
  console.log('\n[SUCCESS] Step 5 acceptance captures completed cleanly.\n');
}

run().catch((err) => {
  console.error('[CAPTURE ERROR]', err);
  process.exit(1);
});
