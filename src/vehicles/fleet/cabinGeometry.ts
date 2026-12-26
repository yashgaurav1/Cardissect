import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { extrudeProfile, roundedRectShape } from '../../generators/parametricShapes';

type P = [number, number]; // (car z, y)

/** Closed side outline with softened corners, extruded across the car (X). Keeps its own z and y position. */
function sideExtrude(points: P[], width: number, x: number, soften = 0.45, bevel = 0.012): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const n = points.length;
  const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const from = mix(p, points[(i + n - 1) % n], soften);
    const to = mix(p, points[(i + 1) % n], soften);
    if (i === 0) s.moveTo(...from);
    else s.lineTo(...from);
    s.quadraticCurveTo(p[0], p[1], to[0], to[1]);
  }
  s.closePath();
  const box = new THREE.Box2().setFromPoints(s.getPoints(8));
  const g = extrudeProfile(s, width, bevel, 6); // centred by the helper
  g.translate((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, 0);
  g.rotateY(-Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.deleteAttribute('uv');
    return f;
  });
  return mergeGeometries(flat) ?? flat[0];
}

/** Sports seat: cushion and backrest in one shell, raised side bolsters, separate headrest. Facing -Z. */
export function bucketSeat(w: number, base: number, back: number): THREE.BufferGeometry {
  const f = -base / 2;
  const r = base / 2;
  const lean = back * 0.27;
  const profile = (up: number, height: number): P[] => [
    [f, 0.03], [r + 0.02, 0.03], [r + 0.1, 0.1], [r + 0.1 + lean * height, back * height], [r + 0.02 + lean * height - up * 0.7, back * height + 0.01],
    [r - 0.05 - up, 0.17 + up * 0.5], [f + 0.09, 0.15 + up], [f - 0.01, 0.12 + up * 0.6],
  ];
  const head: P[] = [[r + 0.08 + lean, back + 0.02], [r + 0.15 + lean, back + 0.02], [r + 0.18 + lean * 1.2, back + 0.17], [r + 0.1 + lean * 1.2, back + 0.17]];
  const side = w * 0.17;
  return merge([
    sideExtrude(profile(0, 1), w - side * 1.5, 0, 0.3),
    sideExtrude(profile(0.055, 0.8), side, -(w - side) / 2, 0.4),
    sideExtrude(profile(0.055, 0.8), side, (w - side) / 2, 0.4),
    sideExtrude(head, w * 0.46, 0, 0.4),
  ]);
}

/** Dashboard: sloping top pad, open underside, instrument cowl, and central display bezel. Origin at its centre. */
export function dashboard(w: number, h: number, d: number, cowlX: number): THREE.BufferGeometry {
  const pad: P[] = [[-d / 2, h * 0.3], [-d * 0.1, h * 0.55], [d * 0.36, h * 0.46], [d / 2, h * 0.12], [d * 0.34, -h * 0.5], [d * 0.05, -h * 0.35], [-d / 2, -h * 0.1]];
  const cowl: P[] = [[-d * 0.05, h * 0.45], [d * 0.02, h * 1.05], [d * 0.42, h * 1.12], [d * 0.46, h * 1.0], [d * 0.3, h * 0.42]];
  const screen: P[] = [[d * 0.31, h * 0.12], [d * 0.38, h * 0.72], [d * 0.46, h * 0.70], [d * 0.40, h * 0.10]];
  const lower: P[] = [[-d * 0.1, -h * 0.2], [d * 0.25, -h * 0.3], [d * 0.3, -h * 1.15], [d * 0.1, -h * 1.15]];
  const parts = [sideExtrude(pad, w, 0, 0.35), sideExtrude(cowl, 0.36, cowlX, 0.35), sideExtrude(screen, Math.min(0.28, w * 0.22), 0, 0.25), sideExtrude(lower, 0.26, 0, 0.3)];
  // Twin circular instrument gauge bezel rings recessed inside the driver's binnacle cowl
  for (const dx of [-0.072, 0.072]) {
    const ring = new THREE.TorusGeometry(0.052, 0.006, 8, 28);
    ring.translate(cowlX + dx, h * 0.72, d * 0.44);
    parts.push(ring);
  }
  return merge(parts);
}

/** Steering wheel in the XY plane: rim, 12-o'clock marker ring, thumb grips, padded hub and three spokes. */
export function steeringWheel(r: number, tube: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.TorusGeometry(r, tube, 14, 56)];
  const topMark = new THREE.TorusGeometry(tube * 1.12, tube * 0.24, 8, 16);
  topMark.rotateY(Math.PI / 2);
  topMark.translate(0, r, 0);
  parts.push(topMark);
  for (const sx of [-1, 1]) {
    const grip = extrudeProfile(roundedRectShape(tube * 1.35, r * 0.24, tube * 0.45), tube * 2.1, 0.003);
    grip.translate(sx * r * 0.96, r * 0.12, 0);
    parts.push(grip);
  }
  parts.push(extrudeProfile(roundedRectShape(r * 0.72, r * 0.56, r * 0.16), 0.034, 0.006));
  const hubRing = new THREE.TorusGeometry(r * 0.2, 0.004, 8, 28);
  hubRing.translate(0, 0, 0.02);
  parts.push(hubRing);
  for (const a of [0, Math.PI, -Math.PI / 2]) {
    const spoke = extrudeProfile(roundedRectShape(r * 0.72, r * 0.2, r * 0.05), 0.016, 0.003);
    spoke.translate(r * 0.62, 0, 0);
    spoke.rotateZ(a);
    parts.push(spoke);
  }
  // Twin column-mounted shift paddle blades behind the steering wheel spokes
  for (const sx of [-1, 1]) {
    const paddle = extrudeProfile(roundedRectShape(r * 0.22, r * 0.62, r * 0.06), 0.008, 0.002);
    paddle.translate(sx * r * 0.58, r * 0.14, -0.042);
    parts.push(paddle);
  }
  return merge(parts);
}
