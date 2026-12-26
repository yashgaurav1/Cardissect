import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  capsule,
  caliper,
  chamferedShaft,
  clutchPack,
  coilSpring,
  connectingRod,
  extrudeProfile,
  piston,
  radiatorFrame,
  roundedRectShape,
  silencer,
  tubeThrough,
  upright,
} from '../../generators/parametricShapes';
import { camshaft, crankshaft } from './engineGeometry';
import { bucketSeat, dashboard, steeringWheel } from './cabinGeometry';
import type { BodyStation, ShapeSpec, Vec3 } from './fleetTypes';
import { BODY_P_LOWER, BODY_P_UPPER, BODY_SHOULDER, BODY_TUMBLE, BODY_TUMBLE_POW, localTop } from './bodySurface';

/** Builds the Three.js geometry for one fleet part shape (lathe, extrusion and tube only). */
export function buildShape(shape: ShapeSpec): THREE.BufferGeometry {
  switch (shape.kind) {
    case 'block':
      return extrudeProfile(roundedRectShape(shape.w, shape.h, shape.r ?? Math.min(shape.w, shape.h) * 0.2), shape.d, Math.min(0.006, shape.d * 0.2));
    case 'shaft':
      return chamferedShaft(shape.r, shape.len, Math.min(0.006, shape.r * 0.3), 24);
    case 'pipe': {
      const h = shape.len / 2;
      const ro = shape.r;
      const ri = Math.max(ro * 0.5, ro - (shape.wall ?? ro * 0.15));
      const lip = Math.min(0.006, ro * 0.18);
      return new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, -h),
          new THREE.Vector2(ro - 0.003, -h),
          new THREE.Vector2(ro, -h + 0.003),
          new THREE.Vector2(ro, h - lip),
          new THREE.Vector2(ro - lip * 0.35, h),
          new THREE.Vector2(ri + lip * 0.35, h),
          new THREE.Vector2(ri, h - lip),
          new THREE.Vector2(ri, -h + 0.02),
          new THREE.Vector2(0, -h + 0.02),
        ],
        48
      );
    }
    case 'capsule':
      return capsule(shape.r, shape.len, 20);
    case 'disc': {
      const t = shape.t / 2;
      const bellR = shape.r * 0.54;
      const bellT = t * 1.45;
      const r1 = bellR + (shape.r - bellR) * 0.36;
      const r2 = bellR + (shape.r - bellR) * 0.72;
      const groove = Math.min(0.0025, t * 0.18);
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, -bellT),
          new THREE.Vector2(bellR - 0.004, -bellT),
          new THREE.Vector2(bellR, -t),
          new THREE.Vector2(r1 - 0.003, -t),
          new THREE.Vector2(r1, -t + groove),
          new THREE.Vector2(r1 + 0.003, -t),
          new THREE.Vector2(r2 - 0.003, -t),
          new THREE.Vector2(r2, -t + groove),
          new THREE.Vector2(r2 + 0.003, -t),
          new THREE.Vector2(shape.r - 0.003, -t),
          new THREE.Vector2(shape.r, -t + 0.003),
          new THREE.Vector2(shape.r, t - 0.003),
          new THREE.Vector2(shape.r - 0.003, t),
          new THREE.Vector2(r2 + 0.003, t),
          new THREE.Vector2(r2, t - groove),
          new THREE.Vector2(r2 - 0.003, t),
          new THREE.Vector2(r1 + 0.003, t),
          new THREE.Vector2(r1, t - groove),
          new THREE.Vector2(r1 - 0.003, t),
          new THREE.Vector2(bellR, t),
          new THREE.Vector2(bellR - 0.004, bellT),
          new THREE.Vector2(0, bellT),
        ],
        56
      );
      g.rotateZ(Math.PI / 2);
      return g;
    }
    case 'tyre': {
      const hw = shape.w / 2;
      // Cross-section (radius, axial): bead, sidewall, rounded shoulder, tread, shoulder, sidewall, bead.
      const sh = Math.min(0.035, (shape.r - shape.rim) * 0.4, hw * 0.4);
      const pts: THREE.Vector2[] = [new THREE.Vector2(shape.rim + 0.005, -hw * 0.92)];
      for (let i = 0; i <= 6; i++) {
        const t = (i / 6) * (Math.PI / 2);
        pts.push(new THREE.Vector2(shape.r - sh + sh * Math.sin(t), -hw + sh - sh * Math.cos(t)));
      }
      for (let i = 0; i <= 6; i++) {
        const t = (i / 6) * (Math.PI / 2);
        pts.push(new THREE.Vector2(shape.r - sh + sh * Math.cos(t), hw - sh + sh * Math.sin(t)));
      }
      pts.push(new THREE.Vector2(shape.rim + 0.005, hw * 0.92));
      const g = new THREE.LatheGeometry(pts, 64);
      g.rotateZ(Math.PI / 2);
      return g;
    }
    case 'rim': {
      const hw = shape.w / 2;
      const r = shape.r;
      const barrel = new THREE.LatheGeometry(
        [
          new THREE.Vector2(r * 1.03, -hw),
          new THREE.Vector2(r * 1.03, -hw + 0.012),
          new THREE.Vector2(r, -hw + 0.02),
          new THREE.Vector2(r * 0.96, 0),
          new THREE.Vector2(r, hw - 0.02),
          new THREE.Vector2(r * 1.03, hw - 0.012),
          new THREE.Vector2(r * 1.03, hw),
          new THREE.Vector2(r * 0.955, hw),
          new THREE.Vector2(r * 0.945, hw - 0.016),
          new THREE.Vector2(r * 0.925, 0),
          new THREE.Vector2(r * 0.945, -hw + 0.016),
          new THREE.Vector2(r * 0.955, -hw),
          new THREE.Vector2(r * 1.03, -hw),
        ],
        64
      );
      // Spoke face: a disc with a window between each pair of spokes, extruded thin, slightly dished inside the outer lip.
      const face = new THREE.Shape();
      face.absarc(0, 0, r * 0.94, 0, Math.PI * 2, false);
      const spokes = shape.spokes ?? 5;
      const half = 1.05 / spokes;
      for (let k = 0; k < spokes; k++) {
        const a0 = (k / spokes) * Math.PI * 2 + half;
        const a1 = ((k + 1) / spokes) * Math.PI * 2 - half;
        const win = new THREE.Path();
        win.absarc(0, 0, r * 0.84, a0, a1, false);
        win.absarc(0, 0, r * 0.29, a1, a0, true);
        win.closePath();
        face.holes.push(win);
      }
      const faceGeo = extrudeProfile(face, 0.032, 0.005, 32);
      faceGeo.rotateX(Math.PI / 2);
      const faceSign = shape.side === 'R' ? -1 : 1;
      faceGeo.translate(0, hw * 0.48 * faceSign, 0);
      // Sculpted stepped centre-lock / hub cap boss with recessed nut collar for authentic wheel depth
      const hub = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(r * 0.25, 0),
          new THREE.Vector2(r * 0.24, 0.015),
          new THREE.Vector2(r * 0.19, 0.018),
          new THREE.Vector2(r * 0.19, 0.03),
          new THREE.Vector2(r * 0.145, 0.034),
          new THREE.Vector2(r * 0.115, 0.044),
          new THREE.Vector2(r * 0.075, 0.044),
          new THREE.Vector2(r * 0.068, 0.036),
          new THREE.Vector2(0, 0.036),
        ],
        24
      );
      if (faceSign < 0) hub.rotateZ(Math.PI);
      hub.translate(0, hw * 0.54 * faceSign, 0);
      const merged = mergeGeometries([barrel, faceGeo, hub].map((g) => stripUv(g.index ? g.toNonIndexed() : g))) ?? barrel;
      merged.rotateZ(Math.PI / 2);
      return merged;
    }
    case 'piston':
      return piston(shape.r, shape.h, 24);
    case 'rod':
      return connectingRod(shape.len, shape.big, shape.small, shape.t);
    case 'tube':
      return tubeThrough(
        shape.pts.map((p) => new THREE.Vector3(...p)),
        shape.r,
        Math.max(8, shape.pts.length * 10),
        10
      );
    case 'spring':
      return coilSpring(shape.r, shape.h, shape.turns, shape.wire);
    case 'caliper': {
      const g = caliper(shape.discR, 0.9, shape.w);
      g.rotateY(Math.PI / 2);
      return g;
    }
    case 'upright': {
      const g = upright(shape.h, shape.w, shape.t);
      g.rotateY(Math.PI / 2);
      return g;
    }
    case 'radiator': {
      const frame = radiatorFrame(shape.w, shape.h, shape.d);
      const core = extrudeProfile(roundedRectShape(shape.w - 0.04, shape.h - 0.04, 0.01), shape.d * 0.6, 0.002);
      return mergeGeometries([stripUv(frame.index ? frame.toNonIndexed() : frame), stripUv(core.index ? core.toNonIndexed() : core)]) ?? frame;
    }
    case 'silencer':
      return silencer(shape.rx, shape.ry, shape.len);
    case 'clutch':
      return clutchPack(shape.r, shape.t, 32);
    case 'ring':
      return steeringWheel(shape.r, shape.tube);
    case 'seat':
      return bucketSeat(shape.w, shape.base, shape.back);
    case 'crank':
      return crankshaft(shape.len, shape.throwR, shape.pins, shape.pitch);
    case 'cam':
      return camshaft(shape.r, shape.len, shape.lobes);
    case 'dash':
      return dashboard(shape.w, shape.h, shape.d, shape.cowlX);
    case 'grid':
      return createCurvedGrid(shape.pts);
    case 'panel':
      return doubleSided(createCurvedGrid(shape.pts));
    case 'airfoil': {
      // Cambered aerofoil section (chord along Z, leading edge forward), extruded along the span (X).
      const sec = new THREE.Shape();
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const x = 1 - i / n;
        sec.lineTo(-shape.chord / 2 + shape.chord * (1 - x), shape.t * (0.6 * Math.sqrt(x) * (1 - x) * 2.2 + 0.15 * x));
      }
      for (let i = 1; i < n; i++) {
        const x = i / n;
        sec.lineTo(-shape.chord / 2 + shape.chord * (1 - x), -shape.t * 0.35 * Math.sqrt(x) * (1 - x) * 2.2);
      }
      const g = extrudeProfile(sec, shape.span, 0.003, 8);
      g.rotateY(Math.PI / 2);
      g.center();
      return g;
    }
    case 'body':
      return bodyEnvelope(shape.stations);
  }
}

function createCurvedGrid(pts: Vec3[][]): THREE.BufferGeometry {
  const rows = pts.length;
  const cols = pts[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let r = 0; r < rows; r++) {
    const v = rows > 1 ? r / (rows - 1) : 0;
    for (let c = 0; c < cols; c++) {
      const u = cols > 1 ? c / (cols - 1) : 0;
      const [x, y, z] = pts[r][c];
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      indices.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Adds a reversed copy so a thin panel reads from both sides with a front-side material. */
function doubleSided(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.getIndex()!;
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const n = pos.count;
  const p2 = new Float32Array(n * 2 * 3);
  p2.set(pos.array as Float32Array);
  p2.set(pos.array as Float32Array, n * 3);
  const i2: number[] = Array.from(idx.array as ArrayLike<number>);
  for (let i = 0; i < idx.count; i += 3) i2.push(idx.getX(i) + n, idx.getX(i + 2) + n, idx.getX(i + 1) + n);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  if (uv) {
    const u2 = new Float32Array(n * 2 * 2);
    u2.set(uv.array as Float32Array);
    u2.set(uv.array as Float32Array, n * 2);
    out.setAttribute('uv', new THREE.BufferAttribute(u2, 2));
  }
  out.setIndex(i2);
  out.computeVertexNormals();
  return out;
}

function stripUv(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/** Lofted sculpted cross-sections along Z: automotive envelope with tumblehome, muscular shoulders, and wheel arches. */
function bodyEnvelope(stations: BodyStation[]): THREE.BufferGeometry {
  const M = 128;
  const pLower = BODY_P_LOWER;
  const positions: number[] = [];
  const indices: number[] = [];
  const ring = (s: BodyStation) => {
    const pUpper = s.power ?? BODY_P_UPPER;
    const shoulderY = s.bottom + (s.top - s.bottom) * (s.shoulder ?? BODY_SHOULDER);
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      // Parameterize superellipse uniformly in y (sn) so flank/arch vertices stay dense instead of jumping ~28 cm at y = shoulderY.
      // Mathematically identical curve to bodySurface.ts so all panels, glazing, doors, and trim remain flush.
      const p = sn > 0 ? pUpper : pLower;
      const ay = Math.abs(sn);
      const xFrac = Math.pow(Math.max(0, 1 - Math.pow(ay, p)), 1 / p);
      const tumble = sn > 0 ? 1 - (s.tumble ?? BODY_TUMBLE) * Math.pow(ay, BODY_TUMBLE_POW * p * 0.5) : 1;
      let x = Math.sign(c) * xFrac * s.halfWidth * tumble;
      let y = sn >= 0
        ? shoulderY + (localTop(s, Math.abs(x) / s.halfWidth) - shoulderY) * ay
        : shoulderY - (shoulderY - s.bottom) * ay;

      if (s.archCutout !== undefined && y < s.archCutout) {
        const innerWall = s.halfWidth * 0.60;
        let recess: number;
        if (s.archZ !== undefined && s.archR !== undefined && s.archCenterY !== undefined) {
          // 2D radial C1-smooth wheel well: zero crease/cliff at the front & rear arch edges, full rim clearance inside
          const dz = Math.abs(s.z - s.archZ);
          const dist = Math.sqrt(dz * dz + (y - s.archCenterY) * (y - s.archCenterY));
          const tTop = Math.min(1, Math.max(0, (s.archR - dist) / 0.14));
          recess = tTop * tTop * (3 - 2 * tTop);
          if (y < s.archCenterY) {
            const tLow = Math.min(1, Math.max(0, (s.archR - dz) / 0.14));
            recess = Math.max(recess, tLow * tLow * (3 - 2 * tLow));
          }
        } else {
          const depth = Math.min(1, Math.max(0, (s.archCutout - y) / Math.max(1e-3, s.archCutout - s.bottom)));
          recess = 1 - Math.cos(depth * (Math.PI / 2));
        }
        const targetW = s.halfWidth - (s.halfWidth - innerWall) * recess;
        if (Math.abs(x) > targetW) {
          x = Math.sign(c) * targetW;
        }
      }

      positions.push(x, y, s.z);
    }
  };
  stations.forEach(ring);
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = (i + 1) * M + j;
      const d = (i + 1) * M + ((j + 1) % M);
      indices.push(a, b, c, b, d, c);
    }
  }
  // Sculpted aerodynamic end caps (recessed boat-tail at tail)
  for (const [si, isNose] of [[0, true], [stations.length - 1, false]] as const) {
    const s = stations[si];
    const centre = positions.length / 3;
    const zPos = isNose ? s.z - 0.015 : s.z + 0.006;
    positions.push(0, (s.top + s.bottom) / 2, zPos);
    for (let j = 0; j < M; j++) {
      const a = si * M + j;
      const b = si * M + ((j + 1) % M);
      if (isNose) indices.push(centre, b, a);
      else indices.push(centre, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
