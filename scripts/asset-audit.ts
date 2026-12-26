import fs from 'node:fs';
import path from 'node:path';

interface GlbStats {
  path: string;
  sizeKB: number;
  nodes: number;
  meshes: number;
  materials: number;
  textures: number;
  vertices: number;
  triangles: number;
  extensions: string[];
}

function inspectGlb(filePath: string, root: string): GlbStats {
  const buf = fs.readFileSync(filePath);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) {
    throw new Error(`Invalid GLB header in ${filePath}`);
  }
  const chunkLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + chunkLen).toString('utf8'));
  let triangles = 0;
  let vertices = 0;
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const idx = prim.indices !== undefined ? json.accessors?.[prim.indices]?.count : json.accessors?.[prim.attributes?.POSITION]?.count;
      triangles += Math.floor((idx ?? 0) / 3);
      vertices += json.accessors?.[prim.attributes?.POSITION]?.count ?? 0;
    }
  }
  return {
    path: path.relative(root, filePath),
    sizeKB: Math.round(buf.length / 1024),
    nodes: (json.nodes ?? []).length,
    meshes: (json.meshes ?? []).length,
    materials: (json.materials ?? []).length,
    textures: (json.textures ?? []).length,
    vertices,
    triangles,
    extensions: json.extensionsUsed ?? [],
  };
}

function collectGlbs(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectGlbs(full, out);
    else if (entry.name.endsWith('.glb')) out.push(full);
  }
  return out;
}

const ROOT = path.resolve(__dirname, '..');
const modelsDir = path.join(ROOT, 'public', 'models');
const glbs = collectGlbs(modelsDir).sort();
const rows = glbs.map((f) => inspectGlb(f, ROOT));

const totalKB = rows.reduce((s, r) => s + r.sizeKB, 0);
const totalTris = rows.reduce((s, r) => s + r.triangles, 0);
const totalMeshes = rows.reduce((s, r) => s + r.meshes, 0);

console.log('=== CARDISSECT ASSET QUALITY AUDIT ===');
console.table(rows.map((r) => ({
  file: r.path,
  KB: r.sizeKB,
  nodes: r.nodes,
  meshes: r.meshes,
  mats: r.materials,
  tex: r.textures,
  tris: r.triangles,
  meshopt: r.extensions.includes('EXT_meshopt_compression') ? 'yes' : 'no',
})));

const csgDir = path.join(modelsDir, 'porsche-911-gt3-rs-992', 'csg');
const csgFiles = fs.existsSync(csgDir) ? fs.readdirSync(csgDir).filter((f) => f.endsWith('.bin')).sort() : [];
let csgKB = 0;
for (const f of csgFiles) {
  const kb = Math.round(fs.statSync(path.join(csgDir, f)).size / 1024);
  csgKB += kb;
  console.log(`CSG binary: ${f} (${kb} KB)`);
}

console.log(`Totals across public/models: ${rows.length} GLBs, ${totalMeshes} meshes, ${totalTris.toLocaleString()} tris, ${(totalKB / 1024).toFixed(2)} MB (+ ${csgKB} KB precomputed CSG).`);
