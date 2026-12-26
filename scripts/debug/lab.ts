// Dev-only: open the lab page alone at three widths and report crashes/errors.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  for (const [w, h] of [[1440, 900], [1280, 720], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
    page.on('crash', () => errs.push('PAGE CRASHED'));
    await page.goto('http://localhost:3100/lab/model?slug=car-concept');
    await page.waitForTimeout(9000);
    const ok = await page.evaluate(() => document.querySelectorAll('canvas').length).catch(() => -1);
    console.log(`${w}x${h} canvases=${ok} errors=${errs.length ? errs.join(' | ') : 'none'}`);
    await page.close();
  }
  await browser.close();
})();
