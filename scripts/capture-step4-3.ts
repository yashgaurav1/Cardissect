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
      level: 2,
      explode: 0.45,
      filename: '4.3-911-systems.png',
    },
    {
      slug: 'porsche-911-gt3-rs-992',
      level: 3,
      explode: 0.7,
      filename: '4.3-911-parts.png',
    },
    {
      slug: 'bentley-continental-gt-speed',
      level: 2,
      explode: 0.45,
      filename: '4.3-bentley-systems.png',
    },
    {
      slug: 'bentley-continental-gt-speed',
      level: 3,
      explode: 0.7,
      filename: '4.3-bentley-parts.png',
    },
    {
      slug: 'bugatti-chiron-super-sport',
      level: 2,
      explode: 0.45,
      filename: '4.3-chiron-systems.png',
    },
    {
      slug: 'bugatti-chiron-super-sport',
      level: 3,
      explode: 0.7,
      filename: '4.3-chiron-parts.png',
    },
  ];

  for (const t of targets) {
    const url = `http://localhost:3000/car/${t.slug}?level=${t.level}&explode=${t.explode}`;
    console.log(`Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });
    if (t.slug.includes('porsche')) {
      // Wait until Loading model spinner disappears completely
      await page.waitForFunction(() => !document.querySelector('[aria-live="polite"] p')?.textContent?.includes('Loading model'), { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3000);
    } else {
      await page.waitForTimeout(2000);
    }

    const outPath = path.join(OUT_DIR, t.filename);
    await page.screenshot({ path: outPath, fullPage: false });
    console.log(`Saved screenshot to ${outPath}`);
  }

  await browser.close();
  console.log('Finished capturing §4.3 screenshots successfully.');
}

main().catch((err) => {
  console.error('Capture error:', err);
  process.exit(1);
});
