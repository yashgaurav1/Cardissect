/**
 * Contact sheets of the outside view, for looking at every car at once (gate G3).
 *   npx tsx scripts/contact-sheet.ts --out=<dir> [--cars=slug,slug] [--views=front,rear,side,top,inside] [--per=12] [--cols=4]
 * Needs a QA build on ACCEPTANCE_URL (npm run start:verify).
 */
import fs from 'node:fs';
import path from 'node:path';
import { launchQaBrowser } from './acceptanceChecks';

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = process.env.ACCEPTANCE_URL ?? 'http://localhost:3100';
const out = path.resolve(arg('out') ?? 'contact-sheets');
// Camera positions are set directly (nose is -Z), so a sheet never depends on the UI's preset state.
const VIEWS: Record<string, [number, number, number]> = { front: [4.6, 1.7, -5.3], rear: [4.4, 2.1, 5.4], side: [7.6, 1.0, 0], top: [0.01, 8.5, 0.6] };
const views = (arg('views') ?? 'front,rear').split(',');
const per = Number(arg('per') ?? 12);
const cols = Number(arg('cols') ?? 4);
const WORKERS = 3;
const all = fs.readdirSync(path.resolve(__dirname, '../src/data/vehicles')).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
const cars = arg('cars')?.split(',') ?? all;

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const browser = await launchQaBrowser();
  const shots: { label: string; data: string }[] = new Array(cars.length * views.length);
  let next = 0;
  const worker = async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    while (next < cars.length) {
      const ci = next++;
      const slug = cars[ci];
      await page.goto(`${BASE}/car/${slug}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (window as any).__cardissect_render_info?.calls > 5 && (window as any).__cardissect_controls, null, { timeout: 45000 });
      await page.waitForTimeout(slug === 'porsche-911-gt3-rs-992' ? 4000 : 700);
      for (let vi = 0; vi < views.length; vi++) {
        if (views[vi] === 'inside') await page.evaluate(() => (window as any).__cardissectStores.ui.getState().setCameraPreset('driver'));
        else await page.evaluate(([x, y, z]) => {
          const w = window as any;
          w.__cardissect_controls.setLookAt(x, y, z, 0, 0.55, 0, false);
          w.__cardissect_r3f.invalidate();
        }, VIEWS[views[vi]]);
        await page.waitForTimeout(views[vi] === 'inside' ? 2600 : 350); // the camera flies to the seat
        const buf = await page.screenshot({ clip: { x: 0, y: 56, width: 1200, height: 610 }, type: 'jpeg', quality: 85 });
        shots[ci * views.length + vi] = { label: `${slug} · ${views[vi]}`, data: buf.toString('base64') };
      }
    }
    await page.close();
  };
  await Promise.all(Array.from({ length: Math.min(WORKERS, cars.length) }, worker));

  const sheet = await browser.newPage({ viewport: { width: 1600, height: 100 } });
  for (let i = 0; i * per < shots.length; i++) {
    const cells = shots.slice(i * per, (i + 1) * per).map((s) => `<figure><img src="data:image/jpeg;base64,${s.data}"><figcaption>${s.label}</figcaption></figure>`).join('');
    await sheet.setContent(`<style>body{margin:0;display:grid;align-content:start;grid-template-columns:repeat(${cols},1fr);gap:4px;background:#1c1a17;font:13px sans-serif;color:#eee}figure{margin:0}img{width:100%;display:block}figcaption{padding:3px 6px}</style>${cells}`);
    await sheet.screenshot({ path: path.join(out, `sheet-${String(i + 1).padStart(2, '0')}.png`), fullPage: true });
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
