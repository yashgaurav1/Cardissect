/**
 * npx tsx scripts/studio-photos.ts [slug …]
 * Photographs the real 3D models in the running app (npm run start:verify) for the homepage and the garage:
 *   public/photos/<slug>.webp              every car, front three-quarter, Outside
 *   public/photos/drive.webp               the 911 on the circuit
 * Run it again after scripts/blender-build.ts so that the pictures match the models.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { chromium, type Browser } from 'playwright';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';

const BASE = process.env.BASE_URL || 'http://localhost:3100';
const OUT = process.env.PHOTO_DIR || path.resolve(__dirname, '..', 'public', 'photos');
const HERO = 'porsche-911-gt3-rs-992';
const LANES = 4;
// Only the 3D view itself: no header, dock, labels or notices.
const ONLY_CANVAS = 'body *{visibility:hidden!important} canvas{visibility:visible!important}';

interface Shot { slug: string; level: number; file: string }

async function photograph(browser: Browser, { slug, level, file }: Shot) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  try {
    await page.addInitScript(() => { (window as unknown as Record<string, unknown>).__QA_MODE__ = true; });
    await page.goto(`${BASE}/car/${slug}?level=${level}&tier=high`, { waitUntil: 'load', timeout: 30_000 });
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
    await page.waitForTimeout(2200); // the camera and the parts settle
    await page.addStyleTag({ content: ONLY_CANVAS });
    const box = await page.locator('canvas').first().boundingBox();
    if (!box) throw new Error(`${slug}: no 3D view`);
    const width = Math.min(box.width, (box.height * 16) / 9) * (level === 0 ? 0.9 : 1); // the car fills the picture
    const shot = await page.screenshot({ clip: { x: box.x + (box.width - width) / 2 + (level === 0 ? width * 0.022 : 0), y: box.y + (box.height - (width * 9) / 16) / 2, width, height: (width * 9) / 16 } });
    const { channels } = await sharp(shot).stats();
    if (Math.max(...channels.map((c) => c.stdev)) < 4) throw new Error(`${slug}: the picture is empty`);
    await sharp(shot).resize(1200, 675).webp({ quality: 80 }).toFile(path.join(OUT, file));
  } finally {
    await page.close();
  }
}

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
  fs.mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2);
  const slugs = Object.keys(VEHICLE_REGISTRY).filter((s) => !wanted.length || wanted.includes(s));
  const shots: Shot[] = slugs.map((slug) => ({ slug, level: 0, file: `${slug}.webp` }));
  if (wanted.includes('about') || !wanted.length) shots.push({ slug: 'ferrari-f40', level: 1, file: 'about-body-off.webp' }, { slug: 'ferrari-f40', level: 3, file: 'about-parts.webp' });

  const args = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=metal'];
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
  const failed: string[] = [];
  await Promise.all(Array.from({ length: LANES }, async () => {
    for (let s = shots.shift(); s; s = shots.shift()) {
      const shot = s;
      await photograph(browser, shot).catch(() => photograph(browser, shot)).catch((e: Error) => failed.push(`${shot.file}: ${e.message}`));
    }
  }));
  if (slugs.includes(HERO)) await photographDrive(browser).catch((e: Error) => failed.push(`drive.webp: ${e.message}`));
  await browser.close();
  if (failed.length) throw new Error(`Pictures missing:\n${failed.join('\n')}`);
  console.log(`Photographed ${slugs.length} cars into ${OUT}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
