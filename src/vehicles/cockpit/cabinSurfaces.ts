import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { extrudeProfile, roundedRectShape } from '../../generators/parametricShapes';

export type V3 = [number, number, number];
export type V2 = [number, number];
/** What a piece of the cabin is covered in. */
export type Finish = 'upper' | 'lower' | 'hide' | 'accent' | 'trim' | 'metal' | 'dark' | 'gloss' | 'stitch' | 'carpet' | 'rim';
export interface Piece { finish: Finish; part: string; geometry: THREE.BufferGeometry }

/** Smooth skin over rows of points. Texture coordinates are metres along the surface. wrap closes each row into a loop. */
export function loft(rows: V3[][], wrap = false): THREE.BufferGeometry {
  const m = rows.length;
  const k = rows[0].length;
  const cols = wrap ? k + 1 : k;
  const at = (i: number, j: number) => rows[i][j % k];
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const along = new Array(cols).fill(0) as number[];
  for (let i = 0; i < m; i++) {
    let across = 0;
    for (let j = 0; j < cols; j++) {
      const p = at(i, j);
      if (j) across += Math.hypot(...(p.map((v, n) => v - at(i, j - 1)[n]) as V3));
      if (i) along[j] += Math.hypot(...(p.map((v, n) => v - at(i - 1, j)[n]) as V3));
      pos.push(...p);
      uv.push(across, along[j]);
      if (i < m - 1 && j < cols - 1) {
        const a = i * cols + j;
        index.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (wrap) { // one normal on both sides of the closing seam
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < m; i++) {
      const [a, b] = [i * cols, i * cols + cols - 1];
      const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

/** Evenly fine points along a smooth curve through the given ones. */
export function smooth(points: V2[], per = 6): V2[] {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  return c.getPoints((points.length - 1) * per).map((p) => [p.x, p.y]);
}

/** Flat plate with round corners, facing +z, centred. */
export const plate = (w: number, h: number, r: number, depth: number, bevel = 0.0015) => extrudeProfile(roundedRectShape(w, h, r), depth, bevel, 3);

export function tube(points: V3[], r: number, segs = 24, sides = 8): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, r, sides, false);
}

export function placed(g: THREE.BufferGeometry, at: V3, rot: V3 = [0, 0, 0]): THREE.BufferGeometry {
  return g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at));
}

/** One mesh per part and finish. */
export function gather(pieces: Piece[]): Piece[] {
  const sets = new Map<string, Piece[]>();
  pieces.forEach((p) => sets.set(`${p.part}|${p.finish}`, [...(sets.get(`${p.part}|${p.finish}`) ?? []), p]));
  return Array.from(sets.values()).map((same) => {
    const flat = same.map(({ geometry }) => {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      if (g !== geometry) geometry.dispose();
      return g;
    });
    const merged = mergeGeometries(flat);
    flat.forEach((g) => g.dispose());
    return { ...same[0], geometry: merged };
  });
}
