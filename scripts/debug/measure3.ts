// Dev-only: precise (per-vertex) world bounds of the loaded GLB and each tyre.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto(process.argv[2] || 'http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  const r = await page.evaluate(() => {
    const s = (window as any).__cardissect;
    let hood: any = null; s.scene.traverse((o: any) => { if (o.name === 'BodyHood') hood = o; });
    const V = hood.position.constructor;
    let root = hood; while (root.parent && root.parent.name !== 'Porsche_911_GT3_RS_Assembly' && root.parent.type !== 'Scene') root = root.parent;
    root.updateMatrixWorld(true);
    const box = (obj: any) => {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const v = new V();
      obj.traverse((o: any) => {
        if (!o.isMesh) return; const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { if (a[k] < mn[k]) mn[k] = a[k]; if (a[k] > mx[k]) mx[k] = a[k]; } }
      });
      return { mn: mn.map((x) => +x.toFixed(3)), mx: mx.map((x) => +x.toFixed(3)), c: mn.map((x, k) => +((x + mx[k]) / 2).toFixed(3)) };
    };
    const out: any = { all: box(root) };
    root.traverse((o: any) => { if (/^Wheel(Front|Rear)[LR](BrakeDisc|Rim)?$/.test(o.name)) out[o.name] = box(o); });
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
