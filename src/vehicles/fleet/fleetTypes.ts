import type { SpokeStyle } from './carStyle';
import type { AnatomyNode } from '../../types/anatomy';

/**
 * Illustrative dissection for any car in the fleet, built only from its own record:
 * published dimensions, layout, engine architecture, bore/stroke, tyres, brakes, battery.
 * Nothing here is a model of the real car. Where a figure is missing, a typical value is
 * used and listed in `defaultsUsed` so the UI can say so.
 *
 * Frame: metres, X across (+X = right-hand side), Y up (ground at 0), Z along the car,
 * front axle at -wheelbase/2, rear axle at +wheelbase/2 (front is -Z).
 */

export type Vec3 = [number, number, number];
export type Side = 'C' | 'L' | 'R' | 'FL' | 'FR' | 'RL' | 'RR';

export type ShapeSpec =
  | { kind: 'block'; w: number; h: number; d: number; r?: number }
  | { kind: 'shaft'; r: number; len: number } // along Y before rotation
  | { kind: 'pipe'; r: number; len: number; wall?: number } // hollow rolled-lip pipe along Y, open at +Y
  | { kind: 'capsule'; r: number; len: number } // along Y before rotation
  | { kind: 'disc'; r: number; t: number; hole?: number } // axis X
  | { kind: 'tyre'; r: number; w: number; rim: number } // axis X
  | { kind: 'rim'; r: number; w: number; side?: 'L' | 'R'; spokes?: number; style?: SpokeStyle } // axis X
  | { kind: 'piston'; r: number; h: number } // axis Y, crown +Y
  | { kind: 'rod'; len: number; big: number; small: number; t: number } // small end at origin, big end at +X
  | { kind: 'tube'; pts: Vec3[]; r: number } // points relative to the part position
  | { kind: 'spring'; r: number; h: number; turns: number; wire: number } // axis Y
  | { kind: 'caliper'; discR: number; w: number } // axis X
  | { kind: 'upright'; h: number; w: number; t: number } // axis X
  | { kind: 'radiator'; w: number; h: number; d: number } // core faces Z
  | { kind: 'silencer'; rx: number; ry: number; len: number } // along Z
  | { kind: 'clutch'; r: number; t: number } // axis Y before rotation
  | { kind: 'ring'; r: number; tube: number } // torus in XY plane (steering wheel)
  | { kind: 'seat'; w: number; base: number; back: number }
  | { kind: 'crank'; len: number; throwR: number; pitch: number; pins: { z: number; angle: number }[] } // axis Z
  | { kind: 'cam'; r: number; len: number; lobes: { z: number; angle: number }[] } // axis Z
  | { kind: 'dash'; w: number; h: number; d: number; cowlX: number }
  | { kind: 'grid'; pts: Vec3[][] }
  | { kind: 'panel'; pts: Vec3[][] } // double-sided body panel following the envelope
  | { kind: 'airfoil'; chord: number; span: number; t: number } // span along X, chord along Z
  | { kind: 'body'; stations: BodyStation[] };

export interface BodyStation {
  z: number;
  halfWidth: number;
  top: number;
  bottom: number;
  archCutout?: number;
  /** Optional axle geometry so the lofted wheel well recesses smoothly in 2D (z, y) instead of per-station. */
  archZ?: number;
  archR?: number;
  archCenterY?: number;
  /** How strongly this section narrows toward the top (more through the cabin). */
  tumble?: number;
  /** Share of the height at which the flank turns into the top; higher over the wheels, which gives them wings. */
  shoulder?: number;
  /** Exponent of the upper section: low is round, high is sharp-edged. */
  power?: number;
  /** How far the outer part of the top (the wings) stands above the centre line, in metres. */
  crest?: number;
}

export type MotionRole = 'crank' | 'piston' | 'rod' | 'cam' | 'valve' | 'wheel' | 'none';

export type FleetGeometryKind =
  | 'turbocharger'
  | 'engine-block'
  | 'brake-disc'
  | 'brake-caliper'
  | 'wheel-rim'
  | 'tyre'
  | 'gearbox'
  | 'exhaust-silencer'
  | 'catalytic-converter'
  | 'exhaust-pipe'
  | 'battery-pack'
  | 'electric-motor'
  | 'chassis-monocoque'
  | 'suspension-damper'
  | 'suspension-wishbone'
  | 'steering-rack'
  | 'cooling-radiator'
  | 'seat'
  | 'radiator-grille'
  | 'body-envelope'
  | 'glazing'
  | 'differential'
  | 'drive-shaft'
  | 'propeller-shaft'
  | 'fuel-tank'
  | 'fuel-pump'
  | 'crankshaft'
  | 'connecting-rod'
  | 'piston'
  | 'cylinder-head'
  | 'intake-plenum'
  | 'structure-rail'
  | 'steering-wheel'
  | 'instrument-cluster'
  | 'control-unit'
  | 'cockpit'
  | 'door'
  | 'body-panel'
  | 'rear-wing'
  | 'diffuser';

export interface FleetPart {
  /** Overrides the neutral tone its material would give it. */
  tone?: string;
  id: string;
  /** The id before a record entry renamed it. Blender bodies name their nodes with this one. */
  genericId?: string;
  name: string;
  system: string;
  assembly: string;
  side: Side;
  /** Body part finish other than paint: dark trim, satin metallic brightwork, headlamp lens or tail lamp lens. */
  finish?: 'trim' | 'metal' | 'lamp' | 'tail';
  shape: ShapeSpec;
  pos: Vec3;
  rot?: Vec3;
  /** Offset at the Systems level (whole system moves). */
  sys: Vec3;
  /** Extra offset at the Parts level (part leaves its assembly). */
  part: Vec3;
  /**
   * Slider-crank data: `phase` is crank pin angle minus bank angle; `yaw` turns the engine across the car.
   * A valve moves up to `lift` along `dir`, most at crank angle `phase` of the two-turn cycle.
   */
  motion?: { role: MotionRole; dir?: Vec3; phase?: number; throw?: number; rodLen?: number; bank?: number; yaw?: number; lift?: number };
  /** The part's own name, kept when a record entry renames it. */
  baseName?: string;
  /** Set when this geometry stands for a part listed in the car's own record. */
  recordId?: string;
  /** Authoritative geometry kind for function and sizing resolution. */
  geomKind?: FleetGeometryKind;
}

export interface FleetModel {
  slug: string;
  parts: FleetPart[];
  anatomy: AnatomyNode;
  defaultsUsed: string[];
  summary: string;
  lengthM: number;
}

export const FLEET_SYSTEM_NAMES: Record<string, string> = {
  '10': 'Structure',
  '15': 'Body',
  '65': 'Aerodynamics',
  '20': 'Engine',
  '25': 'Electric drive',
  '30': 'Transmission and driveline',
  '35': 'Exhaust',
  '40': 'Suspension',
  '45': 'Steering',
  '50': 'Brakes',
  '55': 'Wheels and tyres',
  '60': 'Cooling',
  '70': 'Fuel',
  '75': 'Electrical and electronics',
  '80': 'Interior',
  '85': 'Climate (HVAC)',
};

// ---------------------------------------------------------------------------------------------
// Record helpers (read defensively: records differ in which figures are published)
// ---------------------------------------------------------------------------------------------

export type Rec = Record<string, any>;

export function fig(x: unknown): number | null {
  if (typeof x === 'number' && Number.isFinite(x)) return x;
  if (x && typeof x === 'object' && 'value' in (x as Rec)) {
    const n = (x as Rec).value;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
  }
  return null;
}

export function parseTyre(spec: unknown): { w: number; r: number; rim: number } | null {
  if (typeof spec !== 'string') return null;
  const m = spec.match(/(\d{3})\s*\/\s*(\d{2})\s*[A-Z]*\s*R?\s*(\d{2})/i);
  if (!m) return null;
  const w = Number(m[1]) / 1000;
  const rim = (Number(m[3]) * 0.0254) / 2;
  return { w, rim, r: rim + w * (Number(m[2]) / 100) };
}

export const CYLINDERS: Record<string, number> = { 'Flat-6': 6, I6: 6, V6: 6, V8: 8, V10: 10, V12: 12, W16: 16, V16: 16 };
export const deg = (d: number) => (d * Math.PI) / 180;
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
