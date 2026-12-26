import { chromium } from 'playwright';
(async () => {
  for (const [label, url] of [['home', 'http://localhost:3100/'], ['workbench', 'http://localhost:3100/car/porsche-911-gt3-rs-992'], ['home again', 'http://localhost:3100/']]) {
    const b = await chromium.launch({ channel: 'msedge', headless: false });
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.addInitScript(() => { (window as any).__cardissect_qa = true; });
    const reqs: string[] = [];
    p.on('requestfinished', async (r) => { if (/glb|benchmarks|\.bin|worker/.test(r.url())) reqs.push(r.url().replace('http://localhost:3100', '')); });
    const t0 = Date.now();
    await p.goto(url);
    const ok = await p.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 120000 }).then(() => true).catch(() => false);
    const tier = await p.evaluate(() => (window as any).__cardissectStores?.ui.getState().qualityTier).catch(() => '?');
    console.log(label, ok ? `${((Date.now() - t0) / 1000).toFixed(1)} s` : 'TIMEOUT 120 s', 'tier', tier, '|', [...new Set(reqs)].join(' '));
    await b.close();
  }
})();
