// Dev-only: end-to-end interaction checks on the workbench and landing.
import { chromium, Page } from 'playwright';
const BASE = process.argv[2] || 'http://localhost:3000';
const WB = BASE + '/car/porsche-911-gt3-rs-992';
const st = (p: Page) => p.evaluate(() => { const s = (window as any).__cardissectStores; const v = s.vehicle.getState(); const u = s.ui.getState(); const m = s.sim.getState(); return { level: v.dissectionLevel, explode: v.explodeAmount, sel: v.selectedPartId, iso: v.isolatedPartId, doors: v.closures.doors, preset: u.cameraPreset, playing: m.isPlaying, t: +m.timelineT.toFixed(3), rpm: m.telemetry.engineRPM }; });
// Screen position of a named object's bounds centre.
const screenOf = (p: Page, name: string) => p.evaluate((name) => {
  const s = (window as any).__cardissect.get(); let o = s.scene.getObjectByName(name.replace('largest:', '')); if (!o) return null;
  if (name.startsWith('largest:')) { let best: any = null, r = 0; o.traverse((m: any) => { if (m.isMesh) { m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius > r) { r = m.geometry.boundingSphere.radius; best = m; } } }); o = best; }
  const V = s.camera.position.constructor; const min = new V(1e9, 1e9, 1e9), max = new V(-1e9, -1e9, -1e9); const v = new V();
  o.updateMatrixWorld(true);
  o.traverse((m: any) => { if (!m.isMesh) return; const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i += 7) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); min.min(v); max.max(v); } });
  const c = min.add(max).multiplyScalar(0.5).project(s.camera); const r = s.gl.domElement.getBoundingClientRect();
  return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height };
}, name);
const wait = (p: Page, ms: number) => p.waitForTimeout(ms);
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  const log = (k: string, v: unknown) => console.log(k.padEnd(34), typeof v === 'string' ? v : JSON.stringify(v));
  await page.goto(WB);
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await wait(page, 3000);

  // 1. Click a door at L0
  let pt = await screenOf(page, 'BodyDoorRColor1');
  if (pt) { await page.mouse.click(pt.x, pt.y); await wait(page, 600); }
  log('L0 click right door ->', (await st(page)).sel);
  await page.keyboard.press('Escape'); await wait(page, 300);
  log('Esc ->', (await st(page)).sel);

  // 2. Memory across level toggles
  const mem = () => page.evaluate(() => { const i = (window as any).__cardissect.get().gl.info.memory; return { geo: i.geometries, tex: i.textures }; });
  const m0 = await mem();
  for (let i = 0; i < 6; i++) { await page.evaluate((l) => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: l }), i % 2 ? 0 : 1); await wait(page, 700); }
  await page.evaluate(() => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: 0 })); await wait(page, 700);
  log('GPU memory L0 -> 3x(L1,L0) ->', { before: m0, after: await mem() });

  // 3. L3 via keyboard shortcut and click through ghosted body
  await page.mouse.click(700, 140); // focus page (empty viewport)
  await page.keyboard.press('Escape');
  await page.keyboard.press('4'); await wait(page, 2500);
  log('key "4" ->', await st(page));
  const parts = ['largest:Engine_Flat6'];
  pt = await screenOf(page, parts[0]);
  if (pt) { await page.mouse.click(pt.x, pt.y); await wait(page, 600); }
  log('L3 click engine through body ->', (await st(page)).sel);
  if (pt) { await page.mouse.dblclick(pt.x, pt.y); await wait(page, 600); }
  log('L3 dblclick engine ->', { iso: (await st(page)).iso });
  await page.keyboard.press('Escape'); await wait(page, 300);
  log('Esc (isolation) ->', { iso: (await st(page)).iso, sel: (await st(page)).sel });

  // 4. Run playback drives rpm and crank
  const crank = () => page.evaluate(() => { const s = (window as any).__cardissect.get(); let a = 0; s.scene.traverse((o: any) => { if (o.name === 'Engine_Flat6') a = o.children.find((c: any) => c.children.some((g: any) => g.rotation && g.rotation.z !== 0))?.children[0]?.rotation.z ?? 0; }); return a; });
  const playBtn = page.getByRole('button', { name: /play run|play/i }).first();
  await playBtn.click().catch(() => {}); await wait(page, 2500);
  log('after Play 2.5 s ->', await st(page));
  await playBtn.click().catch(() => {});

  // 5. Doors via palette
  await page.keyboard.press('Control+k'); await wait(page, 400);
  await page.keyboard.type('door'); await wait(page, 400);
  const paletteText = await page.evaluate(() => (document.body.innerText.match(/\[[A-Z]+\][^\n]*door[^\n]*/i) || [''])[0]);
  log('palette "door" first match ->', paletteText || 'none');
  await page.keyboard.press('Enter'); await wait(page, 1200);
  log('after Enter ->', { doors: (await st(page)).doors });
  await page.keyboard.press('Escape');

  // 6. Explode slider from L0
  await page.evaluate(() => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: 0, explodeAmount: 0 })); await wait(page, 500);
  const slider = page.getByRole('slider', { name: /explode/i }).first();
  await slider.fill('0.8').catch(async () => { const b = await slider.boundingBox(); if (b) await page.mouse.click(b.x + b.width * 0.8, b.y + b.height / 2); });
  await wait(page, 800);
  log('explode slider to 0.8 at L0 ->', { level: (await st(page)).level, explode: (await st(page)).explode });

  // 7. Landing scroll chapters
  await page.goto(BASE + '/');
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await wait(page, 1500);
  const ids = ['chapter-0', 'chapter-1', 'chapter-2', 'chapter-3'];
  for (const id of ids) {
    const found = await page.evaluate((id) => { const el = document.getElementById(id); if (!el) return false; el.scrollIntoView({ block: 'center' }); return true; }, id);
    await wait(page, 1500);
    log(`landing ${id} ->`, found ? await st(page) : 'missing');
  }
  await page.evaluate(() => window.scrollTo(0, 0)); await wait(page, 1500);
  log('landing back to top ->', await st(page));
  await page.getByRole('link', { name: /launch 911/i }).click(); await wait(page, 4000);
  log('landing -> workbench state ->', { url: page.url(), ...(await st(page)) });

  log('console/page errors', errors.length ? errors : 'none');
  await browser.close();
})();
