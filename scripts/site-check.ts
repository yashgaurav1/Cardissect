/**
 * Page check: follows every internal link from the main pages and opens each kind of page at desktop
 * and phone width, looking for errors, missing headings, unnamed controls and sideways scrolling.
 *   npx tsx scripts/site-check.ts        (needs a QA build on ACCEPTANCE_URL: npm run start:verify)
 */
import type { Browser } from 'playwright';
import { launchQaBrowser } from './acceptanceChecks';

const BASE = process.env.ACCEPTANCE_URL ?? 'http://localhost:3100';
const PAGES = ['/', '/garage', '/coding-system', '/about', '/car/ferrari-f40', '/car/ferrari-f40/specs', '/car/porsche-911-gt3-rs-992/specs'];
const problems: string[] = [];

async function open(browser: Browser, path: string, width: number, height: number): Promise<string[]> {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const where = `${path} @${width}`;
  await page.addInitScript('window.__name = (f) => f'); // tsx wraps functions in a helper the page lacks
  page.on('pageerror', (e) => problems.push(`${where}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${where}: console: ${m.text().slice(0, 160)}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${where}: ${r.status()} ${r.url()}`));
  await page.goto(BASE + path, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const found = await page.evaluate(() => {
    const shown = (e: Element) => (e as HTMLElement).getClientRects().length > 0;
    const named = (e: Element) => !!(e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent?.trim() || (e as HTMLInputElement).labels?.length || e.getAttribute('aria-labelledby'));
    return {
      headings: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      unnamed: Array.from(document.querySelectorAll('a,button,input,select')).filter((e) => shown(e) && !named(e)).map((e) => e.outerHTML.slice(0, 120)),
      links: Array.from(document.querySelectorAll('a[href^="/"]')).map((a) => a.getAttribute('href')!.split('#')[0]),
    };
  });
  if (found.headings !== 1) problems.push(`${where}: ${found.headings} h1 headings`);
  if (found.overflow > 0) problems.push(`${where}: scrolls sideways by ${found.overflow}px`);
  for (const u of found.unnamed) problems.push(`${where}: control without a name: ${u}`);
  await context.close();
  return found.links;
}

(async () => {
  const browser = await launchQaBrowser();
  const links = new Set<string>();
  for (const path of PAGES) {
    const both = await Promise.all([open(browser, path, 1440, 900), open(browser, path, 375, 812)]);
    both.flat().forEach((l) => links.add(l));
  }
  await browser.close();
  await Promise.all(Array.from(links).map(async (l) => {
    const status = (await fetch(BASE + l)).status;
    if (status >= 400) problems.push(`link ${l}: ${status}`);
  }));
  const unique = Array.from(new Set(problems));
  console.log(`${PAGES.length} pages at 2 sizes, ${links.size} internal links: ${unique.length ? `${unique.length} problems` : 'no problems'}`);
  unique.forEach((p) => console.log(`  - ${p}`));
  process.exit(unique.length ? 1 : 0);
})();
