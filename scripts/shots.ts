/**
 * npm run shots -- <step>
 * Captures every route at 1440x900, 1280x720 and 390x844 into docs/qa/step-<step>/.
 * Fails on console errors, page errors and horizontal overflow.
 * 3D routes wait until the model is in the scene (not a fixed delay), so a blank capture is a real failure.
 * On the workbench it records renderer, fps over 3 s, first-load timings and transferred bytes, for the
 * default tier and for a low-end profile (?tier=low with 4x CPU throttling), to metrics.json.
 * Runs headed on the real GPU (set SHOTS_HEADLESS=1 to override). The 30 fps floor applies to any
 * hardware renderer; software renderers (SwiftShader, llvmpipe) are reported but not failed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, Page } from 'playwright';

const step = process.argv[2] || '0';
const outputDir = path.resolve(__dirname, '..', 'docs', 'qa', `step-${step}`);
fs.mkdirSync(outputDir, { recursive: true });
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const WB = '/car/porsche-911-gt3-rs-992';

const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '390x844', width: 390, height: 844 },
];

interface Route {
  name: string;
  path: string;
  has3D?: boolean;
  waitMs?: number;
  action?: (p: Page) => Promise<void>;
}

const ROUTES: Route[] = [
  { name: 'landing', path: '/', has3D: true },
  { name: 'workbench', path: WB, has3D: true },
  { name: 'workbench_L1', path: `${WB}?level=1`, has3D: true },
  { name: 'workbench_L2_exploded', path: `${WB}?level=2&explode=1`, has3D: true },
  { name: 'workbench_L3', path: `${WB}?level=3`, has3D: true },
  { name: 'workbench_selected_radiator', path: `${WB}?level=1&part=60-10-C-central-racing-radiator`, has3D: true },
  { name: 'workbench_section', path: `${WB}?level=1&section=1`, has3D: true },
  {
    name: 'workbench_palette',
    path: WB,
    has3D: true,
    action: async (p) => {
      await p.keyboard.press('Control+k');
      await p.waitForTimeout(500);
    },
  },
  { name: 'garage', path: '/garage' },
  { name: 'phantom_data_only', path: '/car/rolls-royce-phantom-viii' },
  { name: 'chiron_data_only', path: '/car/bugatti-chiron-super-sport' },
  { name: 'about', path: '/about' },
  { name: 'coding-system', path: '/coding-system' },
  { name: 'lab-model-404-in-production', path: '/lab/model?slug=car-concept' },
];

const IGNORED_CONSOLE = ['favicon', 'downloadable font', 'status of 404', 'React DevTools', '404 (Not Found)'];

async function waitForModel(page: Page) {
  // The model is in when BodyHood exists in the scene and the loading overlay is gone.
  await page.waitForFunction(
    () => {
      const s = (window as any).__cardissect;
      const hasModel = !!s?.get?.().scene.getObjectByName('BodyHood');
      const loading = /Loading model/.test(document.body.textContent || '');
      return hasModel && !loading;
    },
    null,
    { timeout: 45000 }
  );
  await page.waitForTimeout(1500); // camera easing settles
}

async function measure(page: Page) {
  return page.evaluate(`(async () => {
    let renderer = 'unknown';
    const gl = window.__cardissect?.get?.().gl?.getContext?.();
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    }
    const fps = await new Promise((resolve) => {
      let frames = 0; const start = performance.now();
      const tick = () => { frames++; const t = performance.now() - start; if (t >= 3000) resolve((frames / t) * 1000); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const res = performance.getEntriesByType('resource');
    let bytes = 0, modelBytes = 0, jsBytes = 0;
    for (const r of res) {
      const b = r.transferSize || r.encodedBodySize || 0;
      bytes += b;
      if (r.name.endsWith('.glb')) modelBytes += b;
      if (r.name.endsWith('.js')) jsBytes += b;
    }
    const nav = performance.getEntriesByType('navigation')[0];
    const rInfo = (window as any).__cardissect_render_info;
    return {
      renderer,
      averageFps: Math.round(fps * 10) / 10,
      drawCalls: rInfo ? rInfo.calls : null,
      triangles: rInfo ? rInfo.triangles : null,
      transferredMB: Math.round((bytes / 1048576) * 100) / 100,
      modelMB: Math.round((modelBytes / 1048576) * 100) / 100,
      jsMB: Math.round((jsBytes / 1048576) * 100) / 100,
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      tier: window.__cardissectStores?.ui.getState().qualityTier,
      lowPolyModel: window.__cardissectStores?.ui.getState().lowPolyModel,
    };
  })()`) as Promise<Record<string, unknown>>;
}

const isSoftware = (r: string) => /swiftshader|llvmpipe|software|basic render/i.test(r);

async function run() {
  console.log(`\n=== SHOTS (step ${step}) against ${BASE_URL} -> ${outputDir}\n`);
  try {
    await fetch(BASE_URL);
  } catch (e: any) {
    console.error(`[FATAL] Cannot reach ${BASE_URL}: ${e.message}`);
    process.exit(1);
  }
  const headless = process.env.SHOTS_HEADLESS === '1';
  const args = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];
  // A fresh browser per route: dozens of WebGL pages in one browser exhausted GPU resources
  // (a crash on the 40th page, and a 1.9 fps reading that was 56-60 fps in a fresh browser).
  const launch = () => chromium.launch({ channel: 'msedge', headless, args }).catch(() => chromium.launch({ headless, args }));

  let failed = false;
  const metrics: Record<string, unknown> = { step, timestamp: new Date().toISOString(), baseUrl: BASE_URL };

  for (const route of ROUTES) {
    const browser = await launch();
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
      await page.addInitScript(() => {
        (window as any).__cardissect_qa = true;
      });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`[page] ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' && !IGNORED_CONSOLE.some((s) => m.text().includes(s))) errors.push(`[console] ${m.text().slice(0, 300)}`);
      });
      const t0 = Date.now();
      try {
        await page.goto(BASE_URL + route.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (route.has3D) await waitForModel(page);
        else await page.waitForTimeout(route.waitMs ?? 1500);
      } catch (e: any) {
        errors.push(`[load] ${e.message.split('\n')[0]}`);
      }
      const modelVisibleMs = Date.now() - t0;
      if (route.action) await route.action(page);

      const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
      if (overflow > 1) errors.push(`[overflow] ${overflow}px wider than the viewport`);

      if (route.name === 'workbench' && vp.name === '1440x900') {
        await page.waitForTimeout(5000); // steady state: shaders compiled, camera settled
        const m = await measure(page);
        metrics.defaultTier = { ...m, navigationToModelVisibleMs: modelVisibleMs };
        console.log('default tier:', JSON.stringify(metrics.defaultTier));
        if (modelVisibleMs > 4000) errors.push(`[budget] model visible in ${modelVisibleMs} ms > 4000 ms budget`);
        if (!isSoftware(String(m.renderer)) && Number(m.averageFps) < 30) errors.push(`[fps] ${m.averageFps} fps < 30 on ${m.renderer}`);
      }

      const shot = path.join(outputDir, `${route.name}_${vp.name}.png`);
      await page.screenshot({ path: shot });
      const kb = Math.round(fs.statSync(shot).size / 1024);
      console.log(`${errors.length ? 'FAIL' : 'ok  '} ${route.name} ${vp.name} (${kb} KB)`);
      for (const e of errors) console.error(`     ${e}`);
      if (errors.length) failed = true;
      await page.close();
    }
    await browser.close();
  }

  // Low-end laptop profile: forced low tier and 4x CPU throttling, in its own browser.
  const fresh = await launch();
  {
    const page = await fresh.newPage({ viewport: { width: 1280, height: 720 } });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(`${BASE_URL}${WB}?tier=low`, { waitUntil: 'domcontentloaded' });
    await waitForModel(page);
    await page.waitForTimeout(5000);
    const m = await measure(page);
    metrics.lowEndProfile = { ...m, cpuThrottle: 4 };
    console.log('low-end profile:', JSON.stringify(metrics.lowEndProfile));
    if (!isSoftware(String(m.renderer)) && Number(m.averageFps) < 30) {
      console.error(`     [fps] low tier ${m.averageFps} fps < 30`);
      failed = true;
    }
    await page.screenshot({ path: path.join(outputDir, 'workbench_low_tier_cpu4x_1280x720.png') });
    await page.close();
  }

  fs.writeFileSync(path.join(outputDir, 'metrics.json'), JSON.stringify(metrics, null, 2));
  await fresh.close();
  console.log(failed ? '\n[SHOTS FAILED]\n' : '\n[SHOTS OK]\n');
  process.exit(failed ? 1 : 0);
}

run().catch((e) => {
  console.error('[FATAL]', e);
  process.exit(1);
});
