// Dev-only: measures world-space bounds of the loaded GLB and wheel centres.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto(process.argv[2] || 'http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  const r = await page.evaluate(() => {
    const s = (window as any).__cardissect;
    let hood: any = null; s.scene.traverse((o: any) => { if (o.name === 'BodyHood') hood = o; });
    if (!hood) return 'no hood';
    let root = hood; while (root.parent && root.parent.type !== 'Scene' && !(root.parent.scale && root.parent.scale.x !== 1)) root = root.parent;
    root = root.parent; // the manifest-transformed group
    const Box3 = (window as any).__box3;
    const out: any = {};
    const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    root.updateMatrixWorld(true);
    root.traverse((o: any) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        const v = new (hood.position.constructor)(x, y, z).applyMatrix4(o.matrixWorld);
        const a = [v.x, v.y, v.z];
        for (let i = 0; i < 3; i++) { box.min[i] = Math.min(box.min[i], a[i]); box.max[i] = Math.max(box.max[i], a[i]); }
      }
    });
    out.root = { name: root.name, type: root.type, rot: [root.rotation.x, root.rotation.y, root.rotation.z], scale: root.scale.x };
    out.box = { min: box.min.map((v) => +v.toFixed(3)), max: box.max.map((v) => +v.toFixed(3)) };
    out.wheels = {} as any;
    root.traverse((o: any) => {
      if (/^Wheel(Front|Rear)[LR]$/.test(o.name)) {
        o.geometry?.computeBoundingBox?.();
        const c = new (hood.position.constructor)(); 
        if (o.geometry) { o.geometry.boundingBox.getCenter(c); c.applyMatrix4(o.matrixWorld); } else o.getWorldPosition(c);
        out.wheels[o.name] = [c.x, c.y, c.z].map((v: number) => +v.toFixed(3));
      }
    });
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
