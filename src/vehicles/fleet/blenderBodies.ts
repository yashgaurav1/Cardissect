import registry from '../../data/blenderBodies.json';
import type { FleetPart } from './fleetTypes';
import { publicUrl } from '../../utils/publicUrl';

/** Written by scripts/blender-build.ts: cars whose bodywork was modelled in Blender. */
export interface BlenderBodyEntry {
  version: string;
  /** Parts of the generic drawing that this car's own body does not have. */
  drop: string[];
  /** Generic cabin parts that would stick out through this body, so they are left out of the Outside view. */
  poke?: string[];
  /** Version of the car's own mechanical parts, for cars that have them. */
  mechanics?: string;
}

const BODIES = registry as Record<string, BlenderBodyEntry>;
export const BLENDER_BODY_SLUGS: readonly string[] = Object.keys(BODIES);

export const blenderBodyOf = (slug: unknown): BlenderBodyEntry | null => BODIES[String(slug)] ?? null;
export const hasBlenderBody = (slug: string | null | undefined): boolean => !!slug && slug in BODIES;

/** Cars whose engine, gearbox, suspension, brakes and cooling were modelled one by one (see scripts/blender-build.ts). */
export const MECHANICS_SLUGS: readonly string[] = ['ferrari-f40', 'mclaren-f1', 'porsche-959'];
export const hasMechanics = (slug: unknown): boolean => MECHANICS_SLUGS.includes(String(slug));

export function mechanicsUrl(slug: string, low: boolean): string {
  return publicUrl(`/models/${slug}/mechanics${low ? '.low' : ''}.glb?v=${BODIES[slug].mechanics}`);
}

/** Bodywork and wings come from the Blender file; everything else is still the illustrative layout. */
export const isBodywork = (p: Pick<FleetPart, 'system' | 'name'>): boolean => p.system === '15' || (p.system === '65' && !/^Underbody fan/.test(p.name)); // the fans sit among the mechanics

export function blenderBodyUrl(slug: string, low: boolean): string {
  return publicUrl(`/models/${slug}/body${low ? '.low' : ''}.glb?v=${BODIES[slug].version}`);
}

/** Notes each part's own id, then takes out the generic body parts the modelled car does not have. */
export function keepBlenderParts(parts: FleetPart[], body: BlenderBodyEntry | null): void {
  for (const p of parts) p.genericId = p.id;
  if (!body) return;
  const gone = new Set(body.drop);
  parts.splice(0, parts.length, ...parts.filter((p) => !(isBodywork(p) && gone.has(p.id))));
}
