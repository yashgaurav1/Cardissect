import { z } from 'zod';

export const AllowedLicenceSchema = z.enum(['CC0', 'CC BY', 'CC BY 4.0', 'CC BY 3.0', 'CC BY 2.0', 'Original work']);

export const ModelSourceSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1),
  url: z.string().url(),
  licence: AllowedLicenceSchema,
  attribution: z.string().min(1), // empty attribution is forbidden
  dateObtained: z.string().min(1),
});

export const ModelTransformSchema = z.object({
  axisUp: z.enum(['Y', 'Z', '-Y', '-Z']).default('Y'),
  axisForward: z.enum(['Z', '-Z', 'X', '-X', 'Y', '-Y']).default('-Z'),
  lengthMM: z.number().positive().describe('Real length of the car this model represents'),
  nativeLengthMM: z.number().positive().describe('Bumper-to-bumper length of the raw model, measured per vertex'),
  scale: z.number().positive().describe('Calculated scale derived from lengthMM, never arbitrary constant'),
  offset: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  rotation: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
});

export const Vector3TupleSchema = z.tuple([z.number(), z.number(), z.number()]);

export const ModelHardpointsSchema = z.object({
  wheelFrontLeft: Vector3TupleSchema,
  wheelFrontRight: Vector3TupleSchema,
  wheelRearLeft: Vector3TupleSchema,
  wheelRearRight: Vector3TupleSchema,
  groundPlaneY: z.number(),
  engineOrigin: Vector3TupleSchema,
  gearboxOrigin: Vector3TupleSchema,
  seatReference: Vector3TupleSchema,
});

export const MaterialRoleEnum = z.enum([
  'paint',
  'glass',
  'carbon',
  'trim',
  'rubber',
  'brakeDisc',
  'caliper',
  'rimAlloy',
  'rimDark',
  'lightLens',
  'lightEmissive',
  'headlightEmissive',
  'taillightEmissive',
  'signalLens',
  'interior',
  'underbody',
  'badge',
]);

export type MaterialRole = z.infer<typeof MaterialRoleEnum>;

export const ModelClosureSchema = z.object({
  type: z.enum(['door_left', 'door_right', 'bonnet', 'engine_cover', 'wing', 'flap']),
  hingePivot: Vector3TupleSchema,
  hingeAxis: Vector3TupleSchema,
  maxAngleDeg: z.number(),
  minAngleDeg: z.number().default(0),
});

/** Hinge pivots and explode axes are in the frame of the addressed nodes' parent (the GLB's native frame). */
export const ModelPartMappingSchema = z.object({
  partId: z.string().min(1),
  systemCode: z.number().int().min(10).max(90),
  nodeNames: z.array(z.string().min(1)).min(1),
  explode: z.object({
    axis: Vector3TupleSchema,
    distance: z.number(),
    order: z.number().int().nonnegative(),
  }),
  closure: ModelClosureSchema.optional(),
  /** The panel this part is bolted to, such as a wing on the engine lid. It follows that panel's hinge. */
  carrier: ModelClosureSchema.optional(),
});

export const ModelManifestSchema = z.object({
  slug: z.string().min(1),
  version: z.string().default('1.0.0'),
  source: ModelSourceSchema,
  transform: ModelTransformSchema,
  hardpoints: ModelHardpointsSchema,
  roles: z.record(MaterialRoleEnum, z.array(z.string())),
  /** Original material name to role. Takes precedence over node roles (paint is most reliably found by material). */
  materialRoles: z.record(z.string(), MaterialRoleEnum).default({}),
  parts: z.array(ModelPartMappingSchema),
  hide: z.array(z.string()).default([]),
  missing: z.array(z.string()).default([]),
  /** Paint applied to the paint role. For a stand-in this is a neutral choice, not the real car colour. */
  paint: z.object({ hex: z.string().regex(/^#[0-9a-fA-F]{6}$/), type: z.enum(['solid', 'metallic', 'pearl']) }).optional(),
  /**
   * Rotations applied once at load to fix the raw pose (for example front wheels modelled steered).
   * Axis is in the nodes' parent frame; the pivot is the centre of the listed nodes' bounds.
   */
  poseCorrections: z.array(z.object({ nodeNames: z.array(z.string()).min(1), axis: Vector3TupleSchema, angleDeg: z.number() })).default([]),
  /** True when the geometry is not the car named by the slug. The UI must say so. */
  standIn: z.boolean().default(false),
  /** True when the shape is drawn from published dimensions, not measured or CAD data. The UI must say so. */
  illustrative: z.boolean().default(false),
});

export type ModelManifest = z.infer<typeof ModelManifestSchema>;

/** Uniform model scale so the raw model's measured length matches the vehicle record. */
export function scaleFromLength(recordLengthMM: number, nativeLengthMM: number): number {
  return recordLengthMM / nativeLengthMM;
}
