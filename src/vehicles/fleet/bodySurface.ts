import type { BodyStation, Vec3 } from './fleetTypes';

/** Exponents and shoulder height of the body cross-section; bodyEnvelope and every panel share them. */
export const BODY_P_UPPER = 4.0;
export const BODY_P_LOWER = 5.5;
export const BODY_SHOULDER = 0.56;
/** How strongly the section narrows toward the roof; a station's own `tumble` overrides it. */
export const BODY_TUMBLE = 0.28;

export const BODY_TUMBLE_POW = 1.8;

/** Key points along the car, set by the body profile and used to place glass and closures. */
export interface BodyLayout {
  cowlZ: number;
  roofStart: number;
  roofEnd: number;
  /** Where the rear window ends and the decklid begins. */
  rearGlassEnd: number;
  /** Height of the belt line: doors end and side glass begins here. */
  beltY: number;
  fourDoors: boolean;
}

const LIFT = 0.006;

/** Height of the top at a share `u` of the half width: the wings rise over the outer part. */
export const localTop = (s: BodyStation, u: number): number => {
  if (!s.crest) return s.top;
  const t = Math.min(1, Math.max(0, (u - 0.38) / 0.3));
  return s.top + s.crest * t * t * (3 - 2 * t);
};
/** Top of the wings, or of the centre line where there are none. */
export const wingTop = (s: BodyStation): number => s.top + (s.crest ?? 0);

/** Lets panels and glass lie on the body envelope's real surface instead of near it. */
export function createBodySurface(stations: BodyStation[]) {
  const at = (z: number): BodyStation => {
    for (let k = 0; k < stations.length - 1; k++) {
      const a = stations[k];
      const b = stations[k + 1];
      if (z >= a.z && z <= b.z) {
        const u = (z - a.z) / Math.max(1e-4, b.z - a.z);
        const mix = (p: number, q: number) => p + (q - p) * u;
        return {
          z,
          halfWidth: mix(a.halfWidth, b.halfWidth),
          top: mix(a.top, b.top),
          bottom: mix(a.bottom, b.bottom),
          tumble: mix(a.tumble ?? BODY_TUMBLE, b.tumble ?? BODY_TUMBLE),
          shoulder: mix(a.shoulder ?? BODY_SHOULDER, b.shoulder ?? BODY_SHOULDER),
          power: mix(a.power ?? BODY_P_UPPER, b.power ?? BODY_P_UPPER),
          crest: mix(a.crest ?? 0, b.crest ?? 0),
        };
      }
    }
    return z < stations[0].z ? stations[0] : stations[stations.length - 1];
  };
  const shoulderOf = (s: BodyStation) => s.bottom + (s.top - s.bottom) * (s.shoulder ?? BODY_SHOULDER);
  /** Half-width of the plain section (no wings) at height y. */
  const plainX = (s: BodyStation, y: number) => {
    const shoulder = shoulderOf(s);
    const up = y >= shoulder;
    const p = up ? s.power ?? BODY_P_UPPER : BODY_P_LOWER;
    const h = up ? (y - shoulder) / Math.max(1e-3, s.top - shoulder) : (shoulder - y) / Math.max(1e-3, shoulder - s.bottom);
    const sn = Math.pow(Math.min(1, h), p / 2);
    const x = Math.pow(Math.sqrt(Math.max(0, 1 - sn * sn)), 2 / p) * s.halfWidth;
    return up ? x * (1 - (s.tumble ?? BODY_TUMBLE) * Math.pow(sn, BODY_TUMBLE_POW)) : x;
  };
  /** Half-width of the section at height y, measured to the outer side of a raised wing. */
  const sideX = (s: BodyStation, y: number) => {
    const shoulder = shoulderOf(s);
    if (!s.crest || y <= shoulder) return plainX(s, y);
    // Walk the section by its plain height; the real height rises with it until the wing's crest at 0.68
    let lo = shoulder;
    let hi = s.top;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (plainX(s, mid) > s.halfWidth * 0.68) lo = mid;
      else hi = mid;
    }
    const crestAt = lo;
    lo = shoulder;
    hi = crestAt;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (lifted(s, mid) < y) lo = mid;
      else hi = mid;
    }
    // Above the wing only the centre of the car is this high
    return y > lifted(s, crestAt) && y <= s.top ? Math.min(plainX(s, y), s.halfWidth * 0.68) : plainX(s, lo);
  };
  /** Real height of the point whose height on the plain section is y. */
  const lifted = (s: BodyStation, y: number) => {
    const shoulder = shoulderOf(s);
    const share = (y - shoulder) / Math.max(1e-3, s.top - shoulder);
    return shoulder + (localTop(s, plainX(s, y) / s.halfWidth) - shoulder) * share;
  };
  /** Height of the upper surface at x (the plain section inverted by bisection; it falls steadily above the shoulder). */
  const topY = (s: BodyStation, x: number) => {
    let lo = shoulderOf(s);
    let hi = s.top;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (plainX(s, mid) > Math.abs(x)) lo = mid;
      else hi = mid;
    }
    return s.crest ? lifted(s, lo) : lo;
  };
  const rowsFor = (len: number) => Math.max(4, Math.ceil(len / 0.05) + 1);

  /** Patch over the top of the body; `edge` is how far up the shoulder-to-top curve its sides reach (1 = centre line). */
  const topPatch = (z0: number, z1: number, edge: number, lift = LIFT): Vec3[][] => {
    const rows = rowsFor(z1 - z0);
    return Array.from({ length: rows }, (_, r) => {
      const z = z0 + ((z1 - z0) * r) / (rows - 1);
      const s = at(z);
      const w = plainX(s, shoulderOf(s) + (s.top - shoulderOf(s)) * edge);
      return Array.from({ length: 31 }, (_, k): Vec3 => {
        const x = ((k / 30) * 2 - 1) * w;
        return [x, topY(s, x) + lift, z];
      });
    });
  };
  /** Patch on one flank between two height lines, facing outward. */
  const sidePatch = (z0: number, z1: number, sx: number, yLow: (s: BodyStation) => number, yHigh: (s: BodyStation) => number, lift = LIFT, step = 0.05): Vec3[][] => {
    const rows = Math.max(4, Math.ceil((z1 - z0) / step) + 1);
    return Array.from({ length: rows }, (_, r) => {
      const z = z0 + ((z1 - z0) * r) / (rows - 1);
      const s = at(z);
      const a = yLow(s);
      const b = Math.max(a + 0.004, yHigh(s));
      const row = Array.from({ length: 11 }, (_, k): Vec3 => {
        const y = a + ((b - a) * k) / 10;
        return [sx * (sideX(s, y) + lift), y, z];
      });
      return sx > 0 ? row.reverse() : row;
    });
  };
  /** Oval (or square) patch on the upper surface, centred on x and z. */
  const spotPatch = (x0: number, z0: number, rx: number, rz: number, square = false, lift = LIFT): Vec3[][] =>
    Array.from({ length: 13 }, (_, r) =>
      Array.from({ length: 13 }, (_, k): Vec3 => {
        const v = r / 6 - 1;
        const u = k / 6 - 1;
        const x = x0 + rx * (square ? u : u * Math.sqrt(1 - (v * v) / 2));
        const z = z0 + rz * (square ? v : v * Math.sqrt(1 - (u * u) / 2));
        return [x, topY(at(z), x) + lift, z];
      })
    );
  return { at, sideX, topY, shoulderOf, topPatch, sidePatch, spotPatch };
}
