// Dev-only: are generator meshes hit by a ray aimed at their own centre?
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForFunction(() => !!(window as any).__cardissect?.get?.().scene.getObjectByName('BodyHood'), null, { timeout: 90000 });
  await page.evaluate(() => (window as any).__cardissectStores.vehicle.setState({ dissectionLevel: 3 }));
  await page.waitForTimeout(3500);
  const r = await page.evaluate(() => {
    const s = (window as any).__cardissect.get(); const eng = s.scene.getObjectByName('Engine_Flat6');
    const meshes: any[] = []; eng.traverse((o: any) => o.isMesh && meshes.push(o));
    const out: string[] = [`engine meshes: ${meshes.length}`];
    const V = s.camera.position.constructor;
    for (const m of meshes.slice(0, 3)) {
      m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld);
      const dir = c.clone().sub(s.camera.position).normalize();
      s.raycaster.set(s.camera.position, dir);
      const direct = s.raycaster.intersectObject(m, false).length;
      const all = s.raycaster.intersectObject(s.scene, true);
      const idx = all.findIndex((h: any) => h.object === m);
      out.push(`mesh ${m.geometry.type} index=${!!m.geometry.index} bvh=${!!m.geometry.boundsTree} raycast=${m.raycast.name || 'anon'} directHits=${direct} rankInScene=${idx} of ${all.length}`);
    }
    return out;
  });
  console.log(r.join('\n'));
  await browser.close();
})();
