/**
 * Plain-language stories for the 911 GT3 RS (992) workbench. Each sourced detail was checked against
 * the cited page on 2026-11-19. Keep claims to what the source says; describe geometry honestly.
 */

import { getStoriesForVehicle, getStoryForPart } from '../vehicles/stories';
import { PartStory, Evidence, GeometryKind } from '../types/story';
import porscheManifest from '../../public/models/porsche-911-gt3-rs-992/manifest.json';

export type { Evidence, GeometryKind, PartStory };

export const GEOMETRY_NOTE: Record<GeometryKind, string> = {
  'stand-in': 'Shape shown is stand-in geometry from CarConcept, not the Porsche part.',
  illustration: 'Illustrative geometry: shape shown is a procedural illustration laid out from the record, not a scan of the part.',
  none: 'Not modelled: the body model has no geometry for this part.',
};

/** The first component the exhibit points visitors to. */
export const FEATURED_PART_ID = '60-10-C-central-racing-radiator';

export const PART_STORIES: PartStory[] = getStoriesForVehicle('porsche-911-gt3-rs-992');

export function storyFor(partId: string | null | undefined): PartStory | null {
  return getStoryForPart('porsche-911-gt3-rs-992', partId);
}

const GLB_PART_IDS = new Set(porscheManifest.parts.map((p) => p.partId));
// Parts drawn by the procedural generators (src/generators/* and Batched meshes).
const ILLUSTRATED = /^(10-|20-|25-|30-|35-|40-|45-|50-|55-|60-|70-|75-|80-|85-)/;

/** What the visitor is looking at for this part in the 911 workbench. */
export function geometryKindFor(partId: string): GeometryKind {
  const story = storyFor(partId);
  if (story) return story.geometry;
  if (GLB_PART_IDS.has(partId)) return 'illustration';
  if (ILLUSTRATED.test(partId)) return 'illustration';
  return 'none';
}

/** Lowest dissection level at which the part can be seen (0 = outside, 1 = body off/internals). */
export function levelFor(partId: string): 0 | 1 {
  if (partId.startsWith('15-') || partId.startsWith('55-') || partId.startsWith('00-')) {
    return 0;
  }
  if (GLB_PART_IDS.has(partId)) return partId.startsWith('80-') || partId.startsWith('10-80-') ? 1 : 0;
  const kind = geometryKindFor(partId);
  if (kind === 'illustration') return 1;
  return 0;
}

/** True when a figure's citation is a page that no longer resolves or is flagged as dead. */
export function isDeadSource(sourcedOrNote: unknown): boolean {
  if (!sourcedOrNote) return false;
  if (typeof sourcedOrNote === 'object' && sourcedOrNote !== null) {
    const s = sourcedOrNote as Record<string, unknown>;
    if (s.sourceStatus === 'dead') return true;
    if (typeof s.notes === 'string') {
      return /returns 404/.test(s.notes);
    }
    return false;
  }
  if (typeof sourcedOrNote === 'string') {
    return /returns 404/.test(sourcedOrNote);
  }
  return false;
}
