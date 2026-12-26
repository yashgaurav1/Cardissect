import * as THREE from 'three';
import { ADDITION, Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { chamferedShaft, extrudeProfile, roundedRectShape } from './parametricShapes';

/**
 * Casings built with three-bvh-csg: a filleted extrusion with real bores, ports and ribs.
 * Coordinates: X across the car, Y up, Z along the car (crank axis).
 */

type Op = { geom: THREE.BufferGeometry; pos?: [number, number, number]; rot?: [number, number, number]; op: 'add' | 'sub' };

function brush(geom: THREE.BufferGeometry, pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0]) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
  const b = new Brush(g);
  b.position.set(...pos);
  b.rotation.set(...rot);
  b.updateMatrixWorld();
  return b;
}

function evaluate(base: Brush, ops: Op[]): THREE.BufferGeometry {
  const ev = new Evaluator();
  ev.attributes = ['position', 'normal', 'uv'];
  let result: Brush = base;
  for (const o of ops) {
    result = ev.evaluate(result, brush(o.geom, o.pos, o.rot), o.op === 'add' ? ADDITION : SUBTRACTION);
  }
  const g = result.geometry;
  g.computeBoundingSphere();
  return g;
}

/** Extrusion of a rounded cross-section (in XY) along Z, length `length`. */
function filletedBlock(w: number, h: number, length: number, r: number) {
  return extrudeProfile(roundedRectShape(w, h, r), length, Math.min(0.01, r * 0.5));
}

export interface CrankcaseSpec {
  /** Half-width of the crankcase from crank axis to each bank deck face. */
  deckHalfWidth: number;
  height: number;
  length: number;
  boreRadius: number;
  /** Cylinder centre offsets along Z for one bank; the other bank is mirrored (offset by half a bore pitch in a boxer). */
  boreZ: number[];
  oppositeBankZOffset: number;
}

const csgCache = new Map<string, THREE.BufferGeometry>();

/** Horizontally opposed crankcase: two deck faces with open bores, a crank tunnel and longitudinal ribs. */
export function boxerCrankcase(s: CrankcaseSpec): THREE.BufferGeometry {
  const key = `boxerCrankcase_${s.deckHalfWidth.toFixed(4)}_${s.height.toFixed(4)}_${s.length.toFixed(4)}_${s.boreRadius.toFixed(4)}_${s.oppositeBankZOffset.toFixed(4)}`;
  const cached = csgCache.get(key);
  if (cached) return cached.clone();

  const base = brush(filletedBlock(s.deckHalfWidth * 2, s.height, s.length, s.height * 0.28));
  const ops: Op[] = [];
  const boreCut = chamferedShaft(s.boreRadius * 1.02, s.deckHalfWidth * 0.9, 0.002, 28);
  for (const z of s.boreZ) {
    ops.push({ geom: boreCut, pos: [s.deckHalfWidth * 0.6, 0, z], rot: [0, 0, Math.PI / 2], op: 'sub' });
    ops.push({ geom: boreCut, pos: [-s.deckHalfWidth * 0.6, 0, z + s.oppositeBankZOffset], rot: [0, 0, Math.PI / 2], op: 'sub' });
  }
  // Crank tunnel (open at both ends so the crank nose and flywheel flange show).
  ops.push({ geom: chamferedShaft(s.height * 0.22, s.length * 1.2, 0.002, 28), rot: [Math.PI / 2, 0, 0], op: 'sub' });
  // Longitudinal stiffening ribs on top and bottom.
  const rib = filletedBlock(0.012, s.height * 0.16, s.length * 0.9, 0.005);
  for (const x of [-s.deckHalfWidth * 0.45, 0, s.deckHalfWidth * 0.45]) {
    ops.push({ geom: rib, pos: [x, s.height * 0.5, 0], op: 'add' });
    ops.push({ geom: rib, pos: [x, -s.height * 0.5, 0], op: 'add' });
  }
  const geo = evaluate(base, ops);
  csgCache.set(key, geo.clone());
  return geo;
}

/** Cylinder head for one bank, deck face at x = 0 facing -X; cam tunnels along Z, plug wells from the outer face. */
export function cylinderHead(width: number, height: number, length: number, boreZ: number[], camRadius: number): THREE.BufferGeometry {
  const key = `cylinderHead_${width.toFixed(4)}_${height.toFixed(4)}_${length.toFixed(4)}_${camRadius.toFixed(4)}`;
  const cached = csgCache.get(key);
  if (cached) return cached.clone();

  // Cross-section in XY: width along X (bank direction), height along Y.
  const base = brush(filletedBlock(width, height, length, Math.min(width, height) * 0.25), [width / 2, 0, 0]);
  const ops: Op[] = [];
  const tunnel = chamferedShaft(camRadius * 1.25, length * 1.1, 0.001, 20);
  ops.push({ geom: tunnel, pos: [width * 0.62, height * 0.22, 0], rot: [Math.PI / 2, 0, 0], op: 'sub' });
  ops.push({ geom: tunnel, pos: [width * 0.62, -height * 0.22, 0], rot: [Math.PI / 2, 0, 0], op: 'sub' });
  const well = chamferedShaft(0.011, width * 0.9, 0.001, 16);
  for (const z of boreZ) ops.push({ geom: well, pos: [width * 0.75, 0, z], rot: [0, 0, Math.PI / 2], op: 'sub' });
  const geo = evaluate(base, ops);
  csgCache.set(key, geo.clone());
  return geo;
}

/** Gearbox casing: filleted block with a clutch bell opening at +Z, an output bore across X and ribs. */
export function gearboxCasing(width: number, height: number, length: number): THREE.BufferGeometry {
  const key = `gearboxCasing_${width.toFixed(4)}_${height.toFixed(4)}_${length.toFixed(4)}`;
  const cached = csgCache.get(key);
  if (cached) return cached.clone();

  const base = brush(filletedBlock(width, height, length, Math.min(width, height) * 0.3));
  const ops: Op[] = [
    { geom: chamferedShaft(height * 0.36, length * 0.3, 0.003, 32), pos: [0, height * 0.05, length * 0.45], rot: [Math.PI / 2, 0, 0], op: 'sub' },
    { geom: chamferedShaft(height * 0.12, width * 1.2, 0.002, 24), pos: [0, -height * 0.18, length * 0.42], rot: [0, 0, Math.PI / 2], op: 'sub' },
  ];
  const rib = filletedBlock(width * 1.04, 0.014, 0.014, 0.005);
  for (const z of [-0.3, -0.1, 0.1]) ops.push({ geom: rib, pos: [0, height * 0.1, z * length], op: 'add' });
  const geo = evaluate(base, ops);
  csgCache.set(key, geo.clone());
  return geo;
}
