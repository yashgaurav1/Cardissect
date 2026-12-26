// Dev-only: load every /car/<slug> plus a 404 and report status and errors.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://localhost:3100';
const slugs = fs.readdirSync(path.resolve('src/data/vehicles')).map((f) => f.replace('.json', ''));
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  let bad = 0;
  for (const slug of [...slugs, 'no-such-car']) {
    const errs: string[] = [];
    const onErr = (e: Error) => errs.push(e.message.slice(0, 120));
    const onCon = (m: any) => { if (m.type() === 'error' && !/404|favicon/.test(m.text())) errs.push(m.text().slice(0, 120)); };
    page.on('pageerror', onErr); page.on('console', onCon);
    const res = await page.goto(`${BASE}/car/${slug}`, { waitUntil: 'load' });
    await page.waitForTimeout(400);
    const h1 = await page.evaluate(() => document.querySelector('h1')?.textContent?.trim() ?? '');
    const dash = await page.evaluate(() => (document.body.innerText.match(/—/g) || []).length);
    page.off('pageerror', onErr); page.off('console', onCon);
    const expected = slug === 'no-such-car' ? 404 : 200;
    if (res?.status() !== expected || errs.length) { bad++; console.log('BAD', slug, res?.status(), errs.join(' | ')); }
    else if (slug === 'no-such-car') console.log('404 ok:', h1);
  }
  console.log(`checked ${slugs.length} cars + 404; problems: ${bad}`);
  await browser.close();
})();
