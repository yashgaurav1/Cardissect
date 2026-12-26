import * as THREE from 'three';
import { isShown } from './visibleHits';

const ray = new THREE.Raycaster();

/** True when a visible, opaque mesh sits between `from` and the target sphere (centre, radius). */
export function isBlocked(scene: THREE.Object3D, from: THREE.Vector3, centre: THREE.Vector3, radius: number): boolean {
  const dir = centre.clone().sub(from);
  const dist = dir.length();
  ray.set(from, dir.normalize());
  ray.far = Math.max(0, dist - radius * 0.8);
  const hits = ray.intersectObject(scene, true);
  return hits.some((h) => {
    const o = h.object as THREE.Mesh;
    if (!isShown(o) || (o as THREE.Object3D).userData?.helper) return false;
    const mat = o.material as THREE.Material | THREE.Material[] | undefined;
    const m = Array.isArray(mat) ? mat[0] : mat;
    // See-through ghosts and dimmed parts do not hide the selection.
    if (!m || m.transparent || m.userData?.passThrough) return false;
    return true;
  });
}

/**
 * Picks a camera direction with a clear line of sight to the target, trying the preferred direction
 * first, then raised, opposite-side, front, rear and top views. Falls back to the preferred direction.
 */
export function clearDirection(scene: THREE.Object3D, centre: THREE.Vector3, radius: number, dist: number, preferred: THREE.Vector3): THREE.Vector3 {
  const p = preferred.clone().normalize();
  const flat = new THREE.Vector3(p.x, 0, p.z);
  if (flat.lengthSq() < 1e-6) flat.set(1, 0, 0);
  flat.normalize();
  const candidates = [
    p,
    flat.clone().add(new THREE.Vector3(0, 2.2, 0)),
    new THREE.Vector3(0.25 * flat.x, 1, 0.25 * flat.z),
    new THREE.Vector3(-flat.x, 0.9, -flat.z),
    new THREE.Vector3(0.4 * flat.x, 0.8, -1),
    new THREE.Vector3(0.4 * flat.x, 0.8, 1),
  ].map((v) => v.normalize());
  for (const d of candidates) {
    if (!isBlocked(scene, centre.clone().addScaledVector(d, dist), centre, radius)) return d;
  }
  return p;
}
