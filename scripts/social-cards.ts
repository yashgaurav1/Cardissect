/**
 * Renders Open Graph cards (1200x630) from the live 3D model.
 * Needs a running server (npm run dev or npm run start). Usage: npx tsx scripts/social-cards.ts
 * Layout follows the Car Dissect brand kit link-preview template; colours are the site tokens.
 * Writes public/og/<slug>.png and public/og/default.png.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = path.resolve(__dirname, '..', 'public', 'og');

interface Card {
  file: string;
  kicker: string;
  titleRoman: string;
  titleItalic: string;
  sub: string;
  footLeft: string;
  state: Record<string, unknown>;
  camera: [number, number, number, number, number, number];
}

const CARDS: Card[] = [
  {
    file: 'porsche-911-gt3-rs-992.png',
    kicker: 'Workbench / stand-in model',
    titleRoman: 'Porsche',
    titleItalic: '911 GT3 RS',
    sub: 'Body shown is CarConcept (CC BY 4.0), not a Porsche. Engine, gearbox and chassis drawn from the 911 record.',
    footLeft: 'Flat-six · PDK · four levels of dissection',
    state: { dissectionLevel: 2, explodeAmount: 0.35 },
    camera: [9.6, 3.4, -10.6, 0, 0.5, 0.2],
  },
  {
    file: 'default.png',
    kicker: '01 / A closer look',
    titleRoman: 'Beauty,',
    titleItalic: 'dissected.',
    sub: 'Performance cars, taken apart layer by layer. 3D body shown is a stand-in (CarConcept, CC BY 4.0).',
    footLeft: 'The anatomy of extraordinary cars',
    state: { dissectionLevel: 1, explodeAmount: 0 },
    camera: [6.3, 1.6, -7.0, 0, 0.5, 0],
  },
];

function cardHtml(c: Card, img: string) {
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400&family=JetBrains+Mono:wght@400&display=block" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:1200px;height:630px;background:#0E0D0B;color:#F2EDE4;font-family:Inter,sans-serif;position:relative;overflow:hidden}
  .mono{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
  .serif{font-family:'Instrument Serif',serif;font-weight:400}
  .top{position:absolute;left:60px;right:60px;top:34px;height:62px;border-bottom:1px solid rgba(249,245,237,.14);display:flex;justify-content:space-between;align-items:center}
  .word{font-size:42px;line-height:1}
  .img{position:absolute;right:0;top:110px;width:700px;height:420px;background:url(${img}) center/cover no-repeat;-webkit-mask-image:radial-gradient(ellipse 58% 60% at 50% 52%,#000 55%,transparent 100%);mask-image:radial-gradient(ellipse 58% 60% at 50% 52%,#000 55%,transparent 100%)}
  .kicker{position:absolute;left:60px;top:146px;color:#B08D57}
  h1{position:absolute;left:60px;top:176px;font-size:96px;line-height:.95;width:520px}
  .sub{position:absolute;left:60px;top:402px;width:400px;font-size:17px;line-height:1.5;color:#8C867B}
  .foot{position:absolute;left:60px;right:60px;bottom:30px;height:36px;border-top:1px solid rgba(249,245,237,.14);display:flex;justify-content:space-between;align-items:flex-end;color:#F2EDE4}
  .tick{position:absolute;left:0;top:-1px;width:24px;height:1px;background:#B08D57}
</style></head><body>
  <div class="top"><span class="serif word">Car <i>Dissect</i></span><span class="mono" style="color:#8C867B">Interactive engineering reference</span></div>
  <div class="img"></div>
  <p class="mono kicker">${c.kicker}</p>
  <h1 class="serif">${c.titleRoman}<br><i>${c.titleItalic}</i></h1>
  <p class="sub">${c.sub}</p>
  <div class="foot"><span class="tick"></span><span class="mono">${c.footLeft}</span><span class="mono">Explore</span></div>
</body></html>`;
}

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  for (const c of CARDS) {
    await page.goto(`${BASE}/car/porsche-911-gt3-rs-992`);
    await page.waitForFunction(() => !!(window as any).__cardissectStores, null, { timeout: 60000 });
    await page.waitForTimeout(6000);
    await page.evaluate((st) => {
      const s = (window as any).__cardissectStores;
      s.vehicle.setState(st);
      s.ui.setState({ cameraPreset: 'three_quarter' });
      document.querySelectorAll<HTMLElement>('#main, a[href="#main"], .cd-callout').forEach((e) => (e.style.visibility = 'hidden'));
      const style = document.createElement('style');
      style.textContent = '.cd-callout{visibility:hidden!important}';
      document.head.appendChild(style);
      const wrap = document.querySelector('canvas')!.closest('.fixed') as HTMLElement;
      Object.assign(wrap.style, { top: '0px', bottom: '0px', left: '0px', right: '0px' });
    }, c.state);
    await page.waitForTimeout(800);
    await page.evaluate((cam) => (window as any).__cardissect.get().controls.setLookAt(...cam, false), c.camera);
    await page.waitForTimeout(3000);
    const shot = await page.screenshot({ clip: { x: 170, y: 150, width: 1100, height: 660 } });
    const img = `data:image/png;base64,${shot.toString('base64')}`;
    const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await card.setContent(cardHtml(c, img), { waitUntil: 'networkidle' });
    await card.evaluate(() => document.fonts.ready);
    await card.screenshot({ path: path.join(OUT, c.file) });
    await card.close();
    console.log('wrote', path.join('public', 'og', c.file));
  }
  await browser.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
