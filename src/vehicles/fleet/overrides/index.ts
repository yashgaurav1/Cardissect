import { VehicleOverride } from '../../../types/vehicleOverride';

/**
 * Registry of canonical vehicle dimension and layout overrides.
 * Every override requires an exact, word-for-word quote verified against its cited source document.
 * Unverified overrides are forbidden and fall back to the labelled illustrative default.
 */
const OVERRIDES_MAP: Record<string, VehicleOverride> = {};

export function getVehicleOverride(slug: string): VehicleOverride | null {
  return OVERRIDES_MAP[slug] ?? null;
}
