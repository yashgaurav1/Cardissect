/**
 * npx tsx scripts/side-outlines.ts
 * Traces the side view of every car's own 3D body into src/data/sideOutlines.json, for the drawings on the specs,
 * compare and part-code pages. Run it again after scripts/blender-build.ts. Units: centimetres, x from the front axle
 * line's origin (the middle of the wheelbase) towards the tail, y up from the ground.
 */
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

type P = [number, number];
const CELL = 0.5; // cm
const [X0, Y0, NX, NY] = [-360, -10, 1440, 440];

/** Triangles seen from the side, filled into a grid. */
function fill(mask: Uint8Array, tri: P[]) {
  const g = tri.map(([x, y]) => [(x - X0) / CELL, (y - Y0) / CELL]);
  const y0 = Math.max(0, Math.ceil(Math.min(...g.map((p) => p[1])) - 0.5));
  const y1 = Math.min(NY - 1, Math.floor(Math.max(...g.map((p) => p[1])) + 0.5));
  for (let y = y0; y <= y1; y++) {
    const at: number[] = [];
    for (let i = 0; i < 3; i++) {
      const [a, b] = [g[i], g[(i + 1) % 3]];
      if ((a[1] <= y && b[1] >= y) || (b[1] <= y && a[1] >= y)) at.push(a[1] === b[1] ? a[0] : a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    if (at.length < 2) continue;
    for (let x = Math.max(0, Math.round(Math.min(...at))); x <= Math.min(NX - 1, Math.round(Math.max(...at))); x++) mask[y * NX + x] = 1;
  }
}

/** Small nicks closed, and no two cells left touching only at a corner (an outline could not tell which way to go there). */
function close(mask: Uint8Array): Uint8Array {
  const spread = (from: Uint8Array, want: number, r: number) => {
    const out = from.slice();
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      if (from[y * NX + x] !== want) continue;
      for (let j = Math.max(0, y - r); j <= Math.min(NY - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(NX - 1, x + r); i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r) out[j * NX + i] = want;
    }
    return out;
  };
  const out = spread(spread(mask, 1, 5), 0, 5);
  for (let again = true; again;) {
    again = false;
    for (let y = 0; y < NY - 1; y++) for (let x = 0; x < NX - 1; x++) {
      const k = y * NX + x;
      const [a, b, c, d] = [out[k], out[k + 1], out[k + NX], out[k + NX + 1]];
      if (a === d && b === c && a !== b) { out[k] = out[k + 1] = 1; again = true; }
    }
  }
  return out;
}

/** Closed outlines of the filled cells, outer ones only, longest first. */
function trace(mask: Uint8Array): P[][] {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < NX && y < NY && mask[y * NX + x] === 1;
  const next = new Map<number, number>();
  const key = (x: number, y: number) => y * (NX + 1) + x;
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) next.set(key(x, y), key(x + 1, y));
    if (!on(x + 1, y)) next.set(key(x + 1, y), key(x + 1, y + 1));
    if (!on(x, y + 1)) next.set(key(x + 1, y + 1), key(x, y + 1));
    if (!on(x - 1, y)) next.set(key(x, y + 1), key(x, y));
  }
  const loops: P[][] = [];
  while (next.size) {
    const start = next.keys().next().value as number;
    const loop: P[] = [];
    for (let k: number | undefined = start; k !== undefined && next.has(k);) {
      loop.push([(k % (NX + 1)) * CELL + X0 - CELL / 2, Math.floor(k / (NX + 1)) * CELL + Y0 - CELL / 2]);
      const to: number = next.get(k)!;
      next.delete(k);
      k = to;
    }
    loops.push(loop);
  }
  const area = (l: P[]) => l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + (x * v - u * y) / 2; }, 0);
  return loops.map((l) => ({ l, a: area(l) })).filter(({ a }) => a > 40).sort((p, q) => q.a - p.a).map(({ l }) => l);
}

/** Steps of the grid smoothed away, then only the points that matter kept. */
function tidy(loop: P[]): P[] {
  let pts = loop;
  for (let n = 0; n < 5; n++) pts = pts.map(([x, y], i) => { const [a, b] = [pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]]; return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4]; });
  const keep = (from: number, to: number): number[] => {
    const [a, b] = [pts[from], pts[to]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let [far, at] = [0, -1];
    for (let i = from + 1; i < to; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / len; if (d > far) [far, at] = [d, i]; }
    return far > 0.22 ? [...keep(from, at), at, ...keep(at, to)] : [];
  };
  const half = Math.floor(pts.length / 2);
  return [0, ...keep(0, half), half, ...keep(half, pts.length - 1)].map((i) => pts[i].map((v) => Math.round(v * 10) / 10) as P);
}

const LAYERS: [string, RegExp][] = [['body', /^(15-(?!64|65|76)|65-)|^Body(?!.*Mirror|.*Wiper)|^(Aero|Wing|RearWing)/], ['glass', /^15-(20|22)-|^Body(Windshield|DoorLWindow|.*Window)/], ['door', /^15-4\d-L-door|^BodyDoorLColor1$/]];

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const out: Record<string, Record<string, P[][]>> = {};
  for (const slug of fs.readdirSync('public/models').sort()) {
    const file = ['body.glb', 'model.glb'].map((f) => `public/models/${slug}/${f}`).find((f) => fs.existsSync(f));
    if (!file || !fs.existsSync(`src/data/vehicles/${slug}.json`)) continue;
    const doc = await io.read(file);
    const masks = LAYERS.map(() => new Uint8Array(NX * NY));
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh();
      const which = LAYERS.map(([, name], i) => (name.test(node.getName()) || name.test(node.getParentNode()?.getName() ?? '') ? i : -1)).filter((i) => i >= 0);
      if (!mesh || !which.length) continue;
      const m = node.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION')!;
        const idx = prim.getIndices();
        const v: number[] = [];
        const at = (i: number): P => { pos.getElement(i, v); return [(m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]) * 100, (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) * 100]; };
        const all = Array.from({ length: pos.getCount() }, (_, i) => at(i));
        const n = idx ? idx.getCount() : pos.getCount();
        for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => all[idx ? idx.getScalar(i + k) : i + k]); which.forEach((w) => fill(masks[w], t)); }
      }
    }
    const made = Object.fromEntries(LAYERS.map(([name], i) => [name, trace(close(masks[i])).slice(0, name === 'door' ? 1 : 4).map(tidy)]));
    if (!made.body.length) { console.log(`${slug}: no outline`); continue; }
    out[slug] = made;
  }
  const text = `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`;
  fs.writeFileSync('src/data/sideOutlines.json', text);
  console.log(`${Object.keys(out).length} outlines, ${Math.round(text.length / 1024)} kB`);
}
main();
