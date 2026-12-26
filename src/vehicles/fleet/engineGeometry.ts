import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { chamferedShaft, crankWeb, extrudeProfile } from '../../generators/parametricShapes';

const flat = (g: THREE.BufferGeometry) => {
  const f = g.index ? g.toNonIndexed() : g;
  f.deleteAttribute('uv');
  return f;
};
const alongZ = (r: number, len: number, z: number, x = 0, y = 0, seg = 20) => chamferedShaft(r, len, 0.002, seg).rotateX(Math.PI / 2).translate(x, y, z);

/** Crankshaft along Z: main journals, two webs per throw and a pin at each throw's angle. */
export function crankshaft(len: number, throwR: number, pins: { z: number; angle: number }[], pitch: number): THREE.BufferGeometry {
  const main = throwR * 0.62;
  const web = Math.min(0.02, pitch * 0.18);
  const pinLen = pitch * 0.42;
  const parts: THREE.BufferGeometry[] = [];
  let from = -len / 2;
  for (const p of [...pins].sort((a, b) => a.z - b.z)) {
    const z0 = p.z - pinLen / 2 - web;
    if (z0 > from + 0.004) parts.push(alongZ(main, z0 - from, (z0 + from) / 2));
    parts.push(alongZ(throwR * 0.5, pinLen + web, p.z, throwR * Math.sin(p.angle), throwR * Math.cos(p.angle)));
    for (const s of [-1, 1]) {
      const w = crankWeb(throwR, throwR * 1.25, web);
      w.computeBoundingBox();
      // the helper centres its outline: put the pivot back on the shaft axis (outline spans -1.54r to +1.53r)
      w.translate(0, throwR * 1.525 - w.boundingBox!.max.y, 0);
      parts.push(w.rotateZ(-p.angle).translate(0, 0, p.z + s * (pinLen + web) / 2));
    }
    from = p.z + pinLen / 2 + web;
  }
  if (len / 2 > from + 0.004) parts.push(alongZ(main, len / 2 - from, (len / 2 + from) / 2));
  return mergeGeometries(parts.map(flat)) ?? parts[0];
}

/** Camshaft along Z with two lobes per cylinder, phased along the shaft. */
export function camshaft(r: number, len: number, lobes: { z: number; angle: number }[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [alongZ(r * 0.72, len, 0, 0, 0, 14)];
  for (const l of lobes) {
    const s = new THREE.Shape();
    s.absarc(0, 0, r * 1.05, Math.PI, Math.PI * 2, false);
    s.quadraticCurveTo(r * 1.0, r * 1.5, 0, r * 1.95);
    s.quadraticCurveTo(-r * 1.0, r * 1.5, -r * 1.05, 0);
    const g = extrudeProfile(s, 0.011, 0.001, 8);
    parts.push(g.translate(0, r * 0.45, 0).rotateZ(-l.angle).translate(0, 0, l.z));
  }
  return mergeGeometries(parts.map(flat)) ?? parts[0];
}
