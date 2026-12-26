// Dev-only: per-mesh world minima and wheel bounds after the manifest transform.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto(process.argv[2] || 'http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  const r = await page.evaluate(() => {
    const s = (window as any).__cardissect;
    let hood: any = null; s.scene.traverse((o: any) => { if (o.name === 'BodyHood') hood = o; });
    const V = hood.position.constructor;
    let root = hood; while (root.parent && root.parent.type !== 'Scene') { if (root.parent.name === 'Porsche_911_GT3_RS_Assembly') break; root = root.parent; }
    root.updateMatrixWorld(true);
    const meshes: any[] = [];
    const all = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
    root.traverse((o: any) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox;
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        const v = new V(x, y, z).applyMatrix4(o.matrixWorld); const a = [v.x, v.y, v.z];
        for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], a[i]); mx[i] = Math.max(mx[i], a[i]); all.min[i] = Math.min(all.min[i], a[i]); all.max[i] = Math.max(all.max[i], a[i]); }
      }
      let p = o; while (p && (!p.name || p.name.startsWith("mesh_"))) p = p.parent; meshes.push({ n: (p ? p.name : "?") + "/" + o.name, mn: mn.map((v) => +v.toFixed(3)), mx: mx.map((v) => +v.toFixed(3)) });
    });
    meshes.sort((a, b) => a.mn[1] - b.mn[1]);
    const wheels = meshes.filter((m) => m.n.startsWith("Wheel"));
    return { root: root.name, all: { min: all.min.map((v) => +v.toFixed(3)), max: all.max.map((v) => +v.toFixed(3)) }, lowest: meshes.slice(0, 6), wheels, count: meshes.length };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
