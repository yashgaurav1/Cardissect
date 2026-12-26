// Dev-only: list interactive elements without an accessible name, images without alt, and tab order.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  for (const route of ['/', '/car/porsche-911-gt3-rs-992', '/garage', '/about', '/car/bugatti-chiron-super-sport']) {
    await page.goto('http://localhost:3000' + route);
    await page.waitForTimeout(5000);
    const r = await page.evaluate(() => {
      const name = (el: Element) => (el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.getAttribute('title') || '').trim();
      const unnamed = [...document.querySelectorAll('button, a[href], input, select, [role=button]')].filter((e) => !name(e) && !(e as HTMLInputElement).labels?.length).map((e) => e.outerHTML.slice(0, 120));
      const lang = document.documentElement.lang;
      const h1 = document.querySelectorAll('h1').length;
      return { unnamed, lang, h1 };
    });
    const tabs: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      tabs.push(await page.evaluate(() => { const a = document.activeElement as HTMLElement; const cs = getComputedStyle(a); return `${a.tagName}:${(a.getAttribute('aria-label') || a.innerText || '').trim().slice(0, 22)}${cs.outlineStyle === 'none' && cs.boxShadow === 'none' ? ' [NO FOCUS RING]' : ''}`; }));
    }
    console.log(route, JSON.stringify({ ...r, tabs }, null, 1));
  }
  await browser.close();
})();
