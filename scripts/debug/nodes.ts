// Dev-only: list authored GLB nodes with their original material names/colours.
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.addInitScript('window.__name = (f) => f;');
  await page.goto('http://localhost:3100/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  const r = await page.evaluate(async () => {
    const res = await fetch('/models/porsche-911-gt3-rs-992/model.glb');
    const buf = await res.arrayBuffer();
    const dv = new DataView(buf); const len = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
    const mats = json.materials.map((m: any) => `${m.name}:${(m.pbrMetallicRoughness?.baseColorFactor || []).map((x: number) => x.toFixed(2)).join('/')}`);
    return json.nodes.filter((n: any) => n.mesh !== undefined && n.name && !/^mesh_/.test(n.name)).map((n: any) => {
      const prims = json.meshes[n.mesh].primitives.map((p: any) => mats[p.material]).join(' | ');
      return `${n.name} -> ${prims}`;
    }).concat(json.nodes.filter((n: any) => n.children && n.name).map((n: any) => `[group] ${n.name} children=${n.children.map((c: number) => json.nodes[c].name).slice(0, 6).join(',')}`));
  });
  console.log(r.join('\n'));
  await browser.close();
})();
