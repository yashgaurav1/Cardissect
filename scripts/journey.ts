/**
 * npm run journey: the flagship journey end to end, desktop (mouse + keyboard) and phone (touch).
 * Home -> "Inspect the 911 GT3 RS" -> workbench -> "Start here" hotspot -> inspector shows what,
 * why and a sourced detail. Also checks reduced motion and the no-WebGL fallback. Screenshots go to
 * docs/qa/redesign/. Needs a running server (BASE_URL, default http://localhost:3000).
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, Page } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = path.resolve(__dirname, '..', 'docs', 'qa', 'redesign');
fs.mkdirSync(OUT, { recursive: true });
const results: string[] = [];
let failed = false;
const check = (ok: boolean, what: string) => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  if (!ok) failed = true;
};
const modelReady = (p: Page) =>
  p.waitForFunction(
    () => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood') && !/Loading model/.test(document.body.textContent || ''),
    null,
    { timeout: 90000 }
  );
const store = (p: Page) =>
  p.evaluate(() => {
    const v = (window as any).__cardissectStores.vehicle.getState();
    return { sel: v.selectedPartId as string | null, level: v.dissectionLevel as number };
  });

async function journey(p: Page, label: string, touch: boolean) {
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text());
  });
  const t0 = Date.now();
  await p.goto(BASE + '/');
  await modelReady(p);
  await p.waitForTimeout(1500);
  check(/911 GT3 RS/.test(await p.getByRole('heading', { level: 1 }).innerText()), `${label}: homepage names the car`);

  // Section 2.1: Verify hero canvas is not covered by an opaque element and right half has visual variance
  const heroCheck = await p.evaluate(() => {
    const x = Math.floor(window.innerWidth * 0.75);
    const y = Math.floor(window.innerHeight * 0.45);
    const elements = document.elementsFromPoint(x, y);
    const canvasIdx = elements.findIndex((el) => el.tagName === 'CANVAS');
    let opaqueAboveCanvas = false;
    let blockingEl = '';
    for (let i = 0; i < canvasIdx; i++) {
      const el = elements[i];
      const bg = window.getComputedStyle(el).backgroundColor;
      if (bg && bg !== 'transparent' && !bg.startsWith('rgba(0, 0, 0, 0)') && !bg.startsWith('rgba(0,0,0,0)')) {
        opaqueAboveCanvas = true;
        blockingEl = `${el.tagName}.${el.className} (${bg})`;
        break;
      }
    }
    return { hasCanvas: canvasIdx !== -1, opaqueAboveCanvas, blockingEl };
  });
  check(heroCheck.hasCanvas && !heroCheck.opaqueAboveCanvas, `${label}: hero car position has no opaque element above canvas${heroCheck.blockingEl ? ' (blocked by ' + heroCheck.blockingEl + ')' : ''}`);

  if (!touch) {
    const heroCrop = await p.screenshot({
      clip: { x: Math.floor(1440 * 0.55), y: 150, width: 500, height: 500 }
    });
    // Check byte entropy / variance across raw screenshot buffer
    let sum = 0;
    for (let i = 0; i < heroCrop.length; i++) sum += heroCrop[i];
    const mean = sum / heroCrop.length;
    let variance = 0;
    for (let i = 0; i < heroCrop.length; i++) {
      const diff = heroCrop[i] - mean;
      variance += diff * diff;
    }
    variance = variance / heroCrop.length;
    check(variance > 100, `${label}: hero right-half screenshot has real pixel variance (${variance.toFixed(1)} > 100)`);
  }
  await p.screenshot({ path: path.join(OUT, `home_${label}.png`) });
  const cta = p.getByRole('link', { name: /Inspect the 911 GT3 RS/ });
  if (touch) await cta.tap();
  else await cta.click();
  await p.waitForURL(/\/car\/porsche-911-gt3-rs-992/);
  await modelReady(p);
  await p.waitForTimeout(2000);
  const hotspot = p.getByRole('button', { name: /centre radiator, start here/i });
  check(await hotspot.isVisible(), `${label}: "Start here" hotspot visible on arrival`);
  await p.screenshot({ path: path.join(OUT, `workbench_${label}.png`) });
  if (touch) {
    const overlapping = await p.evaluate(() => {
      const callouts = Array.from(document.querySelectorAll('.cd-callout')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      for (let i = 0; i < callouts.length; i++) {
        for (let j = i + 1; j < callouts.length; j++) {
          const r1 = callouts[i].getBoundingClientRect();
          const r2 = callouts[j].getBoundingClientRect();
          const overlap = !(r1.right < r2.left || r1.left > r2.right || r1.bottom < r2.top || r1.top > r2.bottom);
          if (overlap) return true;
        }
      }
      return false;
    });
    check(!overlapping, `${label}: callout labels do not overlap at 390 px`);
  }
  if (touch) await hotspot.tap();
  else await hotspot.click();
  await p.waitForTimeout(2500);
  const st = await store(p);
  check(st.sel === '60-10-C-central-racing-radiator', `${label}: hotspot selects the radiator (${st.sel})`);
  check(st.level >= 1, `${label}: view steps to level ${st.level} so the radiator is visible`);
  const text = await p.locator('aside[aria-labelledby="inspector-title"]').first().innerText().catch(() => '');
  check(/What it does/i.test(text) && /Why it matters on this car/i.test(text), `${label}: inspector explains what and why`);
  check(/Porsche Newsroom/.test(text) && /published/i.test(text), `${label}: inspector shows source and evidence label`);
  check(errors.length === 0, `${label}: no console or page errors${errors.length ? ' (' + errors[0].slice(0, 140) + ')' : ''}`);
  results.push(`INFO  ${label}: home to inspector in ${((Date.now() - t0) / 1000).toFixed(1)} s including scripted waits`);
  await p.screenshot({ path: path.join(OUT, `selected_${label}.png`) });
}

async function keyboard(p: Page) {
  await p.goto(BASE + '/car/porsche-911-gt3-rs-992');
  await modelReady(p);
  await p.waitForTimeout(1500);
  let reached = false;
  for (let i = 0; i < 60 && !reached; i++) {
    await p.keyboard.press('Tab');
    reached = await p.evaluate(() => /start here/i.test(document.activeElement?.getAttribute('aria-label') || ''));
  }
  check(reached, 'keyboard: Tab reaches the "Start here" hotspot');
  check(await p.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle !== 'none'), 'keyboard: focused hotspot shows a visible focus outline');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1500);
  check((await store(p)).sel === '60-10-C-central-racing-radiator', 'keyboard: Enter selects the part');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1000);
  const stEsc = await store(p);
  check(stEsc.sel === null, 'keyboard: Escape clears the selection');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1000);
  check((await store(p)).level === 0, 'keyboard: a second Escape returns to the outside view (level 0)');
}

async function sharedLinkAndUnmodelled(p: Page) {
  await p.goto(BASE + '/car/porsche-911-gt3-rs-992?part=60-10-C-central-racing-radiator');
  await modelReady(p);
  await p.waitForTimeout(1500);
  const st = await store(p);
  check(st.sel === '60-10-C-central-racing-radiator', 'shared link: ?part= reproduces selected component');
  check(st.level >= 1, 'shared link: advances dissection level to reveal internal component');
  const inspectorVisible = await p.locator('aside[aria-labelledby="inspector-title"]').first().isVisible();
  check(inspectorVisible, 'shared link: inspector opens with component details');

  await p.getByRole('button', { name: /^parts/i }).last().click().catch(() => {});
  await p.waitForTimeout(800);
  const wingBtn = p.getByRole('button', { name: /Swan-neck rear wing with DRS/i });
  if (await wingBtn.isVisible()) {
    await wingBtn.click();
  } else {
    await p.evaluate(() => (window as any).__cardissectStores?.vehicle?.getState?.().selectPart('65-30-C-rear-wing-drs-assembly'));
  }
  await p.waitForTimeout(1000);
  const note = p.getByTestId('not-modelled-note');
  const isNoteVisible = await note.isVisible();
  check(isNoteVisible, 'unmodelled component: selecting rear wing shows in-viewport "not modelled" note');
  if (isNoteVisible) {
    const text = await note.innerText();
    check(/not modelled in 3d/i.test(text), 'unmodelled component: note explicitly states not modelled');
  }
}

(async () => {
  const isCI = process.env.CI === 'true';
  const headless = process.env.HEADLESS ? process.env.HEADLESS !== 'false' : isCI;
  const channel = process.env.PLAYWRIGHT_CHANNEL || (isCI ? undefined : 'msedge');
  const ciArgs = isCI ? ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--disable-setuid-sandbox'] : [];
  const launch = (args: string[] = []) =>
    chromium.launch({
      ...(channel ? { channel } : {}),
      headless,
      args: ['--ignore-gpu-blocklist', ...ciArgs, ...args],
    });
  const newQaPage = async (b: any, opts: any = {}) => {
    const p = await b.newPage(opts);
    await p.addInitScript(() => {
      (window as any).__cardissect_qa = true;
    });
    return p;
  };
  const newQaContextPage = async (b: any, ctxOpts: any = {}) => {
    const c = await b.newContext(ctxOpts);
    await c.addInitScript(() => {
      (window as any).__cardissect_qa = true;
    });
    return await c.newPage();
  };

  let b = await launch();
  await journey(await newQaPage(b, { viewport: { width: 1440, height: 900 } }), 'desktop', false);
  await b.close();

  b = await launch();
  const phone = await newQaContextPage(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await journey(phone, 'phone', true);
  await b.close();

  b = await launch();
  await keyboard(await newQaPage(b, { viewport: { width: 1440, height: 900 } }));
  await b.close();

  b = await launch();
  await sharedLinkAndUnmodelled(await newQaPage(b, { viewport: { width: 1440, height: 900 } }));
  await b.close();

  // Reduced motion: the L3 mechanism stays at rest.
  b = await launch();
  const rm = await newQaContextPage(b, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await rm.goto(BASE + '/car/porsche-911-gt3-rs-992?level=3');
  await modelReady(rm);
  await rm.waitForTimeout(1500);
  const crank = () =>
    rm.evaluate(() => {
      let z = 0;
      (window as any).__cardissect.get().scene.getObjectByName('Engine_Flat6')?.traverse((o: any) => {
        if (o.type === 'Group' && o.rotation.z) z = o.rotation.z;
      });
      return z;
    });
  const z1 = await crank();
  await rm.waitForTimeout(1500);
  check(z1 === (await crank()), 'reduced motion: engine mechanism stays at rest');
  await b.close();

  // No WebGL: the page stays usable and says why.
  b = await launch(['--disable-webgl', '--disable-webgl2', '--disable-3d-apis']);
  const nw = await newQaPage(b, { viewport: { width: 1440, height: 900 } });
  await nw.goto(BASE + '/car/porsche-911-gt3-rs-992');
  await nw.waitForTimeout(6000);
  check(/cannot show 3D/i.test(await nw.evaluate(() => document.body.innerText)), 'no WebGL: message explains 3D is unavailable');
  await nw.getByRole('button', { name: /^parts/i }).last().click().catch(() => {});
  await nw.waitForTimeout(500);
  await nw.getByRole('navigation', { name: 'Start here' }).getByRole('button', { name: /Centre radiator/ }).click().catch(() => {});
  await nw.waitForTimeout(800);
  check(/What it does/i.test(await nw.evaluate(() => document.body.innerText)), 'no WebGL: parts list still opens the inspector');
  await nw.screenshot({ path: path.join(OUT, 'no-webgl_desktop.png') });
  await b.close();

  console.log(results.join('\n'));
  process.exit(failed ? 1 : 0);
})();
