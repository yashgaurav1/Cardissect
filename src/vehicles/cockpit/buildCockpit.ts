import * as THREE from 'three';
import type { FleetPart } from '../fleet/fleetTypes';
import type { CockpitStyle } from './cockpitStyle';
import { dashboard, type LivePanel } from './dashboard';
import { door, pedals, seat, tunnel } from './cabinFurniture';
import { gather, placed, plate, tube, type Piece, type V3 } from './cabinSurfaces';
import { paddles, steeringWheel } from './steeringWheel';

export interface CockpitModel {
  pieces: Piece[];
  /** The wheel in its own frame, so it can turn. */
  wheel: { pieces: Piece[]; at: V3; rot: V3; part: string } | null;
  panels: LivePanel[];
}

/**
 * The cabin of one car: its layout (where seats, dashboard and wheel sit) comes from the car's own parts, and its look from the style.
 * hideDriverSeat leaves out the seat the camera sits in.
 */
export function buildCockpit(parts: FleetPart[], style: CockpitStyle, { together = false, hideDriverSeat = false, manual = false, year = 2020 as number | null } = {}): CockpitModel {
  const pieces: Piece[] = [];
  const panels: LivePanel[] = [];
  const wheelPart = parts.find((p) => p.system === '80' && p.shape.kind === 'ring');
  const dash = parts.find((p) => p.shape.kind === 'dash');
  const driverX = wheelPart?.pos[0] ?? 0;
  const middle = Math.abs(driverX) < 0.1;
  const electric = !parts.some((p) => p.system === '20');
  const named = (name: RegExp) => parts.find((p) => p.system === '80' && name.test(p.genericId ?? '') || (p.system === '80' && name.test(p.name)));

  const console_ = named(/centre console/i);
  const glass = parts.filter((p) => p.assembly === 'Glazing' && p.shape.kind === 'grid').map((p) => ({ p, pts: (p.shape as { pts: V3[][] }).pts.flat().map((v) => v.map((n, i) => n + p.pos[i]) as V3) }));
  const sill = (side: string) => Math.min(...glass.filter((g) => g.p.side === side).flatMap((g) => g.pts.map((v) => v[1])));
  if (dash?.shape.kind === 'dash') {
    const foot = glass.filter((g) => g.p.side === 'C').flatMap((g) => g.pts).sort((a, b) => a[2] - b[2])[0];
    const top = console_?.shape.kind === 'block' ? console_.pos[1] + console_.shape.h / 2 : dash.pos[1] - 0.25;
    const made = dashboard(style, {
      dash: dash.id,
      cluster: parts.find((p) => /^Instrument cluster/.test(p.name))?.id ?? dash.id,
      screen: parts.find((p) => p.name === 'Central display')?.id ?? dash.id,
      x: dash.pos[0], y: dash.pos[1], z: dash.pos[2], w: dash.shape.w, driverX, electric,
      screenFoot: foot ? [Math.min(-0.2, foot[2] - dash.pos[2] - 0.02), Math.min(0.34, foot[1] - dash.pos[1] - 0.02)] : [-0.25, 0.04], tunnelTop: top - dash.pos[1],
    });
    pieces.push(...made.pieces);
    panels.push(...made.panels);
  }
  for (const p of parts) {
    if (p.shape.kind === 'seat') {
      const own = Math.abs(p.pos[0] - driverX) < 0.05 && wheelPart && p.pos[2] - wheelPart.pos[2] < 0.9;
      if (own && hideDriverSeat) continue;
      pieces.push(...seat(p.id, style, p.shape.w, p.shape.base, p.shape.back).map((q) => ({ ...q, geometry: placed(q.geometry, p.pos) })));
    } else if (p.system === '80' && /door card/i.test(p.name) && p.shape.kind === 'block') {
      const side = p.pos[0] < 0 ? -1 : 1;
      // From the floor up to the window sill
      const low = p.pos[1] - p.shape.h / 2;
      const edge = sill(side < 0 ? 'L' : 'R');
      const h = Number.isFinite(edge) ? Math.min(0.72, Math.max(p.shape.h, edge - low - 0.004)) : p.shape.h;
      pieces.push(...door(p.id, style, side, p.pos[0] - side * (p.shape.w / 2), low + h / 2, p.pos[2], h, p.shape.d));
    }
  }
  if (console_?.shape.kind === 'block') {
    const { w, h, d } = console_.shape;
    const lever = named(/gear selector/i)?.id ?? console_.id;
    // A driver in the middle has the lever at the right hand instead
    const at: V3 = middle ? [0.3, console_.pos[1], console_.pos[2] + 0.02] : console_.pos;
    pieces.push(...tunnel(console_.id, lever, style, at, middle ? 0.1 : w, h, d, electric));
  }
  const box = named(/pedal/i);
  if (box) pieces.push(...pedals(box.id, [box.pos[0], box.pos[1], box.pos[2] + 0.05], !electric && manual));

  // Carpet over the floor, and a trimmed wall behind the last row of seats
  const floor = parts.find((p) => p.genericId === '10-10-C-floor-pan' || p.name === 'Floor pan and tub');
  const seats = parts.filter((p) => p.shape.kind === 'seat');
  if (floor?.shape.kind === 'block' && seats.length) {
    const { w, h, d } = floor.shape;
    const back = Math.max(floor.pos[2] + d / 2 - 0.1, ...seats.map((p) => p.pos[2] + 0.62));
    const front = floor.pos[2] - d / 2;
    const top = floor.pos[1] + h / 2;
    pieces.push({ finish: 'carpet', part: floor.id, geometry: placed(plate(w * 1.08, back - front, 0.02, 0.012), [floor.pos[0], top + 0.008, (front + back) / 2], [-Math.PI / 2, 0, 0]) });
    const wall = parts.find((p) => p.name === 'Rear bulkhead')?.id ?? floor.id;
    const rise = Math.max(0.3, Math.min(...seats.map((p) => p.pos[1] + (p.shape.kind === 'seat' ? p.shape.back : 0.6) * 0.78)) - top);
    pieces.push({ finish: 'lower', part: wall, geometry: placed(plate(w * 1.08, rise, 0.03, 0.03, 0.01), [floor.pos[0], top + rise / 2, back], [-0.12, 0, 0]) });
    pieces.push({ finish: 'carpet', part: wall, geometry: placed(plate(w * 1.08, 0.5, 0.02, 0.014), [floor.pos[0], top + rise, back + 0.27], [-Math.PI / 2, 0, 0]) });
  }

  if (wheelPart) { // shroud and stalks on the column behind the wheel, in the wheel's own frame but not turning with it
    const q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(wheelPart.rot ?? [0, 0, 0]))).setPosition(...wheelPart.pos);
    const fix = (finish: Piece['finish'], g: THREE.BufferGeometry) => pieces.push({ finish, part: wheelPart.id, geometry: g.applyMatrix4(q) });
    fix('upper', placed(plate(0.085, 0.07, 0.026, 0.15, 0.008), [0, -0.004, -0.115]));
    if (!manual && !electric && style.wheel !== 'vintage') for (const p of paddles(style.wheel, wheelPart.shape.kind === 'ring' ? wheelPart.shape.r : 0.18)) fix(p.finish, p.geometry);
    for (const sx of [-1, 1]) fix('dark', tube([[sx * 0.035, 0, -0.07], [sx * 0.075, 0.004, -0.068], [sx * 0.118, 0.012, -0.062]], 0.0052, 12, 8));
  }

  const join = (list: Piece[]) => gather(together ? list.map((p) => ({ ...p, part: 'cabin' })) : list);
  return {
    pieces: join(pieces),
    panels,
    wheel: wheelPart ? { part: wheelPart.id, at: wheelPart.pos, rot: wheelPart.rot ?? [0, 0, 0], pieces: gather(steeringWheel(style.wheel, (wheelPart.shape.kind === 'ring' ? wheelPart.shape.r : 0.18) * (style.wheel === 'grand' ? 1.1 : style.wheel === 'vintage' ? 1.04 : 1), (year ?? 2020) >= 2000)) } : null,
  };
}
