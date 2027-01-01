import type { Rec } from './fleetTypes';
import { getFleetModel } from './fleetModel';
import { deriveContext } from './fleetContext';
import { fleetPaint } from './carStyle';
import { wingTop } from './bodySurface';
import sideOutlines from '../../data/sideOutlines.json';

type Loops = [number, number][][];
/** Side views traced from the 3D bodies (scripts/side-outlines.ts). */
const TRACED = sideOutlines as unknown as Record<string, { body: Loops; glass: Loops; door: Loops }>;

/** Side view of one car as SVG data, in centimetres on a canvas shared by every car, so sizes compare directly. */
export interface Silhouette {
  body: string;
  glass: string | null;
  wing: string | null;
  wheels: { x: number; y: number; r: number; rim: number }[];
  paint: string;
  /** Shut line of the door, where the body was traced from the car's 3D model. */
  door?: string;
}
export const SILHOUETTE_VIEW = { w: 620, h: 210, ground: 198 };

const n = (v: number) => Math.round(v * 10) / 10;

/** Drawn from the same body profile as the 3D view (published length, height, wheelbase and tyre sizes). Build time only. */
export function silhouetteOf(record: Rec): Silhouette {
  const model = getFleetModel(record);
  const c = deriveContext(record);
  const body = model.parts.find((p) => p.shape.kind === 'body');
  const stations = body?.shape.kind === 'body' ? body.shape.stations : [];
  const offset = (SILHOUETTE_VIEW.w - (c.tail - c.nose) * 100) / 2 - c.nose * 100;
  const X = (z: number) => n(z * 100 + offset);
  const Y = (y: number) => n(SILHOUETTE_VIEW.ground - y * 100);
  const pt = (z: number, y: number) => `${X(z)} ${Y(y)}`;

  const top = stations.filter((_, i) => i % 2 === 0 || i > stations.length - 4);
  const sill = c.gc + 0.04;
  const arch = (z0: number, r: number) => {
    const R = r + 0.03;
    const half = Math.sqrt(Math.max(0.01, R * R - (r - sill) ** 2));
    return `L${pt(z0 + half, sill)}A${n(R * 100)} ${n(R * 100)} 0 1 0 ${pt(z0 - half, sill)}`;
  };
  const first = stations[0];
  const last = stations[stations.length - 1];
  const path = `M${pt(first.z, first.bottom)}L${top.map((s) => pt(s.z, wingTop(s))).join('L')}L${pt(last.z, last.bottom)}L${pt(last.z - 0.08, sill)}${arch(c.zR, c.tyreR.r)}${arch(c.zF, c.tyreF.r)}L${pt(first.z + 0.08, sill)}Z`;

  const side = model.parts.find((p) => p.assembly === 'Glazing' && p.side === 'L');
  const rows = side?.shape.kind === 'grid' ? side.shape.pts.filter((_, i, a) => i % 3 === 0 || i === a.length - 1) : null;
  const glass = rows ? `M${rows.map((r) => pt(r[0][2], r[0][1])).join('L')}L${[...rows].reverse().map((r) => pt(r[r.length - 1][2], r[r.length - 1][1])).join('L')}Z` : null;

  const w = model.parts.find((p) => p.system === '65' && p.shape.kind === 'airfoil' && p.pos[2] > 0);
  const post = model.parts.find((p) => /stanchion/i.test(p.name));
  const wing = w?.shape.kind === 'airfoil'
    ? `M${pt(w.pos[2] - w.shape.chord / 2, w.pos[1])}L${pt(w.pos[2] + w.shape.chord / 2, w.pos[1] + 0.03)}${post ? `M${pt(w.pos[2], post.pos[1])}L${pt(w.pos[2], w.pos[1])}` : ''}`
    : null;
  const traced = TRACED[record.id];
  const loops = (l: Loops) => l.map((r) => `M${r.map(([z, y]) => pt(z / 100, y / 100)).join('L')}Z`).join('');
  return {
    body: traced ? loops(traced.body) : path,
    glass: traced ? loops(traced.glass) : glass,
    wing: traced ? null : wing,
    ...(traced?.door.length ? { door: loops(traced.door) } : {}),
    wheels: [[c.zF, c.tyreF] as const, [c.zR, c.tyreR] as const].map(([z, t]) => ({ x: X(z), y: Y(t.r), r: n(t.r * 100), rim: n(t.rim * 100) })),
    paint: fleetPaint(record.id),
  };
}
