// Dev-only: list what a click at a named object's projected centre hits, nearest first.
import { chromium } from 'playwright';
const [name, level] = [process.argv[2] || 'BodyDoorRColor1', Number(process.argv[3] || 0)];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await page.evaluate((l) => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: l }), level);
  await page.waitForTimeout(3500);
  const r = await page.evaluate((name) => {
    const s = (window as any).__cardissect.get(); const o = s.scene.getObjectByName(name);
    const V = s.camera.position.constructor; const min = new V(1e9, 1e9, 1e9), max = new V(-1e9, -1e9, -1e9); const v = new V();
    o.traverse((m: any) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); min.min(v); max.max(v); } });
    const c = min.add(max).multiplyScalar(0.5).project(s.camera);
    s.raycaster.setFromCamera({ x: c.x, y: c.y }, s.camera);
    const hits = s.raycaster.intersectObject(s.scene, true).slice(0, 6);
    const owner = (m: any) => { let p = m; while (p && (!p.name || /^mesh_\d/.test(p.name))) p = p.parent; return p?.name; };
    return hits.map((h: any) => `${owner(h.object)} d=${h.distance.toFixed(2)} vis=${h.object.visible} mat=${(h.object.material?.type || '')}`);
  }, name);
  console.log(name, 'L' + level, '\n ' + r.join('\n '));
  await browser.close();
})();
