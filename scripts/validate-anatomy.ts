import fs from 'node:fs';
import path from 'node:path';
import {
  AnatomyTreeSchema,
  AnatomyNode,
  flattenAnatomyTree,
  countSelectableParts,
} from '../src/types/anatomy';

const ROOT = path.resolve(__dirname, '..');
const ANATOMY_PATH = path.join(
  ROOT,
  'src',
  'vehicles',
  'porsche-911-gt3-rs-992',
  'anatomy.json'
);

console.log('\n=== CARDISSECT ANATOMY TREE VALIDATOR ===\n');

if (!fs.existsSync(ANATOMY_PATH)) {
  console.error(`[FAIL] Anatomy file not found at: ${ANATOMY_PATH}`);
  process.exit(1);
}

let raw: unknown;
try {
  raw = JSON.parse(fs.readFileSync(ANATOMY_PATH, 'utf-8'));
} catch (err: any) {
  console.error(`[FAIL] JSON parse error in ${ANATOMY_PATH}: ${err.message}`);
  process.exit(1);
}

// 1. Schema Validation
const parsed = AnatomyTreeSchema.safeParse(raw);
if (!parsed.success) {
  console.error('[FAIL] Anatomy tree failed Zod schema validation:');
  console.error(parsed.error.format());
  process.exit(1);
}

const root = parsed.data;
const allNodes = flattenAnatomyTree(root);
let failed = false;

// 2. Uniqueness of Node IDs
const idSet = new Set<string>();
for (const node of allNodes) {
  if (idSet.has(node.id)) {
    console.error(`[FAIL] Duplicate node ID found: ${node.id}`);
    failed = true;
  }
  idSet.add(node.id);
}

// 3. Tree Reachability & Parent-Child Consistency
for (const node of allNodes) {
  if (node.id === root.id) {
    if (node.parentId !== null) {
      console.error(`[FAIL] Root node must have null parentId, got: ${node.parentId}`);
      failed = true;
    }
  } else {
    if (!node.parentId) {
      console.error(`[FAIL] Non-root node ${node.id} missing parentId`);
      failed = true;
    } else if (!idSet.has(node.parentId)) {
      console.error(`[FAIL] Node ${node.id} references non-existent parentId: ${node.parentId}`);
      failed = true;
    }
  }

  // 4. Geometry Check: Every 'none' geometry must have a valid reason
  if (node.geometry.source === 'none') {
    if (!node.geometry.reason || node.geometry.reason.trim() === '') {
      console.error(`[FAIL] Node ${node.id} has geometry source 'none' but lacks a reason`);
      failed = true;
    }
  }
}

// 5. Bounding box / exploded spacing check for sibling parts
function checkSiblingSpacing(parent: AnatomyNode) {
  if (!parent.children) return;
  const parts = parent.children.filter((c) => c.kind === 'part');
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const p1 = parts[i];
      const p2 = parts[j];
      if (Array.isArray(p1.explode.axis) && Array.isArray(p2.explode.axis)) {
        const pos1 = [
          p1.explode.axis[0] * p1.explode.distance,
          p1.explode.axis[1] * p1.explode.distance,
          p1.explode.axis[2] * p1.explode.distance,
        ];
        const pos2 = [
          p2.explode.axis[0] * p2.explode.distance,
          p2.explode.axis[1] * p2.explode.distance,
          p2.explode.axis[2] * p2.explode.distance,
        ];
        const dx = pos1[0] - pos2[0];
        const dy = pos1[1] - pos2[1];
        const dz = pos1[2] - pos2[2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        // If identical explode target for distinct sibling parts with non-zero explode
        if (dist === 0 && p1.explode.distance > 0 && p2.explode.distance > 0) {
          console.warn(`[WARN] Sibling parts ${p1.id} and ${p2.id} share identical explode vectors`);
        }
      }
    }
  }
  for (const child of parent.children) {
    checkSiblingSpacing(child);
  }
}
checkSiblingSpacing(root);

// 6. System Counts Breakdown
const systemStats: Record<string, { name: string; count: number }> = {};
if (root.children) {
  for (const sys of root.children) {
    if (sys.kind === 'system') {
      const parts = flattenAnatomyTree(sys).filter((n) => n.kind === 'part');
      systemStats[sys.systemCode] = {
        name: sys.name,
        count: parts.length,
      };
    }
  }
}

console.log('--------------------------------------------------------------------------');
console.log('| System Code | System Name                              | Parts Count   |');
console.log('--------------------------------------------------------------------------');
for (const [code, stat] of Object.entries(systemStats)) {
  const padCode = code.padEnd(11);
  const padName = stat.name.padEnd(40);
  const padCount = String(stat.count).padStart(11);
  console.log(`| ${padCode} | ${padName} | ${padCount}   |`);
}
console.log('--------------------------------------------------------------------------');

const totalSelectableParts = countSelectableParts(root);
console.log(`\nTOTAL SELECTABLE PARTS: ${totalSelectableParts}`);
console.log(`TARGET THRESHOLD:       ≥ 250 parts\n`);

if (totalSelectableParts < 250) {
  console.error(`[FAIL] Total selectable parts (${totalSelectableParts}) is below the required 250 threshold!`);
  failed = true;
} else {
  console.log(`[PASS] Part count meets and exceeds requirement (+${totalSelectableParts - 250} parts).`);
}

if (failed) {
  console.error('\n[VALIDATE ANATOMY FAILED] Please fix errors above.\n');
  process.exit(1);
} else {
  console.log('\n[VALIDATE ANATOMY PASSED] Anatomy tree is 100% valid, connected, and reachable.\n');
  process.exit(0);
}
