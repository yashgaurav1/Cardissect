/**
 * npx tsx scripts/studio-photos.ts
 * Photographs the 911 on the circuit in the running app (npm run start:verify) into public/photos/drive.webp.
 * The studio pictures of the cars are ray traced: blender/scripts/render_cars.py, then scripts/studio-plates.ts.
 */
import path from 'node:path';
import sharp from 'sharp';
import { chromium, type Browser } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3100';
const OUT = process.env.PHOTO_DIR || path.resolve(__dirname, '..', 'public', 'photos');
const HERO = 'porsche-911-gt3-rs-992';
// Only the 3D view itself: no header, dock, labels or notices.
const ONLY_CANVAS = 'body *{visibility:hidden!important} canvas{visibility:visible!important}';

/** The 911 at speed on the circuit, for the homepage. */
async function photographDrive(browser: Browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.5 });
  await page.goto(`${BASE}/drive/${HERO}?tier=high`, { waitUntil: 'load', timeout: 30_000 });
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  await page.click('[data-start]:not([disabled])', { timeout: 30_000 });
  await page.keyboard.down('w');
  await page.waitForTimeout(6500);
  await page.addStyleTag({ content: ONLY_CANVAS });
  // The car stands right of the middle, clear of the words on the homepage.
  await sharp(await page.screenshot({ clip: { x: 60, y: 130, width: 1200, height: 675 } })).webp({ quality: 78 }).toFile(path.join(OUT, 'drive.webp'));
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=metal'] });
  await photographDrive(browser).finally(() => browser.close());
}

main().catch((e) => { console.error(e); process.exit(1); });
