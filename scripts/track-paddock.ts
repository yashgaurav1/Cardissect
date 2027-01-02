/**
 * npx tsx scripts/track-paddock.ts <folder written by blender/scripts/build_paddock.py>
 * Compresses the paddock for the web: public/track/paddock.glb and the baked light in public/track/bays.webp.
 */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

async function main() {
  const from = process.argv[2];
  const to = path.resolve(__dirname, '..', 'public', 'track');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  await MeshoptEncoder.ready;
  const doc = await io.read(path.join(from, 'paddock.glb'));
  await doc.transform(prune({ keepAttributes: true }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  fs.writeFileSync(path.join(to, 'paddock.glb'), Buffer.from(await io.writeBinary(doc)));
  await sharp(path.join(from, 'bays.png')).webp({ quality: 80, effort: 6 }).toFile(path.join(to, 'bays.webp'));
  for (const f of ['paddock.glb', 'bays.webp']) console.log(f, Math.round(fs.statSync(path.join(to, f)).size / 1024), 'kB');
}

main().catch((e) => { console.error(e); process.exit(1); });
