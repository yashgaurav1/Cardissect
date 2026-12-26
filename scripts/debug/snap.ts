import { chromium } from 'playwright';
const [url, out, w, h, wait] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: false });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(+(wait || 5000));
  await p.screenshot({ path: out, fullPage: process.env.FULL === '1' });
  const canvas = await p.evaluate(() => { const c = document.querySelector('canvas'); if (!c) return 'no canvas'; const r = c.getBoundingClientRect(); const top = document.elementsFromPoint(r.left + r.width * 0.7, r.top + r.height * 0.5).slice(0, 4).map((e) => e.tagName + '.' + String((e as HTMLElement).className).slice(0, 50) + ' bg=' + getComputedStyle(e).backgroundColor); return { rect: [r.x, r.y, r.width, r.height].map(Math.round), opacity: getComputedStyle(c).opacity, stack: top }; });
  console.log(JSON.stringify(canvas), errs.slice(0, 2));
  await b.close();
})();
