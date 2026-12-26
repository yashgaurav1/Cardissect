import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs', 'qa', 'task9');

async function main() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const args = [
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ];

  const browser = await chromium
    .launch({ channel: 'msedge', headless: true, args })
    .catch(() => chromium.launch({ headless: true, args }));

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.addInitScript(() => {
    (window as any).__name = (fn: any) => fn;
    (window as any).__cardissect_qa = true;
    (window as any).__QA_MODE__ = true;
  });

  const targets = [
    {
      slug: 'porsche-911-gt3-rs-992',
      name: '911',
      level: 2,
      explode: 0.45,
      filename: '4.2-911-systems.png',
    },
    {
      slug: 'porsche-911-gt3-rs-992',
      name: '911',
      level: 3,
      explode: 0.7,
      filename: '4.2-911-parts.png',
    },
    {
      slug: 'bentley-continental-gt-speed',
      name: 'Bentley',
      level: 2,
      explode: 0.45,
      filename: '4.2-bentley-systems.png',
    },
    {
      slug: 'bentley-continental-gt-speed',
      name: 'Bentley',
      level: 3,
      explode: 0.7,
      filename: '4.2-bentley-parts.png',
    },
    {
      slug: 'bugatti-chiron-super-sport',
      name: 'Chiron',
      level: 2,
      explode: 0.45,
      filename: '4.2-chiron-systems.png',
    },
    {
      slug: 'bugatti-chiron-super-sport',
      name: 'Chiron',
      level: 3,
      explode: 0.7,
      filename: '4.2-chiron-parts.png',
    },
  ];

  for (const t of targets) {
    const url = `http://localhost:3000/car/${t.slug}?level=${t.level}&explode=${t.explode}`;
    console.log(`Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });
    // Wait for 3D model and callout settling
    if (t.slug.includes('porsche')) {
      await page.waitForTimeout(5000);
    } else {
      await page.waitForTimeout(2000);
    }

    const outPath = path.join(OUT_DIR, t.filename);
    await page.screenshot({ path: outPath, fullPage: false });
    console.log(`Saved screenshot to ${outPath}`);
  }

  await browser.close();
  console.log('Finished capturing §4.2 screenshots successfully.');
}

main().catch((err) => {
  console.error('Capture error:', err);
  process.exit(1);
});
