/**
 * Full-page captures of the site's pages, desktop and phone.
 *   npx tsx scripts/page-sheet.ts --out=<dir> [--paths=/about,/garage] [--fold]   (--fold: first screen only)
 * Also reports any page wider than its screen.
 */
import fs from 'node:fs';
import path from 'node:path';
import { launchQaBrowser } from './acceptanceChecks';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const BASE = process.env.ACCEPTANCE_URL ?? 'http://localhost:3100';
const out = arg('out') ?? 'pages';
const paths = (arg('paths') ?? '/,/garage,/coding-system,/about,/car/ferrari-f40/specs').split(',');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await launchQaBrowser();
  await Promise.all([[1440, 900, 'desktop'], [390, 844, 'phone']].map(async ([w, h, name]) => {
    const page = await browser.newPage({ viewport: { width: w as number, height: h as number } });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const p of paths) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      await page.waitForTimeout(p === '/' || /^\/car\/[^/]+$/.test(p.split('?')[0]) ? 3500 : 400);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (wide > 0) console.log(`${name} ${p}: ${wide}px wider than the screen`);
      await page.screenshot({ path: path.join(out, `${p.replace(/[/?=&]+/g, '_').replace(/^_|_$/g, '') || 'home'}-${name}.png`), fullPage: !process.argv.includes('--fold') });
    }
    if (errors.length) console.log(name, 'page errors:', errors);
  }));
  await browser.close();
})();
