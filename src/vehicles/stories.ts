import { PartStory, PartStorySchema } from '../types/story';
import porscheStoriesRaw from './porsche-911-gt3-rs-992/stories.json';

const porscheStories: PartStory[] = porscheStoriesRaw.map((s) => PartStorySchema.parse(s));

const STORIES_REGISTRY: Record<string, PartStory[]> = {
  'porsche-911-gt3-rs-992': porscheStories,
};

export function getStoriesForVehicle(slug: string | null | undefined): PartStory[] {
  if (!slug) return [];
  return STORIES_REGISTRY[slug] ?? [];
}

export function getStoryForPart(slug: string | null | undefined, partId: string | null | undefined): PartStory | null {
  if (!slug || !partId) return null;
  const stories = getStoriesForVehicle(slug);
  return stories.find((s) => s.partId === partId) ?? null;
}
