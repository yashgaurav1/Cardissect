import * as THREE from 'three';

/**
 * Geometry builders for the procedural mechanical systems.
 * Only lathe, extrusion (with bevel), tube and helix shapes; casings with bores
 * and ribs come from csgShapes.ts. There is deliberately no box or plain
 * cylinder builder here: `npm run verify` fails if one appears in src/generators.
 */

/** Rounded rectangle outline centred on the origin. */
export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const rr = Math.min(r, w / 2, h / 2);
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + rr, -h / 2);
  s.lineTo(w / 2 - rr, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + rr);
  s.lineTo(w / 2, h / 2 - rr);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - rr, h / 2);
  s.lineTo(-w / 2 + rr, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - rr);
  s.lineTo(-w / 2, -h / 2 + rr);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + rr, -h / 2);
  return s;
}

/** Extrude an outline along +Z with a bevel, centred. */
export function extrudeProfile(shape: THREE.Shape, depth: number, bevel = 0.004, curveSegments = 12): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  g.center();
  return g;
}

/** Shaft or sleeve along Y with chamfered ends (lathe). */
export function chamferedShaft(radius: number, length: number, chamfer = 0.003, segments = 20): THREE.BufferGeometry {
  const c = Math.min(chamfer, radius * 0.3, length * 0.2);
  const h = length / 2;
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, -h),
      new THREE.Vector2(radius - c, -h),
      new THREE.Vector2(radius, -h + c),
      new THREE.Vector2(radius, h - c),
      new THREE.Vector2(radius - c, h),
      new THREE.Vector2(0, h),
    ],
    segments
  );
}

/** Rubber bellows (CV boot, rack gaiter) along Y. */
export function bellows(rMin: number, rMax: number, length: number, folds = 6, segments = 18): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, -length / 2)];
  const n = folds * 2;
  for (let i = 0; i <= n; i++) {
    const y = -length / 2 + (length * i) / n;
    pts.push(new THREE.Vector2(i % 2 === 0 ? rMin : rMax, y));
  }
  pts.push(new THREE.Vector2(0, length / 2));
  return new THREE.LatheGeometry(pts, segments);
}

/** Capsule (rounded-end tube) along Y, used for plenums and silencer cans. */
export function capsule(radius: number, length: number, segments = 24): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const h = Math.max(0, length / 2 - radius);
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(a) * radius, -h + Math.sin(a) * radius));
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(a) * radius, h + Math.sin(a) * radius));
  }
  return new THREE.LatheGeometry(pts, segments);
}

/** Intake trumpet / velocity stack along Y: flared mouth at +Y. */
export function trumpet(rThroat: number, rMouth: number, length: number, segments = 20): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(rThroat + (rMouth - rThroat) * Math.pow(t, 2.4), -length / 2 + t * length));
  }
  pts.push(new THREE.Vector2(rMouth * 1.08, length / 2 + 0.002));
  return new THREE.LatheGeometry(pts, segments);
}

/** Forged piston with crown, three ring grooves and skirt (lathe along Y, crown up). */
export function piston(boreRadius: number, height: number, segments = 28): THREE.BufferGeometry {
  const r = boreRadius * 0.995;
  const h = height / 2;
  const g = Math.min(0.0035, r * 0.06);
  const pts = [
    new THREE.Vector2(0, h - 0.002),
    new THREE.Vector2(r * 0.6, h),
    new THREE.Vector2(r - 0.002, h),
    new THREE.Vector2(r, h - 0.003),
  ];
  for (let k = 0; k < 3; k++) {
    const y0 = h - 0.007 - k * 0.006;
    pts.push(new THREE.Vector2(r, y0), new THREE.Vector2(r - g, y0), new THREE.Vector2(r - g, y0 - 0.002), new THREE.Vector2(r, y0 - 0.002));
  }
  pts.push(new THREE.Vector2(r, -h + 0.004), new THREE.Vector2(r - 0.004, -h), new THREE.Vector2(r * 0.7, -h));
  return new THREE.LatheGeometry(pts, segments);
}

/** H-section connecting rod outline extruded with a bevel. Big end at +X, length = centre distance. */
export function connectingRod(length: number, bigEnd: number, smallEnd: number, thickness: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const web = smallEnd * 0.55;
  s.moveTo(0, -smallEnd);
  s.absarc(0, 0, smallEnd, -Math.PI / 2, Math.PI / 2, true);
  s.lineTo(length * 0.35, web);
  s.lineTo(length - bigEnd * 0.9, bigEnd * 0.75);
  s.absarc(length, 0, bigEnd, Math.PI * 0.75, -Math.PI * 0.75, true);
  s.lineTo(length * 0.35, -web);
  s.closePath();
  const pin = new THREE.Path();
  pin.absarc(0, 0, smallEnd * 0.55, 0, Math.PI * 2, false);
  const crank = new THREE.Path();
  crank.absarc(length, 0, bigEnd * 0.68, 0, Math.PI * 2, false);
  s.holes.push(pin, crank);
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness * 0.7, bevelEnabled: true, bevelThickness: thickness * 0.15, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -thickness * 0.35);
  return g;
}

/** Crank web (counterweighted throw) extruded along Z, pivot at origin, pin at +Y distance `throwR`. */
export function crankWeb(throwR: number, width: number, thickness: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, throwR, width * 0.42, 0, Math.PI, false);
  s.absarc(0, -throwR * 0.35, width * 0.95, Math.PI, Math.PI * 2, false);
  s.closePath();
  return extrudeProfile(s, thickness, 0.002, 16);
}

/** Spur gear with simple trapezoidal teeth and a bore, extruded along Z. */
export function spurGear(pitchRadius: number, teeth: number, width: number, bore: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const add = pitchRadius * 0.08;
  const ded = pitchRadius * 0.1;
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = i % 4 === 1 || i % 4 === 2 ? pitchRadius + add : pitchRadius - ded;
    if (i === 0) s.moveTo(r * Math.cos(a), r * Math.sin(a));
    else s.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  const h = new THREE.Path();
  h.absarc(0, 0, bore, 0, Math.PI * 2, false);
  s.holes.push(h);
  return extrudeProfile(s, width, 0.0015, 4);
}

/** Clutch / flywheel disc with friction ring step (lathe along Y). */
export function clutchPack(radius: number, thickness: number, segments = 32): THREE.BufferGeometry {
  const t = thickness / 2;
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(radius * 0.25, -t),
      new THREE.Vector2(radius * 0.95, -t),
      new THREE.Vector2(radius, -t * 0.6),
      new THREE.Vector2(radius, t * 0.6),
      new THREE.Vector2(radius * 0.95, t),
      new THREE.Vector2(radius * 0.6, t),
      new THREE.Vector2(radius * 0.55, t * 1.6),
      new THREE.Vector2(radius * 0.25, t * 1.6),
    ],
    segments
  );
}

/** Bell housing / casing shell: lathe profile that tapers from rMax to rMin along Y. */
export function bellHousing(rMax: number, rMin: number, length: number, segments = 32): THREE.BufferGeometry {
  const h = length / 2;
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(rMin * 0.6, h),
      new THREE.Vector2(rMin, h),
      new THREE.Vector2(rMin * 1.04, h - 0.01),
      new THREE.Vector2(rMax * 0.92, -h * 0.4),
      new THREE.Vector2(rMax, -h + 0.02),
      new THREE.Vector2(rMax * 1.04, -h),
      new THREE.Vector2(rMax * 0.6, -h),
    ],
    segments
  );
}

/** Coil spring as a true helix tube along Y. */
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor(private r: number, private h: number, private turns: number) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * this.turns * Math.PI * 2;
    return target.set(this.r * Math.cos(a), (t - 0.5) * this.h, this.r * Math.sin(a));
  }
}
export function coilSpring(radius: number, height: number, turns: number, wire: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new Helix(radius, height, turns), Math.ceil(turns * 24), wire, 8, false);
}

/** Tube through points (Catmull-Rom). */
export function tubeThrough(points: THREE.Vector3[], radius: number, segments = 32, radial = 10): THREE.BufferGeometry {
  if (points.length < 2) return new THREE.BufferGeometry();
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  return new THREE.TubeGeometry(curve, segments, radius, radial, false);
}

/** Straight tube between two points (for frame members), with rounded joints left to neighbours. */
export function strut(a: THREE.Vector3, b: THREE.Vector3, radius: number, radial = 10): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, radius, radial, false);
}

/** Carbon-ceramic style brake caliper: arched monobloc body extruded with bevel, centred on the disc axis. */
export function caliper(discRadius: number, span: number, width: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const r0 = discRadius - 0.035;
  const r1 = discRadius + 0.03;
  const a0 = Math.PI / 2 - span / 2;
  const a1 = Math.PI / 2 + span / 2;
  s.absarc(0, 0, r1, a0, a1, false);
  s.absarc(0, 0, r0, a1, a0, true);
  s.closePath();
  return extrudeProfile(s, width, 0.006, 24);
}

/** Upright / hub carrier outline (extruded with bevel), centred on the wheel axis. */
export function upright(height: number, width: number, thickness: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.25, -height / 2);
  s.quadraticCurveTo(width * 0.5, -height * 0.45, width * 0.4, 0);
  s.quadraticCurveTo(width * 0.45, height * 0.45, width * 0.1, height / 2);
  s.lineTo(-width * 0.15, height / 2);
  s.quadraticCurveTo(-width * 0.5, 0, -width * 0.25, -height / 2);
  const bore = new THREE.Path();
  bore.absarc(0.0, 0, width * 0.22, 0, Math.PI * 2, false);
  s.holes.push(bore);
  return extrudeProfile(s, thickness, 0.005, 16);
}

/** Radiator: rounded frame with an open core window (extruded). */
export function radiatorFrame(w: number, h: number, depth: number): THREE.BufferGeometry {
  const s = roundedRectShape(w, h, 0.02);
  const hole = roundedRectShape(w - 0.05, h - 0.05, 0.01);
  s.holes.push(new THREE.Path(hole.getPoints(12)));
  return extrudeProfile(s, depth, 0.004);
}

/** Radiator core: corrugated fin sheet (zig-zag outline extruded). */
export function corrugatedCore(w: number, h: number, depth: number, pitch = 0.012): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const n = Math.max(4, Math.floor(w / pitch));
  const amp = depth * 0.5;
  s.moveTo(-w / 2, -amp);
  for (let i = 1; i <= n; i++) s.lineTo(-w / 2 + (w * i) / n, i % 2 ? amp : -amp);
  for (let i = n; i >= 0; i--) s.lineTo(-w / 2 + (w * i) / n, (i % 2 ? amp : -amp) + 0.0012);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.center();
  g.rotateX(Math.PI / 2);
  return g;
}

/** Silencer can: elliptical cross-section extruded with a generous bevel, length along Z. */
export function silencer(rx: number, ry: number, length: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
  return extrudeProfile(s, length, Math.min(rx, ry) * 0.25, 24);
}
