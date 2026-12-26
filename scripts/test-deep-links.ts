import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const TEST_LINKS = [
  {
    slug: 'porsche-911-gt3-rs-992',
    level: 3,
    partId: '20-10-C-boxer6-crankcase',
    expectedName: '4.0L Boxer Crankcase',
  },
  {
    slug: 'porsche-911-gt3-rs-992',
    level: 2,
    partId: '40-10-FL-aero-double-wishbone-lower',
    expectedName: 'Front Aero Double Wishbone',
  },
  {
    slug: 'aston-martin-dbx707',
    level: 3,
    partId: '35-10-C-quad-exhaust-system',
    expectedName: 'Quad Tailpipe Active Exhaust System',
  },
  {
    slug: 'ferrari-laferrari',
    level: 3,
    partId: '20-10-C-laferrari-v12-engine',
    expectedName: '6.3L Naturally Aspirated 65° V12 Engine',
  },
  {
    slug: 'mclaren-f1',
    level: 3,
    partId: '20-10-C-bmw-s70-2-v12-engine',
    expectedName: 'BMW Motorsport 6.1L 60-Degree S70/2 V12 Engine',
  },
];

async function run() {
  console.log('=== RUNNING DEEP LINK PRESERVATION TEST (5 DEEP LINKS) ===\n');
  const args = [
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ];
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args,
  }).catch(() => chromium.launch({ headless: true, args }));

  let allPassed = true;

  for (let i = 0; i < TEST_LINKS.length; i++) {
    const t = TEST_LINKS[i];
    const targetUrl = `${BASE_URL}/car/${t.slug}?level=${t.level}&part=${t.partId}`;
    console.log(`[Link ${i + 1}/5] Opening: ${targetUrl}`);

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      (window as any).__name = (fn: any) => fn;
      (window as any).__cardissect_qa = true;
      (window as any).__QA_MODE__ = true;
    });

    try {
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const stores = (window as any).__cardissectStores;
        return !!stores?.vehicle?.getState && !/Loading model/i.test(document.body.textContent || '');
      }, null, { timeout: 25000 });
      await page.waitForTimeout(1000);

      const state = await page.evaluate(() => {
        const stores = (window as any).__cardissectStores;
        const vState = stores?.vehicle?.getState?.();
        return {
          currentUrl: window.location.href,
          dissectionLevel: vState?.dissectionLevel,
          selectedPartId: vState?.selectedPartId,
          bodyText: document.body.innerText || '',
        };
      });

      const levelMatch = state.dissectionLevel === t.level;
      const partMatch = state.selectedPartId === t.partId;
      const urlHasPart = state.currentUrl.includes(t.partId);
      const inspectorHasPart = state.bodyText.toLowerCase().includes(t.expectedName.toLowerCase()) || state.bodyText.includes(t.partId);

      if (levelMatch && partMatch && urlHasPart && inspectorHasPart) {
        console.log(`  [PASS] Level ${state.dissectionLevel}, Part ${state.selectedPartId}, Inspector verified: "${t.expectedName}"`);
      } else {
        allPassed = false;
        console.error(`  [FAIL] State: level=${state.dissectionLevel}, selectedPartId=${state.selectedPartId}`);
        if (!levelMatch) console.error(`    Level mismatch: expected ${t.level}, got ${state.dissectionLevel}`);
        if (!partMatch) console.error(`    Part mismatch: expected ${t.partId}, got ${state.selectedPartId}`);
        if (!urlHasPart) console.error(`    URL lost query param: current URL is ${state.currentUrl}`);
        if (!inspectorHasPart) console.error(`    Inspector missing expected text "${t.expectedName}". Body snippet: ${state.bodyText.slice(0, 300).replace(/\n/g, ' ')}`);
      }
    } catch (e: any) {
      allPassed = false;
      console.error(`  [ERROR] ${e.message}`);
    } finally {
      await context.close();
    }
  }

  await browser.close();

  if (allPassed) {
    console.log('\n[PASS] All 5 deep link tests passed cleanly in production!\n');
    process.exit(0);
  } else {
    console.error('\n[FAIL] One or more deep link tests failed.\n');
    process.exit(1);
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
