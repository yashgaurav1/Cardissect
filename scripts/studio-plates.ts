/**
 * npx tsx scripts/studio-plates.ts <folder of render_cars.py pictures>
 * npx tsx scripts/studio-plates.ts <folder of render_film.py pictures> film
 * Turns the studio pictures into the site's: public/photos/<slug>.webp, <slug>-rear.webp and <slug>-side.webp.
 * Front and rear sink into the page's own ground at the edges, so no frame shows; side keeps its clear ground.
 * The film goes to public/film/l (wide windows) and public/film/s (phones).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [from, kind] = process.argv.slice(2);
const OUT = path.resolve(__dirname, '..', 'public', 'photos');
const GROUND = [14, 13, 11]; // --bg-base
const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

async function sink(file: string, to: { path: string; width: number; quality: number }[]) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < info.height; y++) {
    const v = y / (info.height - 1);
    for (let x = 0; x < info.width; x++) {
      const u = x / (info.width - 1);
const r = Math.hypot((u - 0.5) / 0.5, Math.max(0, v - 0.6) / 0.42); // the lit floor ends in a soft oval
      const keep = smooth(0, 0.06, u) * smooth(0, 0.06, 1 - u) * smooth(0, 0.06, v) * (1 - smooth(0.8, 1.04, r));
      const i = (y * info.width + x) * 3;
      for (let c = 0; c < 3; c++) data[i + c] = GROUND[c] + data[i + c] * keep * (1 - GROUND[c] / 255);
    }
  }
  for (const t of to) await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).resize(t.width, Math.round((t.width * 9) / 16)).webp({ quality: t.quality }).toFile(t.path);
}

async function film() {
  const out = path.resolve(OUT, '..', 'film');
  for (const size of ['l', 's']) fs.mkdirSync(path.join(out, size), { recursive: true });
  const frames = fs.readdirSync(from).filter((f) => /^\d{3}\.png$/.test(f));
  const lanes = Array.from({ length: 4 }, async () => {
    for (let f = frames.pop(); f; f = frames.pop()) {
      const name = f.replace('.png', '.webp');
      await sink(path.join(from, f), [{ path: path.join(out, 'l', name), width: 1600, quality: 70 }, { path: path.join(out, 's', name), width: 960, quality: 66 }]);
    }
  });
  await Promise.all(lanes);
  // Two of the same pictures stand on the page about the models
  for (const [frame, name] of [['064', 'about-body-off'], ['136', 'about-parts']]) {
    await sink(path.join(from, `${frame}.png`), [{ path: path.join(OUT, `${name}.webp`), width: 1200, quality: 80 }]);
  }
}

async function main() {
  if (kind === 'film') return film();
  const files = fs.readdirSync(from).filter((f) => /-(front|rear|side)\.png$/.test(f));
  for (const f of files) {
    const [, slug, view] = f.match(/^(.*)-(front|rear|side)\.png$/)!;
    const to = path.join(OUT, view === 'front' ? `${slug}.webp` : `${slug}-${view}.webp`);
    if (view === 'side') await sharp(path.join(from, f)).resize({ width: 1200 }).webp({ quality: 82, alphaQuality: 90 }).toFile(to);
    else await sink(path.join(from, f), [{ path: to, width: 1400, quality: 82 }]);
  }
  console.log(`${files.length} pictures`);
}

main().catch((e) => { console.error(e); process.exit(1); });
