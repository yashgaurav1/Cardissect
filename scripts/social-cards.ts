/**
 * npx tsx scripts/social-cards.ts [slug …]
 * The pictures shown when a page is shared (1200x630): public/og/<slug>.jpg for every car and public/og/default.jpg.
 * Needs the app served (npm run start:verify): the cards borrow its fonts, and the studio pictures in public/.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { chromium, type Page } from 'playwright';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';

const BASE = process.env.BASE_URL || 'http://localhost:3100';
const OUT = path.resolve(__dirname, '..', 'public', 'og');

interface Card { file: string; roman: string; italic: string; picture: string; wide?: number }

function html({ roman, italic, picture, wide = 1010 }: Card) {
  const size = Math.max(roman.length, italic.length) > 20 ? 84 : 108;
  return `<div style="position:fixed;inset:0;z-index:999;background:#0E0D0B;color:#F2EDE4;overflow:hidden">
    <img src="${picture}" style="position:absolute;right:-70px;bottom:-64px;width:${wide}px;height:${Math.round((wide * 9) / 16)}px;max-width:none">
    <p class="font-serif" style="position:absolute;left:60px;top:44px;font-size:34px;line-height:1">Car <em>Dissect</em></p>
    <p class="font-serif" style="position:absolute;left:58px;top:112px;font-size:${size}px;line-height:.92;letter-spacing:-.02em">${roman}<br><em>${italic}</em></p>
  </div>`;
}

async function shoot(page: Page, card: Card) {
  await page.evaluate((h) => { document.body.innerHTML = h; }, html(card));
  await page.evaluate(async () => { await document.fonts.ready; await document.querySelector('img')!.decode(); });
  await sharp(await page.screenshot()).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(OUT, card.file));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2);
  const cards: Card[] = Object.entries(VEHICLE_REGISTRY as Record<string, { make: string; model: string }>)
    .filter(([slug]) => !wanted.length || wanted.includes(slug))
    .map(([slug, v]) => ({ file: `${slug}.jpg`, roman: v.make, italic: v.model, picture: `/photos/${slug}.webp` }));
  if (!wanted.length) cards.push({ file: 'default.jpg', roman: 'Sixty cars,', italic: 'taken apart', picture: '/film/l/050.webp', wide: 860 });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`${BASE}/about`, { waitUntil: 'load' });
    for (let c = cards.pop(); c; c = cards.pop()) await shoot(page, c);
  }));
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
