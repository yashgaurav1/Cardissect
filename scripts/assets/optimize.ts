import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, reorder, meshopt, cloneDocument } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const slug = process.argv[2] || 'car-concept';
const ROOT = path.resolve(__dirname, '..', '..');

const inputDir = path.join(ROOT, 'assets-src', slug);
if (!fs.existsSync(inputDir)) {
  console.error(`Input directory not found: ${inputDir}`);
  process.exit(1);
}

const files = fs.readdirSync(inputDir);
const glbFile = files.find((f) => f.endsWith('.glb') || f.endsWith('.gltf'));
if (!glbFile) {
  console.error(`No GLB/glTF found in ${inputDir}`);
  process.exit(1);
}

const inputPath = path.join(inputDir, glbFile);
const outDir = path.join(ROOT, 'public', 'models', slug);
fs.mkdirSync(outDir, { recursive: true });

const outModelGlb = path.join(outDir, 'model.glb');
const outModelLowGlb = path.join(outDir, 'model.low.glb');

async function run() {
  console.log(`\n=== OPTIMIZING 3D MODEL: ${slug} ===\n`);
  console.log(`Input: ${path.relative(ROOT, inputPath)} (${(fs.statSync(inputPath).size / (1024 * 1024)).toFixed(2)} MB)`);

  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'meshopt.encoder': MeshoptEncoder,
      'meshopt.decoder': MeshoptDecoder,
    });
  const doc = await io.read(inputPath);

  // Measure initial triangle count
  function countTriangles(document: any): number {
    let count = 0;
    for (const mesh of document.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const ind = prim.getIndices();
        if (ind) {
          count += ind.getCount() / 3;
        } else {
          const pos = prim.getAttribute('POSITION');
          if (pos) count += pos.getCount() / 3;
        }
      }
    }
    return Math.round(count);
  }

  const initialTris = countTriangles(doc);
  console.log(`Initial Triangles: ${initialTris.toLocaleString()}`);

  // 1. Pipeline transformations: dedup, prune, weld
  console.log('Running clean pipeline (dedup, prune, weld)...');
  await doc.transform(
    dedup(),
    prune(),
    weld()
  );

  const postCleanTris = countTriangles(doc);
  console.log(`Post-clean Triangles: ${postCleanTris.toLocaleString()}`);

  // Reorder vertex cache and apply Meshopt compression
  try {
    await doc.transform(
      reorder({ encoder: MeshoptEncoder }),
      meshopt({ encoder: MeshoptEncoder })
    );
  } catch (e: any) {
    console.warn('Meshopt compression step warning:', e.message);
  }

  // Write full-quality model.glb
  console.log(`Writing full-quality model: ${path.relative(ROOT, outModelGlb)}...`);
  await io.write(outModelGlb, doc);
  const fullStats = fs.statSync(outModelGlb);
  const fullMB = fullStats.size / (1024 * 1024);
  console.log(`model.glb size: ${fullMB.toFixed(2)} MB (Budget: <= 12.00 MB)`);
  if (fullMB > 12.0) {
    console.error(`ERROR: model.glb exceeds 12 MB budget!`);
    process.exit(1);
  }

  // 2. Build low-tier model.low.glb (roughly 40% triangles)
  console.log('\nGenerating simplified model.low.glb (target ~40% triangle density)...');
  const lowDoc = cloneDocument(doc);

  try {
      await lowDoc.transform(
        simplify({
          simplifier: MeshoptSimplifier,
          ratio: 0.35,
          error: 0.005,
        }),
        reorder({ encoder: MeshoptEncoder }),
        meshopt({ encoder: MeshoptEncoder })
      );
    } catch (err: any) {
      console.warn(`Meshopt simplification warning: ${err.message}`);
    }

  const lowTris = countTriangles(lowDoc);
  console.log(`model.low.glb Triangles: ${lowTris.toLocaleString()} (${Math.round((lowTris / initialTris) * 100)}% of original)`);

  console.log(`Writing low-tier model: ${path.relative(ROOT, outModelLowGlb)}...`);
  await io.write(outModelLowGlb, lowDoc);
  const lowStats = fs.statSync(outModelLowGlb);
  const lowMB = lowStats.size / (1024 * 1024);
  console.log(`model.low.glb size: ${lowMB.toFixed(2)} MB (Budget: <= 5.00 MB)`);
  if (lowMB > 5.0) {
    console.error(`ERROR: model.low.glb exceeds 5 MB budget!`);
    process.exit(1);
  }

  console.log('\n[OPTIMIZATION COMPLETE] Both model.glb and model.low.glb successfully produced.\n');
}

run().catch((err) => {
  console.error('[OPTIMIZE ERROR]', err);
  process.exit(1);
});
