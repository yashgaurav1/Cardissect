import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';

const slug = process.argv[2] || 'car-concept';
const ROOT = path.resolve(__dirname, '..', '..');

// Find input file in assets-src/<slug>/
const inputDir = path.join(ROOT, 'assets-src', slug);
if (!fs.existsSync(inputDir)) {
  console.error(`Directory not found: ${inputDir}`);
  process.exit(1);
}

const files = fs.readdirSync(inputDir);
const glbFile = files.find((f) => f.endsWith('.glb') || f.endsWith('.gltf'));
if (!glbFile) {
  console.error(`No .glb or .gltf file found in ${inputDir}`);
  process.exit(1);
}

const inputPath = path.join(inputDir, glbFile);
console.log(`Inspecting ${inputPath}...`);

async function run() {
  const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);
  const doc = await io.read(inputPath);
  const root = doc.getRoot();

  let totalTriangles = 0;
  let totalVertices = 0;

  // Bounding box calculation
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  const meshDetails: Array<{
    name: string;
    triangles: number;
    vertices: number;
    materials: string[];
  }> = [];

  for (const mesh of root.listMeshes()) {
    let meshTris = 0;
    let meshVerts = 0;
    const matNames = new Set<string>();

    for (const prim of mesh.listPrimitives()) {
      const position = prim.getAttribute('POSITION');
      if (position) {
        const count = position.getCount();
        meshVerts += count;
        totalVertices += count;

        // Update bounds
        for (let i = 0; i < count; i++) {
          const el = position.getElement(i, [0, 0, 0]);
          if (el[0] < minX) minX = el[0];
          if (el[0] > maxX) maxX = el[0];
          if (el[1] < minY) minY = el[1];
          if (el[1] > maxY) maxY = el[1];
          if (el[2] < minZ) minZ = el[2];
          if (el[2] > maxZ) maxZ = el[2];
        }
      }

      const indices = prim.getIndices();
      if (indices) {
        meshTris += indices.getCount() / 3;
      } else if (position) {
        meshTris += position.getCount() / 3;
      }

      const mat = prim.getMaterial();
      if (mat) {
        matNames.add(mat.getName() || 'unnamed_material');
      }
    }

    totalTriangles += meshTris;
    meshDetails.push({
      name: mesh.getName() || 'unnamed_mesh',
      triangles: Math.round(meshTris),
      vertices: meshVerts,
      materials: Array.from(matNames),
    });
  }

  const lengthX = maxX - minX;
  const heightY = maxY - minY;
  const widthZ = maxZ - minZ;

  // Guess forward and up axes:
  // Typical cars are longest along longitudinal axis (Z or X), height along Y.
  const longestAxis = lengthX > widthZ ? 'X' : 'Z';
  const axisForward = longestAxis === 'Z' ? '-Z' : '-X';
  const axisUp = 'Y';

  // Guess node roles based on naming
  const classifiedNodes: {
    wheels: string[];
    doors: string[];
    glass: string[];
    lights: string[];
    brakes: string[];
    interior: string[];
    body: string[];
  } = {
    wheels: [],
    doors: [],
    glass: [],
    lights: [],
    brakes: [],
    interior: [],
    body: [],
  };

  const nodeTreeLines: string[] = [];
  function formatNode(node: any, depth = 0) {
    const name = node.getName() || `Node_${node.getIndex?.() ?? 'anon'}`;
    const indent = '  '.repeat(depth);
    const mesh = node.getMesh();
    const meshStr = mesh ? ` [Mesh: ${mesh.getName()}]` : '';
    nodeTreeLines.push(`${indent}- ${name}${meshStr}`);

    const lower = name.toLowerCase();
    if (lower.includes('wheel') || lower.includes('tire') || lower.includes('tyre') || lower.includes('rim')) {
      classifiedNodes.wheels.push(name);
    } else if (lower.includes('door')) {
      classifiedNodes.doors.push(name);
    } else if (lower.includes('glass') || lower.includes('windshield') || lower.includes('window')) {
      classifiedNodes.glass.push(name);
    } else if (lower.includes('light') || lower.includes('lamp') || lower.includes('headlight') || lower.includes('taillight')) {
      classifiedNodes.lights.push(name);
    } else if (lower.includes('brake') || lower.includes('caliper') || lower.includes('disc')) {
      classifiedNodes.brakes.push(name);
    } else if (lower.includes('interior') || lower.includes('seat') || lower.includes('dash') || lower.includes('cockpit')) {
      classifiedNodes.interior.push(name);
    } else if (lower.includes('body') || lower.includes('hood') || lower.includes('bonnet') || lower.includes('bumper') || lower.includes('fender')) {
      classifiedNodes.body.push(name);
    }

    for (const child of node.listChildren()) {
      formatNode(child, depth + 1);
    }
  }

  const scenes = root.listScenes();
  for (const scene of scenes) {
    nodeTreeLines.push(`### Scene: ${scene.getName() || 'DefaultScene'}`);
    for (const node of scene.listChildren()) {
      formatNode(node, 0);
    }
  }

  // Textures
  const textureDetails: Array<{ name: string; size: string; mimeType: string }> = [];
  for (const tex of root.listTextures()) {
    const img = tex.getImage();
    const mime = tex.getMimeType();
    const dims = tex.getSize();
    textureDetails.push({
      name: tex.getName() || 'unnamed_texture',
      size: dims ? `${dims[0]}x${dims[1]}` : `${img ? Math.round(img.byteLength / 1024) + ' KB' : 'unknown'}`,
      mimeType: mime || 'unknown',
    });
  }

  // Assemble Markdown Report
  const outDir = path.join(ROOT, 'docs', 'assets');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${slug}-inspect.md`);

  const md = `# Asset Inspection Report: ${slug}

- **Source File**: \`${path.relative(ROOT, inputPath)}\`
- **File Size**: ${(fs.statSync(inputPath).size / (1024 * 1024)).toFixed(2)} MB
- **Total Triangles**: ${totalTriangles.toLocaleString()}
- **Total Vertices**: ${totalVertices.toLocaleString()}
- **Meshes Count**: ${meshDetails.length}
- **Materials Count**: ${root.listMaterials().length}
- **Textures Count**: ${textureDetails.length}

## Bounding Box & Coordinate Axes
- **Min Bounds (m)**: \`[${minX.toFixed(3)}, ${minY.toFixed(3)}, ${minZ.toFixed(3)}]\`
- **Max Bounds (m)**: \`[${maxX.toFixed(3)}, ${maxY.toFixed(3)}, ${maxZ.toFixed(3)}]\`
- **Dimensions (m)**: Length ${Math.max(lengthX, widthZ).toFixed(3)}m, Width ${Math.min(lengthX, widthZ).toFixed(3)}m, Height ${heightY.toFixed(3)}m
- **Inferred Primary Forward Axis**: \`${axisForward}\`
- **Inferred Primary Up Axis**: \`${axisUp}\`

## Semantic Node Classification (Heuristic Guess)
- **Wheels & Tyres (${classifiedNodes.wheels.length})**: ${classifiedNodes.wheels.join(', ') || 'None identified'}
- **Doors & Closures (${classifiedNodes.doors.length})**: ${classifiedNodes.doors.join(', ') || 'None identified'}
- **Glazing / Glass (${classifiedNodes.glass.length})**: ${classifiedNodes.glass.join(', ') || 'None identified'}
- **Lighting Units (${classifiedNodes.lights.length})**: ${classifiedNodes.lights.join(', ') || 'None identified'}
- **Brakes & Discs (${classifiedNodes.brakes.length})**: ${classifiedNodes.brakes.join(', ') || 'None identified'}
- **Interior Assemblies (${classifiedNodes.interior.length})**: ${classifiedNodes.interior.join(', ') || 'None identified'}
- **Exterior Coachwork (${classifiedNodes.body.length})**: ${classifiedNodes.body.join(', ') || 'None identified'}

## Meshes & Primitives Summary
| Mesh Name | Triangles | Vertices | Materials |
|---|---|---|---|
${meshDetails.map((m) => `| \`${m.name}\` | ${m.triangles.toLocaleString()} | ${m.vertices.toLocaleString()} | ${m.materials.join(', ') || '—'} |`).join('\n')}

## Textures
| Texture Name | Dimensions / Size | MIME Type |
|---|---|---|
${textureDetails.length > 0 ? textureDetails.map((t) => `| \`${t.name}\` | ${t.size} | ${t.mimeType} |`).join('\n') : '| None | — | — |'}

## Node Tree Hierarchy
${nodeTreeLines.join('\n')}
`;

  fs.writeFileSync(outPath, md, 'utf-8');
  console.log(`\nSaved inspection report to: ${outPath}\n`);
  console.log(`Triangles: ${totalTriangles.toLocaleString()} | Bounding box: ${Math.max(lengthX, widthZ).toFixed(2)}m x ${Math.min(lengthX, widthZ).toFixed(2)}m x ${heightY.toFixed(2)}m`);
}

run().catch((err) => {
  console.error('[INSPECT ERROR]', err);
  process.exit(1);
});
