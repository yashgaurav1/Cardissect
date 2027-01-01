/**
 * npx tsx scripts/home-plates.ts <folder with the rendered PNGs>
 * Turns the homepage's rendered plates (blender/scripts/render_layout.py and render_engines.py) into web pictures,
 * and writes src/data/benchParts.json: where each part lies on the bench, under the name the app gives it.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { buildFleetModel } from '../src/vehicles/fleet/fleetModel';

const ROOT = path.resolve(__dirname, '..');
const FROM = process.argv[2];
const OUT = path.join(ROOT, 'public', 'plates');
const SLUG = 'ferrari-f40';

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const sets: [string, number[]][] = [
    [`${SLUG}-wide`, [1600, 2880]], [`${SLUG}-tall`, [860, 1290]],
    ...['mclaren-f1', SLUG, 'porsche-959'].map((s): [string, number[]] => [`engine-${s}`, [700, 1100]]),
  ];
  for (const [name, widths] of sets) {
    for (const width of widths) {
      const picture = sharp(path.join(FROM, `${name}.png`)).resize({ width }).removeAlpha();
      const info = await picture.webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, `${name}-${width}.webp`));
      console.log(`${name}-${width}.webp ${Math.round(info.size / 1024)} kB`);
    }
  }
  const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/vehicles', `${SLUG}.json`), 'utf8'));
  const names = new Map(buildFleetModel(record).parts.map((p) => [p.genericId ?? p.id, p]));
  const marks = (shape: string) => (JSON.parse(fs.readFileSync(path.join(FROM, `${SLUG}-${shape}.json`), 'utf8')) as [string, number, number, number, number][])
    .map(([id, ...box]) => {
      const part = names.get(id);
      if (!part) throw new Error(`${id} has no name in the app`);
      return [part.id, part.name, ...box.map((v) => Math.round(v * 10000) / 10000)];
    });
  fs.writeFileSync(path.join(ROOT, 'src/data/benchParts.json'), JSON.stringify({ wide: marks('wide'), tall: marks('tall') }));
}

main().catch((e) => { console.error(e); process.exit(1); });
