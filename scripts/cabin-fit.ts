import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { Document } from '@gltf-transform/core';
import { buildShape } from '../src/vehicles/fleet/fleetGeometry';
import type { FleetPart } from '../src/vehicles/fleet/fleetTypes';

const SPREAD = [[0, 0], [0.02, 0.02], [-0.02, 0.02], [0.02, -0.02], [-0.02, -0.02]];

/** About 500 points spread evenly over a surface, the same ones every time. */
function surfacePoints(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = flat.getAttribute('position');
  const corners: THREE.Triangle[] = [];
  let area = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const t = new THREE.Triangle().setFromAttributeAndIndices(pos as THREE.BufferAttribute, i, i + 1, i + 2);
    corners.push(t);
    area += t.getArea();
  }
  const points: THREE.Vector3[] = [];
  let owed = 0;
  for (const { a, b, c } of corners) {
    for (owed += (new THREE.Triangle(a, b, c).getArea() / area) * 500; owed >= 1; owed--) {
      const n = points.length + 1;
      const u = Math.sqrt((n * 0.7548776662) % 1);
      const v = (n * 0.5698402910) % 1;
      points.push(new THREE.Vector3().addScaledVector(a, 1 - u).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v));
    }
  }
  return points;
}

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
    const turn = new THREE.Euler(...(p.rot ?? [0, 0, 0]));
    const offset = new THREE.Vector3(...p.pos);
    let bare = 0;
    let seen = 0;
    for (const point of surfacePoints(buildShape(p.shape))) {
      at.copy(point).applyEuler(turn).add(offset);
      seen++;
      if (!covered(at, 0, 1) || !covered(at, Math.sign(at.x) || 1, 0)) bare++;
    }
    return bare / seen > 0.01;
  }).map((p) => p.genericId!);
}
