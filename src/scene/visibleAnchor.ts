import * as THREE from 'three';

const ray = new THREE.Raycaster();
const box = new THREE.Box3();
const ball = new THREE.Sphere();
const dir = new THREE.Vector3();
const TRIES = 8;

const isShown = (o: THREE.Object3D | null): boolean => {
  for (let q = o; q; q = q.parent) if (!q.visible) return false;
  return true;
};
const isSolid = (o: THREE.Object3D): boolean => {
  const m = (o as THREE.Mesh).material as THREE.Material | undefined;
  return !(m && !Array.isArray(m) && m.transparent && m.opacity < 0.5);
};

/**
 * Where a system's label should point: its own part if the camera can see that, otherwise the largest part of the
 * same system that is in view. Returns null when all of them are hidden. Each try casts one ray, so call it only once the view is still.
 */
export function visibleAnchor(id: string, live: Map<string, THREE.Object3D>, scene: THREE.Scene, camera: THREE.Camera): THREE.Vector3 | null {
  const system = id.slice(0, 3);
  const size = (o: THREE.Object3D) => box.setFromObject(o).getBoundingSphere(ball).radius;
  const others = Array.from(live).filter(([key]) => key !== id && key.startsWith(system)).map(([, o]) => ({ o, r: size(o) })).sort((a, b) => b.r - a.r).slice(0, TRIES);
  const own = live.get(id);
  for (const { o } of own ? [{ o: own }, ...others] : others) {
    box.setFromObject(o).getBoundingSphere(ball);
    dir.copy(ball.center).sub(camera.position);
    const away = dir.length();
    ray.set(camera.position, dir.normalize());
    ray.far = away;
    const first = ray.intersectObjects(scene.children, true).find((h) => isSolid(h.object) && isShown(h.object));
    // Something in front of the part's own surface means it is covered
    if (!first || first.distance > away - ball.radius - 0.04) return ball.center.clone();
  }
  return null;
}
