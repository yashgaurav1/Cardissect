/**
 * npx tsx scripts/studio-scenes.ts <out folder> [slug …]
 * Saves each car exactly as the running app draws it when closed (npm run start:verify): <slug>.bin holds the triangles in
 * metres, <slug>.json says which finish each run of triangles wears. blender/scripts/render_cars.py photographs them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';

const BASE = process.env.BASE_URL || 'http://localhost:3100';
const [out, ...wanted] = process.argv.slice(2);
const LANES = 3;

/** Runs in the page. Plain text, because the build tool would otherwise add helpers the page does not have. */
const TAKE = `(() => {
  const root = window.__r3f.scene.getObjectByName('Vehicle_Assembly');
  root.updateWorldMatrix(true, true);
  const runs = [], chunks = [];
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const hex = (c) => (c ? c.toArray() : null);
  root.traverse((o) => {
    if (!o.isMesh || !shown(o) || !(o.layers.mask & 1)) return;
    const g = o.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), I = g.index;
    if (!P) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    // Most of a car is one batch of parts, each with a place, a colour and a stretch of the shared triangles
    const batch = !!o.isBatchedMesh, info = batch ? o._drawInfo || o._instanceInfo : null;
    const copies = batch ? info.length : o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < copies; k++) {
      const M = o.matrixWorld.clone();
      let tint = null, range = g.drawRange;
      if (batch) {
        if (!info[k].active || !info[k].visible) continue;
        const L = M.clone(); o.getMatrixAt(k, L); M.multiply(L);
        range = o.getGeometryRangeAt(o.getGeometryIdAt(k));
        if (o._colorsTexture) { const d = o._colorsTexture.image.data; tint = [d[k * 4], d[k * 4 + 1], d[k * 4 + 2]]; }
      } else if (o.isInstancedMesh) { const L = M.clone(); o.getMatrixAt(k, L); M.multiply(L); if (o.instanceColor) tint = [o.instanceColor.getX(k), o.instanceColor.getY(k), o.instanceColor.getZ(k)]; }
      const e = M.elements, flip = M.determinant() < 0;
      for (const gr of groups) {
        const m = mats[gr.materialIndex];
        if (!m || !m.visible || m.colorWrite === false || (m.transparent && m.opacity < 0.2 && !/Lens|Screen/.test(m.name))) continue; // ghosts of parts that stand elsewhere
        const all = I ? I.count : P.count;
        const from = Math.max(gr.start, range.start), to = Math.min(all, gr.start + gr.count, range.start + range.count);
        const n = Math.floor((to - from) / 3) * 3;
        if (n <= 0) continue;
        const a = new Float32Array(n * 9);
        for (let i = 0; i < n; i++) {
          const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
          const v = I ? I.getX(from + j) : from + j;
          const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
          a[i * 9] = e[0] * x + e[4] * y + e[8] * z + e[12]; a[i * 9 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; a[i * 9 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (N) { const q = N.getX(v), r = N.getY(v), s = N.getZ(v); a[i * 9 + 3] = e[0] * q + e[4] * r + e[8] * s; a[i * 9 + 4] = e[1] * q + e[5] * r + e[9] * s; a[i * 9 + 5] = e[2] * q + e[6] * r + e[10] * s; }
          a[i * 9 + 6] = C && m.vertexColors ? C.getX(v) : 1; a[i * 9 + 7] = C && m.vertexColors ? C.getY(v) : 1; a[i * 9 + 8] = C && m.vertexColors ? C.getZ(v) : 1;
        }
        chunks.push(new Uint8Array(a.buffer));
        runs.push({ name: o.name || (o.parent && o.parent.name) || '', count: n, type: m.type, mat: m.name, color: hex(m.color), tint, emissive: hex(m.emissive), glow: m.emissiveIntensity || 0,
          metal: m.metalness || 0, rough: m.roughness === undefined ? 1 : m.roughness, coat: m.clearcoat || 0, alpha: m.transparent ? m.opacity : 1, map: !!m.map, custom: m.onBeforeCompile && m.onBeforeCompile.toString().length > 30, key: m.customProgramCacheKey ? String(m.customProgramCacheKey()).slice(0, 60) : '' });
      }
    }
  });
  const size = chunks.reduce((s, c) => s + c.length, 0), whole = new Uint8Array(size);
  let at = 0; for (const c of chunks) { whole.set(c, at); at += c.length; }
  window.__taken = whole;
  return { runs, size };
})()`;
const PIECE = 12_000_000;

async function take(browser: Browser, slug: string) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
  try {
    await page.addInitScript('window.__QA_MODE__ = true');
    await page.goto(`${BASE}/car/${slug}?level=0&tier=high`, { waitUntil: 'load', timeout: 30_000 });
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
    await page.waitForTimeout(1800);
    const { runs, size } = (await page.evaluate(TAKE)) as { runs: unknown[]; size: number };
    if (!runs.length) throw new Error('nothing on screen');
    const parts: Buffer[] = [];
    for (let a = 0; a < size; a += PIECE) {
      parts.push(Buffer.from((await page.evaluate(`(() => { const u = window.__taken.subarray(${a}, ${Math.min(size, a + PIECE)}); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); })()`)) as string, 'base64'));
    }
    fs.writeFileSync(path.join(out, `${slug}.bin`), Buffer.concat(parts));
    fs.writeFileSync(path.join(out, `${slug}.json`), JSON.stringify(runs));
  } finally {
    await page.close();
  }
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const queue = Object.keys(VEHICLE_REGISTRY).filter((s) => !wanted.length || wanted.includes(s));
  const total = queue.length;
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=metal'] });
  const failed: string[] = [];
  await Promise.all(Array.from({ length: LANES }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      const slug = s;
      await take(browser, slug).catch(() => take(browser, slug)).catch((e: Error) => failed.push(`${slug}: ${e.message}`));
    }
  }));
  await browser.close();
  if (failed.length) throw new Error(failed.join('\n'));
  console.log(`Saved ${total} cars into ${out}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
