import * as THREE from 'three';

/**
 * System GLBs are written with gltf-transform `quantize()`, which stores every part in a
 * normalised local frame (about ±1 around its own centre) and moves the part's real size and
 * position onto the glTF node. A BatchedMesh built from `mesh.geometry` alone loses that node
 * transform, so every part renders as a 2 m blob at the origin.
 *
 * `restorePartBases` puts the node transform back. Afterwards callers keep writing instance
 * matrices as before, for a part centred on the origin in metres:
 *   - rotations turn the part about its own centre;
 *   - translations (explode offsets, piston travel) are world-space metres.
 * The wrapper turns that into `T(c) · M · T(-c) · base`, where `base` is the node transform
 * and `c` its translation (the part centre).
 */
export function restorePartBases(
  bm: THREE.BatchedMesh,
  root: THREE.Object3D,
  parts: { id: string; mesh: THREE.Mesh }[],
  toBatch: Record<string, number>
): { id: string; mesh: THREE.Mesh }[] {
  root.updateMatrixWorld(true);
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const bases = new Map<number, { base: THREE.Matrix4; centre: THREE.Vector3 }>();
  const proxies: { id: string; mesh: THREE.Mesh }[] = [];

  for (const p of parts) {
    const batchId = toBatch[p.id];
    if (batchId === undefined) continue;
    const base = new THREE.Matrix4().multiplyMatrices(rootInverse, p.mesh.matrixWorld);
    const centre = new THREE.Vector3().setFromMatrixPosition(base);
    bases.set(batchId, { base, centre });
    // Hidden proxies (used for camera framing and QA bounding boxes) need real-world geometry.
    const geometry = worldGeometry(p.mesh.geometry, base);
    geometry.userData.pivot = centre;
    proxies.push({ id: p.id, mesh: new THREE.Mesh(geometry) });
  }

  const original = bm.setMatrixAt.bind(bm);
  const composed = new THREE.Matrix4();
  const toCentre = new THREE.Matrix4();
  const fromCentre = new THREE.Matrix4();

  bm.setMatrixAt = ((instanceId: number, matrix: THREE.Matrix4) => {
    const entry = bases.get(instanceId);
    if (!entry) return original(instanceId, matrix);
    const { base, centre } = entry;
    toCentre.makeTranslation(centre.x, centre.y, centre.z);
    fromCentre.makeTranslation(-centre.x, -centre.y, -centre.z);
    composed.copy(toCentre).multiply(matrix).multiply(fromCentre).multiply(base);
    return original(instanceId, composed);
  }) as typeof bm.setMatrixAt;

  const identity = new THREE.Matrix4();
  bases.forEach((_, batchId) => bm.setMatrixAt(batchId, identity));

  // Parts move after load (explode, kinematics): keep culling per part, not on stale whole-batch bounds.
  bm.frustumCulled = false;
  return proxies;
}

/** Float32 copy of a (possibly quantised) geometry with `matrix` applied: position, normal and index. */
function worldGeometry(source: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const pos = source.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    arr[i * 3] = pos.getX(i);
    arr[i * 3 + 1] = pos.getY(i);
    arr[i * 3 + 2] = pos.getZ(i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const normal = source.attributes.normal;
  if (normal) {
    // Keep the authored normals: recomputing them would facet every smooth part when it is selected.
    const n = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) {
      n[i * 3] = normal.getX(i);
      n[i * 3 + 1] = normal.getY(i);
      n[i * 3 + 2] = normal.getZ(i);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  }
  if (source.index) g.setIndex(source.index);
  g.applyMatrix4(matrix);
  g.userData.batchProxy = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
