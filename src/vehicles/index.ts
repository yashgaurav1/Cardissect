import React from 'react';
import { ModelManifest } from '../types/modelManifest';
import { PartStory, PartStorySchema } from '../types/story';
import { CameraFrame, deriveFrames } from './porsche-911-gt3-rs-992/framing';
import { PorscheGenerators, manifest as porscheManifest } from './porsche-911-gt3-rs-992/generators';
import porscheStoriesRaw from './porsche-911-gt3-rs-992/stories.json';
import { FleetVehicle } from './fleet/FleetVehicle';

export interface VehicleModule {
  slug: string;
  /** Present for cars with an approved GLB; fleet cars are fully procedural. */
  manifest?: ModelManifest;
  Generators: React.ComponentType;
  stories: PartStory[];
  frames: Record<string, CameraFrame>;
}

// Parse stories at module load time
const porscheStories: PartStory[] = porscheStoriesRaw.map((s) => PartStorySchema.parse(s));
const porscheFrames = deriveFrames(porscheManifest);

const VEHICLE_REGISTRY: Record<string, VehicleModule> = {
  'porsche-911-gt3-rs-992': {
    slug: 'porsche-911-gt3-rs-992',
    manifest: porscheManifest,
    Generators: PorscheGenerators,
    stories: porscheStories,
    frames: porscheFrames,
  },
};

/**
 * Loads a vehicle 3D module by its registry slug.
 * Returns null if no interactive 3D model is approved/catalogued for this slug.
 */
export function getVehicleModule(slug: string | null | undefined): VehicleModule | null {
  if (!slug) return null;
  // Every other car gets the illustrative procedural dissection built from its own record.
  return VEHICLE_REGISTRY[slug] ?? { slug, Generators: FleetVehicle, stories: [], frames: { default: { cam: [5.2, 2.4, -4.6], look: [0, 0.5, 0] } } };
}

/**
 * Checks whether a vehicle slug has an approved 3D workbench module.
 */
export function hasVehicle3D(slug: string | null | undefined): boolean {
  return !!slug;
}

export { hasDedicatedModule } from './dedicated';

import { getStoriesForVehicle, getStoryForPart } from './stories';
export { getStoriesForVehicle, getStoryForPart };

/**
 * Retrieves dynamically derived camera frames for the vehicle's systems.
 */
export function getFramesForVehicle(slug: string | null | undefined): Record<string, CameraFrame> {
  const mod = getVehicleModule(slug);
  if (mod) return mod.frames;
  // Default fallback frame
  return {
    default: { cam: [5.2, 2.4, -4.6], look: [0, 0.5, 0] },
  };
}
