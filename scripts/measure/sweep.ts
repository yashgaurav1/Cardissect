/**
 * scripts/measure/sweep.ts
 *
 * Fast batch HTTP & console error audit across all 60 vehicle pages and 404 handler.
 *
 * Usage:
 *   npx tsx scripts/measure/sweep.ts [BASE_URL]
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.argv[2] || process.env.BASE_URL || 'http://localhost:3000';
const dataDir = path.resolve('src/data/vehicles');
const slugs = fs.readdirSync(dataDir).map((f) => f.replace('.json', ''));

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
  const headless = process.env.HEADLESS !== 'false';
  const browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless,
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  let bad = 0;

  for (const slug of [...slugs, 'no-such-car']) {
    const errs: string[] = [];
    const onErr = (e: Error) => errs.push(e.message.slice(0, 120));
    const onCon = (m: any) => {
      if (m.type() === 'error' && !/404|favicon/.test(m.text())) {
        errs.push(m.text().slice(0, 120));
      }
    };
    page.on('pageerror', onErr);
    page.on('console', onCon);

    const res = await page.goto(`${BASE}/car/${slug}`, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const h1 = await page.evaluate(() => document.querySelector('h1')?.textContent?.trim() ?? '');
    page.off('pageerror', onErr);
    page.off('console', onCon);

    const expected = slug === 'no-such-car' ? 404 : 200;
    if (res?.status() !== expected || errs.length) {
      bad++;
      console.log('FAIL', slug, res?.status(), errs.join(' | '));
    } else if (slug === 'no-such-car') {
      console.log('PASS 404 expected error page confirmed:', h1);
    }
  }

  console.log(`\nSweep completed: ${slugs.length} vehicle routes + 404 tested. Issues encountered: ${bad}`);
  await browser.close();
  process.exit(bad > 0 ? 1 : 0);
})();
