import { DoorKinematicType } from '../stores/vehicleStore';
import { VehicleRecord } from '../types/vehicle';

export function detectDoorKinematicType(vehicle?: VehicleRecord | null): DoorKinematicType {
  if (!vehicle) return 'conventional';
  const id = vehicle.id.toLowerCase();
  const make = vehicle.make.toLowerCase();
  const notes = vehicle.partsTree?.find((p) => p.systemCode === '15')?.material?.toLowerCase() || '';

  // Gullwing
  if (
    id.includes('300-sl') ||
    id.includes('clk-gtr') ||
    id.includes('valkyrie') ||
    id.includes('huayra')
  ) {
    return 'gullwing';
  }

  // Dihedral Synchro-Helix / Butterfly
  if (
    make.includes('mclaren') ||
    id.includes('laferrari') ||
    id.includes('f80') ||
    id.includes('t50') ||
    id.includes('mc20') ||
    id.includes('amg-one')
  ) {
    return 'dihedral';
  }

  // Coach / Welcome Suicide Doors
  if (
    make.includes('rolls-royce') ||
    id.includes('purosangue')
  ) {
    return 'coach';
  }

  // Scissor
  if (
    id.includes('revuelto') ||
    id.includes('aventador') ||
    id.includes('murcielago') ||
    id.includes('countach') ||
    id.includes('diablo')
  ) {
    return 'scissor';
  }

  return 'conventional';
}
