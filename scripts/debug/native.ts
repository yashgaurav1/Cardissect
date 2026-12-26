// Dev-only: per-vertex bounds of named nodes in the GLB's native frame.
import { chromium } from 'playwright';
const names = (process.argv[2] || 'BodyDoorLColor1,BodyDoorRColor1,BodyHood,InteriorSeatsColor1,InteriorFloor,BodyRearPanelsColor1').split(',');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  const r = await page.evaluate((names) => {
    const s = (window as any).__cardissect;
    let hood: any = null; s.scene.traverse((o: any) => { if (o.name === 'BodyHood') hood = o; });
    let root = hood; while (root.parent && root.parent.type !== 'Scene' && root.parent.type !== 'Group') root = root.parent;
    // root = the cloned GLB scene; its parent is the manifest-transform group
    const V = hood.position.constructor; const inv = root.matrixWorld.clone().invert();
    const out: any = { rootType: root.type, rootName: root.name };
    for (const n of names) {
      let node: any = null; root.traverse((o: any) => { if (o.name === n && !node) node = o; });
      if (!node) { out[n] = 'missing'; continue; }
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const v = new V();
      node.traverse((o: any) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], a[k]); mx[k] = Math.max(mx[k], a[k]); } } });
      out[n] = { parent: node.parent?.name || node.parent?.type, mn: mn.map((x) => +x.toFixed(3)), mx: mx.map((x) => +x.toFixed(3)) };
    }
    return out;
  }, names);
  console.log(JSON.stringify(r));
  await browser.close();
})();
