import { chromium } from 'playwright';
const [url, ...needles] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: false });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 1500); await p.waitForTimeout(600); }
  const text = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  console.log('final url', p.url(), 'chars', text.length);
  for (const n of needles) console.log((text.includes(n) ? 'FOUND  ' : 'absent ') + n);
  await b.close();
})();
