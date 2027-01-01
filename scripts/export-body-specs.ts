/** Writes blender/specs/fleet.json: the record's dimensions and drawing traits that the Blender body builder starts from. */
import fs from 'node:fs';
import path from 'node:path';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';
import { deriveContext } from '../src/vehicles/fleet/fleetContext';
import { bodyShape } from '../src/vehicles/fleet/fleetBody';
import { buildFleetModel } from '../src/vehicles/fleet/fleetModel';
import { isBodywork } from '../src/vehicles/fleet/blenderBodies';

const ROOT = path.resolve(__dirname, '..');
const out: Record<string, unknown> = {};
for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
  const c = deriveContext(record as never);
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const parts = buildFleetModel(record as never, null).parts;
  const wheel = (side: string) => {
    const t = parts.find((p) => p.shape.kind === 'tyre' && p.side === side)!;
    const s = t.shape as { r: number; w: number };
    return { r: r(s.r), w: r(s.w), x: r(Math.abs(t.pos[0])), h: r(t.pos[1]) };
  };
  out[record.id as string] = {
    L: r(c.tail - c.nose), W: r(c.W), H: r(c.H), gc: r(c.gc), nose: r(-c.nose), axF: r(c.zF - c.nose), axR: r(c.zR - c.nose),
    front: wheel('FR'), rear: wheel('RR'), ...bodyShape(c),
    ids: parts.filter(isBodywork).map((p) => p.genericId),
  };
  void slug;
}
fs.mkdirSync(path.join(ROOT, 'blender/specs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'blender/specs/fleet.json'), JSON.stringify(out, null, 1));
console.log(`${Object.keys(out).length} cars`);
