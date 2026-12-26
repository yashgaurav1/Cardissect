import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(__dirname, '..');
const CANONICAL_SLUGS = [
  'porsche-911-gt3-rs-992',
  'aston-martin-dbx707',
  'bugatti-chiron-super-sport',
  'ferrari-laferrari',
  'rolls-royce-spectre',
  'lamborghini-miura-p400sv',
  'porsche-918-spyder',
  'mclaren-f1',
];

async function main() {
  const args = [
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ];
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args })
    .catch(() => chromium.launch({ headless: true, args }));
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    (window as any).__name = (fn: any) => fn;
    (window as any).__cardissect_qa = true;
    (window as any).__QA_MODE__ = true;
  });

  for (const slug of CANONICAL_SLUGS) {
    console.log(`\nCapturing inspector & isolated screenshots for ${slug}...`);
    const carPath = path.join(ROOT, 'src', 'data', 'vehicles', `${slug}.json`);
    const carData = JSON.parse(fs.readFileSync(carPath, 'utf-8'));
    
    // Pick a prime mechanical part (engine, brake, or gearbox)
    let primePartId = '';
    const walk = (nodes: any[]) => {
      for (const n of nodes) {
        if (!primePartId && (n.systemCode === '20' || n.systemCode === '30' || n.systemCode === '50' || n.systemCode === '25')) {
          primePartId = n.id;
        }
        if (n.children) walk(n.children);
      }
    };
    if (carData.partsTree) walk(carData.partsTree);
    if (!primePartId) primePartId = carData.partsTree?.[0]?.id || '';

    console.log(`  -> Selected prime part: ${primePartId}`);
    const outDir = path.join(ROOT, 'docs', 'qa', 'dissect', slug);
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    await page.goto(`http://localhost:3000/car/${slug}?level=3&part=${primePartId}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const r3f = (window as any).__r3f || (window as any).__cardissect;
      const scene = r3f?.scene;
      const stores = (window as any).__cardissectStores;
      return !!scene && !!stores?.vehicle?.getState;
    }, null, { timeout: 30000 });

    await page.evaluate((pid) => {
      const stores = (window as any).__cardissectStores;
      if (stores?.vehicle?.getState) {
        stores.vehicle.getState().selectPart(pid);
      }
    }, primePartId);
    await page.waitForTimeout(1200);

    const selPath = path.join(outDir, 'selected-part.png');
    await page.screenshot({ path: selPath });
    console.log(`  -> Saved ${selPath}`);

    // Isolate part
    await page.evaluate((pid) => {
      const stores = (window as any).__cardissectStores;
      if (stores?.vehicle?.getState) {
        stores.vehicle.getState().isolatePart(pid);
      }
    }, primePartId);
    await page.waitForTimeout(1000);

    const isoPath = path.join(outDir, 'isolated-part.png');
    await page.screenshot({ path: isoPath });
    console.log(`  -> Saved ${isoPath}`);
  }

  await browser.close();
  console.log('\nAll inspector and isolation screenshots captured successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
