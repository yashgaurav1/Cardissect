import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const outputDir = path.resolve(__dirname, '..', 'docs', 'qa', 'step-6');
fs.mkdirSync(outputDir, { recursive: true });

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

async function run() {
  console.log('\n=== CAPTURING STEP 6 LANDING PAGE SCROLL SEQUENCE & FULL PAGE ===\n');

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

  // 1. Full page at 1440x900
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const fullPath1440 = path.join(outputDir, 'landing_full_1440.png');
    await page.screenshot({ path: fullPath1440, fullPage: true });
    console.log(`Captured fullPage 1440 -> ${path.basename(fullPath1440)}`);
    await page.close();
  }

  // 2. Full page at 390x844
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const fullPath390 = path.join(outputDir, 'landing_full_390.png');
    await page.screenshot({ path: fullPath390, fullPage: true });
    console.log(`Captured fullPage 390 -> ${path.basename(fullPath390)}`);
    await page.close();
  }

  // 3. Sequential scroll frames through chapters and sections
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);

    const scrollSteps = [
      { name: 'scroll_0_hero', scrollY: 0 },
      { name: 'scroll_1_chapter0_surface', selector: '#chapter-0' },
      { name: 'scroll_2_chapter1_ghost', selector: '#chapter-1' },
      { name: 'scroll_3_chapter2_explode', selector: '#chapter-2' },
      { name: 'scroll_4_chapter3_kinematics', selector: '#chapter-3' },
    ];

    for (const step of scrollSteps) {
      if (step.selector) {
        await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
        }, step.selector);
      } else {
        await page.evaluate((y) => window.scrollTo(0, y), step.scrollY ?? 0);
      }
      await page.waitForTimeout(1000);
      const shotPath = path.join(outputDir, `${step.name}.png`);
      await page.screenshot({ path: shotPath });
      console.log(`Captured scroll frame -> ${path.basename(shotPath)}`);
    }

    await page.close();
  }

  await browser.close();
  console.log('\n[SUCCESS] Step 6 scroll captures completed cleanly.\n');
}

run().catch((err) => {
  console.error('[CAPTURE ERROR]', err);
  process.exit(1);
});
