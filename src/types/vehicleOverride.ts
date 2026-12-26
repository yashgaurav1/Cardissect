import { z } from 'zod';

export const OverrideFieldSchema = <T extends z.ZodTypeAny>(valueSchema: T) =>
  z.object({
    value: valueSchema,
    source: z.string().url(),
    quote: z.string().min(5),
  });

export const VehicleOverrideSchema = z.object({
  slug: z.string(),
  engineOrientation: OverrideFieldSchema(z.enum(['longitudinal', 'transverse'])).optional(),
  gearboxPosition: OverrideFieldSchema(z.enum(['behind-engine', 'rear-transaxle', 'transverse'])).optional(),
  driverPosition: OverrideFieldSchema(z.enum(['left', 'right', 'centre'])).optional(),
  hybridMotorPositions: OverrideFieldSchema(
    z.array(z.enum(['front-axle', 'rear-axle', 'p2-transmission', 'p3-transmission', 'wheel-motors']))
  ).optional(),
  lubricationSump: OverrideFieldSchema(z.enum(['dry-sump', 'wet-sump'])).optional(),
  suspensionFront: OverrideFieldSchema(z.enum(['double-wishbone', 'pushrod', 'multilink', 'strut'])).optional(),
  suspensionRear: OverrideFieldSchema(z.enum(['double-wishbone', 'pushrod', 'multilink', 'strut'])).optional(),
  seatCount: OverrideFieldSchema(z.number().int().min(1).max(5)).optional(),
  activeWingOrSplitter: OverrideFieldSchema(z.boolean()).optional(),
});

export type VehicleOverride = z.infer<typeof VehicleOverrideSchema>;
