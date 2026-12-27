import * as THREE from 'three';
import { getEncyclopediaEntry } from '../data/componentEncyclopedia';

export interface SystemIndexEntry {
  id: string;
  name: string;
  systemCode: string;
  parentId: string | null;
  batchId?: number;
  bbox: { min: [number, number, number]; max: [number, number, number] };
  centroid: [number, number, number];
  explode: { axis: [number, number, number]; distance: number; order: number };
  isKinematic: boolean;
}

/** Builds a Set of part IDs mechanically related to `selectedPartId` for 3D dependency highlighting. */
export function buildDependencySet(
  selectedPartId: string | null,
  allIds: string[],
  indexData: Record<string, SystemIndexEntry> | null
): Set<string> {
  const out = new Set<string>();
  if (!selectedPartId) return out;
  const selName = indexData?.[selectedPartId]?.name ?? selectedPartId;
  const selSys = selectedPartId.slice(0, 2);
  const entry = getEncyclopediaEntry(selName, selSys);
  if (!entry) return out;
  for (const rel of entry.related) {
    for (const id of allIds) {
      if (id === selectedPartId) continue;
      if (id.slice(0, 2) !== rel.code) continue;
      const hay = `${id} ${indexData?.[id]?.name ?? ''}`.toLowerCase();
      if (!rel.keyword || hay.includes(rel.keyword.toLowerCase())) {
        out.add(id);
      }
    }
  }
  return out;
}

/** Disposes a BatchedMesh and its material cleanly to prevent WebGL leaks on vehicle switch/unmount. */
export function disposeBatchedMesh(bm: THREE.BatchedMesh | null | undefined) {
  if (!bm) return;
  const mat = bm.material;
  if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
  else mat?.dispose();
  bm.dispose();
}

/** Computes world-space explode offset for a 911 anatomy index entry, staggered cleanly by assembly order. */
export function computeExplodeOffset(
  entry: SystemIndexEntry | undefined,
  id: string,
  explodeAmount: number,
  mirrorLeftX = false
): [number, number, number] {
  if (!entry?.explode || explodeAmount <= 0) return [0, 0, 0];
  const ex = entry.explode;
  const isLeft = mirrorLeftX && /-(FL|RL|L)-/.test(id);
  const axisX = isLeft && ex.axis[0] > 0 ? -ex.axis[0] : ex.axis[0];
  const local = THREE.MathUtils.clamp(explodeAmount * 1.65 - (ex.order ?? 0) * 0.12, 0, 1);
  const eased = 1 - Math.pow(1 - local, 3);
  const dist = ex.distance * eased;
  return [axisX * dist, ex.axis[1] * dist, ex.axis[2] * dist];
}

/**
 * Shared styling & visibility updater for 911 reference BatchedMesh systems:
 * respects hiddenPartIds, isolatedPartId, wireframe inspectionMode, casing see-through in Moving,
 * and keeps mechanically connected dependencies solid while unrelated parts dim softly.
 */
export function applyBatchedVisibilityAndStyle(opts: {
  bm: THREE.BatchedMesh | null;
  toBatch: Record<string, number>;
  colorOf: (id: string) => THREE.Color;
  selectedPartId: string | null;
  hoveredPartId: string | null;
  isolatedPartId: string | null;
  hiddenPartIds: string[];
  relatedSet: Set<string>;
  selectedColor: THREE.Color;
  hoverColor: THREE.Color;
  wireframe: boolean;
  isDimmedByLevel?: (id: string) => boolean;
  matches?: (id: string, target: string | null) => boolean;
}) {
  const {
    bm, toBatch, colorOf, selectedPartId, hoveredPartId, isolatedPartId,
    hiddenPartIds, relatedSet, selectedColor, hoverColor, wireframe, isDimmedByLevel, matches,
  } = opts;
  if (!bm) return;
  const match = matches ?? ((id: string, target: string | null) => !!target && id === target);
  const hiddenSet = new Set(hiddenPartIds);
  const mat = bm.material as THREE.MeshStandardMaterial;

  let anyDimmed = false;
  for (const id of Object.keys(toBatch)) {
    const isSel = match(id, selectedPartId);
    const isRel = relatedSet.has(id);
    if ((selectedPartId && !isolatedPartId && !isSel && !isRel) || (!isolatedPartId && isDimmedByLevel?.(id))) {
      anyDimmed = true;
      break;
    }
  }
  const hasSelectionDim = anyDimmed && !isolatedPartId;
  if (mat) {
    mat.wireframe = wireframe;
    if (mat.userData.baseEnv === undefined) mat.userData.baseEnv = mat.envMapIntensity ?? 1.0;
    const baseOpacity = mat.userData.baseOpacity ?? 1.0;
    const baseTransparent = baseOpacity < 0.99;
    const targetTransparent = hasSelectionDim || baseTransparent;
    const targetOpacity = hasSelectionDim ? 0.16 : baseOpacity;
    if (mat.transparent !== targetTransparent || mat.opacity !== targetOpacity) {
      mat.transparent = targetTransparent;
      mat.opacity = targetOpacity;
      mat.depthWrite = !targetTransparent;
      mat.envMapIntensity = hasSelectionDim ? 0.18 : mat.userData.baseEnv;
      mat.needsUpdate = true;
    }
  }

  for (const [id, batchId] of Object.entries(toBatch)) {
    const isHidden = hiddenSet.has(id);
    const isSel = match(id, selectedPartId);
    const isHov = match(id, hoveredPartId);
    const isIso = match(id, isolatedPartId);
    const isRel = relatedSet.has(id);
    const dimCase = !isolatedPartId && !!isDimmedByLevel?.(id);

    if (isSel) bm.setColorAt(batchId, selectedColor);
    else if (isHov) bm.setColorAt(batchId, hoverColor);
    else if (isRel && selectedPartId) bm.setColorAt(batchId, colorOf(id).clone().lerp(new THREE.Color('#E8DEC8'), 0.35));
    else bm.setColorAt(batchId, colorOf(id));

    // When a selection highlights dependencies, keep related parts visible; dim unrelated parts via batch opacity.
    const visible = !isHidden && (!isolatedPartId || isIso) && !isSel && (!selectedPartId || isRel || !dimCase);
    bm.setVisibleAt(batchId, visible);
  }
  if ((bm as any).instanceColor) {
    (bm as any).instanceColor.needsUpdate = true;
  }
}
