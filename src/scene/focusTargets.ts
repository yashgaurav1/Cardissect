import type { FleetPart } from '../vehicles/fleet/fleetTypes';

export type SmartFocusPreset =
  | 'engine_bay'
  | 'wheel_brake'
  | 'engine_crankshaft'
  | 'engine_pistons'
  | 'engine_head'
  | 'engine_valvetrain'
  | 'engine_intake';

export interface SmartFocusPose {
  pos: [number, number, number];
  target: [number, number, number];
}

export const ENGINE_FOCUS_PRESETS: { preset: SmartFocusPreset; label: string }[] = [
  { preset: 'engine_bay', label: 'Complete' },
  { preset: 'engine_crankshaft', label: 'Crankshaft' },
  { preset: 'engine_pistons', label: 'Pistons' },
  { preset: 'engine_head', label: 'Cylinder head' },
  { preset: 'engine_valvetrain', label: 'Valvetrain' },
  { preset: 'engine_intake', label: 'Intake' },
];

/** Flat-6 engine bay focus views anchored to the 911 GT3 RS 20.glb coordinate origin [0, 0.45, 1.35]. */
const FLAT6_POSES: Record<Exclude<SmartFocusPreset, 'wheel_brake'>, SmartFocusPose> = {
  engine_bay: { pos: [1.38, 1.16, 1.94], target: [0, 0.28, 1.38] },
  engine_crankshaft: { pos: [-0.30, 0.36, 1.72], target: [0, 0.36, 1.35] },
  engine_pistons: { pos: [0.46, 0.74, 1.62], target: [0.13, 0.36, 1.36] },
  engine_head: { pos: [0.68, 0.62, 1.72], target: [0.30, 0.38, 1.35] },
  engine_valvetrain: { pos: [0.58, 0.60, 1.56], target: [0.28, 0.40, 1.35] },
  engine_intake: { pos: [0.58, 0.98, 1.92], target: [0, 0.62, 1.38] },
};

/**
 * Computes vehicle-aware smart camera focus poses from each car's live part coordinates:
 * works accurately for mid-, rear-, front-engined ICE cars, hybrids, EVs, and the 911 stand-in GLB.
 */
export function resolveSmartFocus(
  preset: SmartFocusPreset,
  parts: FleetPart[],
  settledExplode: number,
  isHeroStandIn: boolean
): SmartFocusPose | null {
  const sysK = Math.min(1, settledExplode / 0.45);
  const partK = Math.max(0, (settledExplode - 0.45) / 0.55);
  const at = (p: FleetPart): [number, number, number] => [
    p.pos[0] + p.sys[0] * sysK + p.part[0] * partK,
    p.pos[1] + p.sys[1] * sysK + p.part[1] * partK,
    p.pos[2] + p.sys[2] * sysK + p.part[2] * partK,
  ];

  if (preset === 'wheel_brake') {
    if (isHeroStandIn) {
      return { pos: [2.20, 0.46, -1.68], target: [0.84, 0.34, -1.437] };
    }
    const rim = parts.find((p) => p.system === '55' && p.side === 'FR' && p.shape.kind === 'rim');
    if (!rim) return null;
    const [x, y, z] = at(rim);
    return { pos: [x + 1.15, y + 0.24, z - 0.52], target: [x - 0.08, y, z] };
  }

  if (isHeroStandIn) {
    return FLAT6_POSES[preset];
  }

  // Fleet vehicles fall back to framing the engine block / crank / EV battery around the requested sub-system.
  const core =
    parts.find((p) => p.shape.kind === 'crank') ??
    parts.find((p) => p.system === '20' && p.shape.kind === 'block') ??
    parts.find((p) => p.system === '25' && /battery.*tray/i.test(p.baseName ?? p.name));
  if (!core) return null;
  const [x, y, z] = at(core);
  if (core.system === '25') {
    return { pos: [2.6, 2.0, -2.5], target: [x, y + 0.08, z] };
  }
  return { pos: [1.45, y + 1.15, z + (z >= 0 ? 1.5 : -1.5)], target: [x, y + 0.14, z] };
}
