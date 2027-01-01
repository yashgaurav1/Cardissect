import type { VehicleRecord } from '../../types/vehicle';
import { createBodySurface } from './bodySurface';
import { getFleetModel } from './fleetModel';
import { hasDedicatedModule } from '../dedicated';

/** Driver's eye in the 911's own left-hand-drive cabin. */
const EYE_911: [number, number, number] = [-0.375, 1.045, -0.02];

/** Where the driver's eyes are: above the driver's seat, a little ahead of its headrest. */
export function driverEye(vehicle: VehicleRecord, slug: string): [number, number, number] {
  if (hasDedicatedModule(slug)) return EYE_911;
  const { parts } = getFleetModel(vehicle);
  const wheel = parts.find((p) => p.system === '80' && p.shape.kind === 'ring'); // names come from the record, so go by shape
  const seat = parts.find((p) => p.shape.kind === 'seat' && Math.abs(p.pos[0] - (wheel?.pos[0] ?? 0)) < 0.05);
  const body = parts.find((p) => p.shape.kind === 'body');
  if (seat?.shape.kind !== 'seat' || !wheel || body?.shape.kind !== 'body') return [0, 1, 0];
  const z = Math.max(seat.pos[2] + 0.12, wheel.pos[2] + 0.52); // at arm's length from the wheel, even in a short cabin
  const roof = createBodySurface(body.shape.stations).at(z).top - 0.12;
  return [seat.pos[0], Math.min(roof, Math.max(seat.pos[1] + seat.shape.back + 0.08, wheel.pos[1] + 0.24)), z];
}
