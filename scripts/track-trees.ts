/**
 * npx tsx scripts/track-trees.ts <folder with the PNGs from blender/scripts/build_foliage.py>
 * Packs the four trees into public/track/trees.webp, two by two. Leaf colour is spread into the clear ground around
 * each leaf, or the trees would wear a dark outline when seen small.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const TILE = 768;
const NAMES = ['tree-broad-1', 'tree-broad-2', 'tree-fir-1', 'tree-fir-2'];

async function spread(file: string): Promise<Buffer> {
  const { data } = await sharp(file).resize(TILE, TILE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const colour = new Float32Array(TILE * TILE * 4);
  for (let i = 0; i < TILE * TILE; i++) {
    const a = data[i * 4 + 3] / 255;
    for (let k = 0; k < 3; k++) colour[i * 4 + k] = data[i * 4 + k] * a;
    colour[i * 4 + 3] = a;
  }
  // Averages of ever larger blocks fill what the finer ones leave empty
  const levels = [{ n: TILE, c: colour }];
  while (levels[levels.length - 1].n > 3) {
    const { n, c } = levels[levels.length - 1];
    const m = n >> 1;
    const half = new Float32Array(m * m * 4);
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let k = 0; k < 4; k++) half[(y * m + x) * 4 + k] = c[(2 * y * n + 2 * x) * 4 + k] + c[(2 * y * n + 2 * x + 1) * 4 + k] + c[((2 * y + 1) * n + 2 * x) * 4 + k] + c[((2 * y + 1) * n + 2 * x + 1) * 4 + k];
    levels.push({ n: m, c: half });
  }
  const out = Buffer.alloc(TILE * TILE * 4);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const i = (y * TILE + x) * 4;
    for (const { n, c } of levels) {
      const shift = TILE / n;
      const j = (Math.min(n - 1, Math.floor(y / shift)) * n + Math.min(n - 1, Math.floor(x / shift))) * 4;
      if (c[j + 3] < 0.02) continue;
      for (let k = 0; k < 3; k++) out[i + k] = Math.min(255, c[j + k] / c[j + 3]);
      break;
    }
    out[i + 3] = data[i + 3];
  }
  return out;
}

async function main() {
  const tiles = await Promise.all(NAMES.map((n) => spread(path.join(process.argv[2], `${n}.png`))));
  const file = path.resolve(__dirname, '..', 'public', 'track', 'trees.webp');
  // Row by row: compositing would throw away the colour under the clear ground
  const sheet = Buffer.alloc(TILE * TILE * 16);
  tiles.forEach((tile, i) => {
    for (let y = 0; y < TILE; y++) tile.copy(sheet, ((Math.floor(i / 2) * TILE + y) * TILE * 2 + (i % 2) * TILE) * 4, y * TILE * 4, (y + 1) * TILE * 4);
  });
  await sharp(sheet, { raw: { width: TILE * 2, height: TILE * 2, channels: 4 } }).webp({ quality: 78, alphaQuality: 85, exact: true, effort: 6 }).toFile(file);
  console.log(`trees.webp ${Math.round(fs.statSync(file).size / 1024)} kB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
