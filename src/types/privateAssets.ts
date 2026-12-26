import { z } from 'zod';

export const PrivateAssetKindSchema = z.enum([
  'audio-loop',
  'audio-oneshot',
  'model',
  'photo',
  'reference',
]);
export type PrivateAssetKind = z.infer<typeof PrivateAssetKindSchema>;

export const PrivateAssetRoleSchema = z.enum([
  'idle',
  'on-load',
  'off-load',
  'start',
  'shift-up',
  'shift-down',
  'rev-match',
  'turbo-spool',
  'blow-off',
  'pops',
  'ev-whine',
  'ev-gear',
  'exterior',
  'interior',
  'engine-bay',
  'chassis',
  'blueprint',
]);
export type PrivateAssetRole = z.infer<typeof PrivateAssetRoleSchema>;

export const PrivateAssetPerspectiveSchema = z.enum([
  'exterior',
  'interior',
  'exhaust',
  'engine-bay',
  'onboard',
]);
export type PrivateAssetPerspective = z.infer<typeof PrivateAssetPerspectiveSchema>;

export const PrivateAssetItemSchema = z.object({
  id: z.string(),
  carId: z.string(),
  kind: PrivateAssetKindSchema,
  role: z.string(),
  path: z.string(),
  recordedRpm: z.number().positive().optional(),
  perspective: PrivateAssetPerspectiveSchema.optional(),
  sourceNote: z.string().min(1),
  dateAdded: z.string(),
  mediaType: z.string().optional(),
});
export type PrivateAssetItem = z.infer<typeof PrivateAssetItemSchema>;

export const PrivateAssetManifestSchema = z.object({
  version: z.literal(1),
  updatedAt: z.string(),
  assets: z.array(PrivateAssetItemSchema),
});
export type PrivateAssetManifest = z.infer<typeof PrivateAssetManifestSchema>;

export const IS_PERSONAL_BUILD = process.env.NEXT_PUBLIC_PERSONAL_BUILD === '1';
