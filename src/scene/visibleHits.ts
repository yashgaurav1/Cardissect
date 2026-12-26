import type * as THREE from 'three';

/** True when the object and every ancestor are visible. three.js raycasts hidden meshes too. */
export function isShown(obj: THREE.Object3D | null): boolean {
  for (let o = obj; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/**
 * Pointer events must only reach what the user can see. Hidden body panels (Systems level and up),
 * replaced stand-in parts and invisible framing proxies would otherwise catch clicks meant for the
 * parts behind them.
 */
export function visibleHits<T extends { object: THREE.Object3D }>(hits: T[]): T[] {
  const shown = hits.filter((h) => isShown(h.object));
  // A see-through ghost panel (Body off) lets the click through to the part behind it, if there is one.
  const solid = shown.filter((h) => !isPassThrough(h.object));
  return solid.length > 0 ? solid : shown;
}

function isPassThrough(obj: THREE.Object3D): boolean {
  const mat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
  if (!mat) return false;
  return Array.isArray(mat) ? mat.some((m) => m.userData?.passThrough) : !!mat.userData?.passThrough;
}
