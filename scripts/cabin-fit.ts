import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { Document } from '@gltf-transform/core';
import { buildShape } from '../src/vehicles/fleet/fleetGeometry';
import type { FleetPart } from '../src/vehicles/fleet/fleetTypes';

const SPREAD = [[0, 0], [0.02, 0.02], [-0.02, 0.02], [0.02, -0.02], [-0.02, -0.02]];

/** Cabin parts with a corner outside the body: nothing above it, or nothing beside it. */
export function pokingParts(doc: Document, parts: FleetPart[]): string[] {
  const points: number[] = [];
  const at = new THREE.Vector3();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const world = new THREE.Matrix4().fromArray(node.getWorldMatrix());
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION')!;
      for (const i of Array.from(prim.getIndices()!.getArray()!)) points.push(...at.fromArray(pos.getElement(i, [])).applyMatrix4(world).toArray());
    }
  }
  const skin = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const bvh = new MeshBVH(skin);
  const ray = new THREE.Ray();
  // Shut lines are a few millimetres wide, so a point is only bare when the rays around it miss too.
  const covered = (from: THREE.Vector3, x: number, y: number) =>
    SPREAD.some(([a, b]) => !!bvh.raycastFirst(ray.set(new THREE.Vector3(from.x + a * y, from.y + a * Math.abs(x), from.z + b), new THREE.Vector3(x, y, 0)), THREE.DoubleSide));

  return parts.filter((p) => p.system === '80').filter((p) => {
    const pos = buildShape(p.shape).getAttribute('position');
    const turn = new THREE.Euler(...(p.rot ?? [0, 0, 0]));
    const step = Math.max(1, Math.floor(pos.count / 300));
    let bare = 0;
    let seen = 0;
    for (let i = 0; i < pos.count; i += step) {
      seen++;
      at.fromBufferAttribute(pos, i).applyEuler(turn).add(new THREE.Vector3(...p.pos));
      if (!covered(at, 0, 1) || !covered(at, Math.sign(at.x) || 1, 0)) bare++;
    }
    return bare / seen > 0.02;
  }).map((p) => p.genericId!);
}
