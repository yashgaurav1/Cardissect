/**
 * scripts/measure/nodes.ts
 *
 * Inspects the binary GLB directly via fetch and decodes authored node names,
 * hierarchies, and assigned materials.
 *
 * Usage:
 *   npx tsx scripts/measure/nodes.ts [URL]
 */
import { chromium } from 'playwright';

const URL = process.argv[2] || process.env.BASE_URL ? `${process.env.BASE_URL}/car/porsche-911-gt3-rs-992` : 'http://localhost:3000/car/porsche-911-gt3-rs-992';

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
  const headless = process.env.HEADLESS !== 'false';
  const browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless,
    args: ['--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(3000);

  const r = await page.evaluate(async () => {
    const res = await fetch('/models/porsche-911-gt3-rs-992/model.glb');
    const buf = await res.arrayBuffer();
    const dv = new DataView(buf);
    const len = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
    const mats = json.materials.map(
      (m: any) => `${m.name}:${(m.pbrMetallicRoughness?.baseColorFactor || []).map((x: number) => x.toFixed(2)).join('/')}`
    );
    const meshes = json.nodes
      .filter((n: any) => n.mesh !== undefined && n.name && !/^mesh_/.test(n.name))
      .map((n: any) => {
        const prims = json.meshes[n.mesh].primitives.map((p: any) => mats[p.material]).join(' | ');
        return `${n.name} -> ${prims}`;
      });
    const groups = json.nodes
      .filter((n: any) => n.children && n.name)
      .map((n: any) => `[group] ${n.name} children=${n.children.map((c: number) => json.nodes[c].name).slice(0, 6).join(',')}`);
    return [...meshes, ...groups];
  });

  console.log(r.join('\n'));
  await browser.close();
})();
