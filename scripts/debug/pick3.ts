// Dev-only: hierarchy around the door hit, and who calls isolatePart on a double-click.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  console.log(await page.evaluate(() => {
    const s = (window as any).__cardissect.get(); const out: string[] = [];
    s.scene.traverse((o: any) => { if (/^BodyDoorRColor1/.test(o.name)) out.push(`${o.type} "${o.name}" parent="${o.parent?.name}" (${o.parent?.type}) children=${o.children.map((c: any) => c.name).slice(0, 5).join(',')}`); });
    return out.join('\n');
  }));
  await page.evaluate(() => {
    const st = (window as any).__cardissectStores.vehicle; const orig = st.getState().isolatePart; const sel = st.getState().selectPart;
    (window as any).__calls = [];
    st.setState({
      isolatePart: (id: string) => { (window as any).__calls.push('isolate ' + id + ' <- ' + (new Error().stack || '').split('\n').slice(2, 5).join(' | ')); orig(id); },
      selectPart: (id: string) => { (window as any).__calls.push('select ' + id + ' <- ' + (new Error().stack || '').split('\n').slice(2, 4).join(' | ')); sel(id); },
    });
  });
  await page.waitForTimeout(3000);
  const pt = await page.evaluate(() => {
    const s = (window as any).__cardissect.get(); const eng = s.scene.getObjectByName('BodyDoorRColor1'); let best: any = null, r = 0;
    eng.traverse((m: any) => { if (m.isMesh) { m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius > r) { r = m.geometry.boundingSphere.radius; best = m; } } });
    const c = best.geometry.boundingSphere.center.clone().applyMatrix4(best.matrixWorld).project(s.camera); const rc = s.gl.domElement.getBoundingClientRect();
    return { x: rc.left + (c.x + 1) / 2 * rc.width, y: rc.top + (1 - c.y) / 2 * rc.height };
  });
  await page.mouse.click(pt.x, pt.y);
  console.log('clicked at', JSON.stringify(pt));
  console.log(await page.evaluate(() => JSON.stringify((window as any).__cardissectStores.vehicle.getState().selectedPartId)));
  await page.waitForTimeout(800);
  console.log((await page.evaluate(() => (window as any).__calls)).join('\n'));
  await browser.close();
})();
