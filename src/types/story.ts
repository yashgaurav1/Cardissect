import { z } from 'zod';

export const EvidenceSchema = z.enum(['published', 'derived', 'estimated']);
export type Evidence = z.infer<typeof EvidenceSchema>;

export const GeometryKindSchema = z.enum(['stand-in', 'illustration', 'none']);
export type GeometryKind = z.infer<typeof GeometryKindSchema>;

export const PartStorySchema = z.object({
  partId: z.string(),
  title: z.string(),
  hotspot: z.string(),
  what: z.string(),
  why: z.string(),
  detail: z
    .object({
      text: z.string(),
      quote: z.string().max(250).optional(),
      evidence: EvidenceSchema,
      footnoteId: z.string().optional(),
      source: z.object({
        label: z.string(),
        url: z.string(),
      }),
    })
    .nullable()
    .optional(),
  geometry: GeometryKindSchema,
  anchor: z.tuple([z.number(), z.number(), z.number()]).nullable().optional(),
  level: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).default(0),
});

export type PartStory = z.infer<typeof PartStorySchema>;
