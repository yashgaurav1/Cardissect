import { z } from 'zod';

export const ConfidenceLevelSchema = z.enum(['published', 'derived', 'estimated']);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const SourceStatusSchema = z.enum(['reachable', 'not-evidence', 'dead', 'archived', 'live']);
export type SourceStatus = z.infer<typeof SourceStatusSchema>;

export const SourceAuditStatusSchema = z.enum([
  'verified',
  'redirected_verified',
  'archived_verified',
  'temporarily_unavailable',
  'retired_unresolved',
  'unverified',
]);
export type SourceAuditStatus = z.infer<typeof SourceAuditStatusSchema>;

export const SourcedNumberSchema = z.object({
  value: z.number().nullable(),
  unit: z.string(),
  source: z.string().url().nullable(),
  confidence: ConfidenceLevelSchema,
  sourceStatus: SourceStatusSchema.optional(),
  auditStatus: SourceAuditStatusSchema.optional(),
  figureFound: z.union([z.boolean(), z.literal('unchecked')]).optional(),
  checkedAt: z.string().optional(),
  quote: z.string().max(300).optional(),
  archiveUrl: z.string().url().nullable().optional(),
  notes: z.string().optional(),
});
export type SourcedNumber = z.infer<typeof SourcedNumberSchema>;

export const ReviewStatusSchema = z.enum(['unreviewed', 'partial', 'reviewed', 'script-verified']);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;

export const VehicleReviewSchema = z.object({
  status: ReviewStatusSchema,
  checkedAt: z.string().nullable().optional(),
  checkedBy: z.string().nullable().optional(),
  notes: z.string().optional(),
});
export type VehicleReview = z.infer<typeof VehicleReviewSchema>;

export const SystemCodeSchema = z.enum([
  '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '60', '65', '70', '80'
]);
export type SystemCode = z.infer<typeof SystemCodeSchema>;

export const PartNodeSchema: z.ZodType<PartNode> = z.lazy(() =>
  z.object({
    id: z.string().regex(/^[0-9]{2}-[0-9]{2}-[A-Z0-9]+-[a-z0-9-]+$/),
    systemCode: SystemCodeSchema,
    subCode: z.string(),
    name: z.string(),
    side: z.enum(['L', 'R', 'C', 'FL', 'FR', 'RL', 'RR']),
    material: z.string(),
    massKG: SourcedNumberSchema,
    supplierOEM: z.string().nullable(),
    explodeVector: z.tuple([z.number(), z.number(), z.number()]),
    explodeDistanceMM: z.number(),
    meshIdentifier: z.string(),
    children: z.array(PartNodeSchema).optional(),
  })
);

export interface PartNode {
  id: string;
  systemCode: SystemCode;
  subCode: string;
  name: string;
  side: 'L' | 'R' | 'C' | 'FL' | 'FR' | 'RL' | 'RR';
  material: string;
  massKG: SourcedNumber;
  supplierOEM: string | null;
  explodeVector: [number, number, number];
  explodeDistanceMM: number;
  meshIdentifier: string;
  children?: PartNode[];
}

export const VehicleRecordSchema = z.object({
  id: z.string(),
  slug: z.string(),
  make: z.string(),
  model: z.string(),
  generation: z.string(),
  productionStart: z.number().int().min(1886).max(2030),
  productionEnd: z.number().int().min(1886).max(2030).nullable(),
  category: z.enum([
    'ultra-luxury', 'grand-tourer', 'supercar', 'hypercar', 'luxury-suv', 'electric', 'icon'
  ]),
  assemblyLocation: z.string(),
  review: VehicleReviewSchema.optional(),

  // Chassis Architecture
  layout: z.enum([
    'FR', 'F-AWD', 'F-Mid-RWD', 'F-Mid-AWD', 'Mid-RWD', 'Mid-AWD', 'Rear-RWD', 'Rear-AWD', 'Quad-Motor-AWD'
  ]),
  structureType: z.enum([
    'carbon_monocoque', 'aluminum_spaceframe', 'steel_monocoque', 'carbon_titanium_tub', 'tubular_spaceframe',
    'aluminum_monocoque', 'steel_aluminum_monocoque'
  ]),
  torsionalRigidityNMPerDeg: SourcedNumberSchema,

  // Exterior Dimensions & Geometry
  dimensions: z.object({
    lengthMM: SourcedNumberSchema,
    widthMM: SourcedNumberSchema,
    widthWithMirrorsMM: SourcedNumberSchema,
    heightMM: SourcedNumberSchema,
    wheelbaseMM: SourcedNumberSchema,
    trackFrontMM: SourcedNumberSchema,
    trackRearMM: SourcedNumberSchema,
    groundClearanceMM: SourcedNumberSchema,
    overhangFrontMM: SourcedNumberSchema,
    overhangRearMM: SourcedNumberSchema,
  }),

  // Mass & Balance
  mass: z.object({
    curbWeightDIN_KG: SourcedNumberSchema,
    dryWeightKG: SourcedNumberSchema,
    weightDistributionFront: SourcedNumberSchema,
    weightDistributionRear: SourcedNumberSchema,
  }),

  // Aerodynamics
  aerodynamics: z.object({
    dragCoefficientCd: SourcedNumberSchema,
    frontalAreaM2: SourcedNumberSchema,
    downforceMaxKG: SourcedNumberSchema,
    downforceSpeedKMH: SourcedNumberSchema,
    activeElements: z.array(z.string()),
    dragReductionSystemDRS: z.boolean(),
  }),

  // ICE Engine (nullable for electric)
  engine: z.object({
    engineCode: z.string(),
    architecture: z.enum(['Flat-6', 'V6', 'V8', 'V10', 'V12', 'W16', 'V16', 'I6']),
    bankAngleDeg: z.number().nullable(),
    aspiration: z.enum(['Naturally Aspirated', 'Twin-Turbo', 'Quad-Turbo', 'Supercharged']),
    displacementCC: SourcedNumberSchema,
    boreMM: SourcedNumberSchema,
    strokeMM: SourcedNumberSchema,
    compressionRatio: SourcedNumberSchema,
    firingOrder: z.string(),
    valvetrain: z.string(),
    lubrication: z.string(),
    redlineRPM: SourcedNumberSchema,
    peakPowerKW: SourcedNumberSchema,
    peakPowerHP: SourcedNumberSchema,
    peakPowerRPM: SourcedNumberSchema,
    peakTorqueNM: SourcedNumberSchema,
    peakTorqueRPM: SourcedNumberSchema,
  }).nullable(),

  // Electric Driveline (nullable for pure ICE)
  electricDrive: z.object({
    motorCount: z.number().int(),
    motorType: z.string(),
    systemVoltageV: SourcedNumberSchema,
    batteryGrossKWH: SourcedNumberSchema,
    batteryNetKWH: SourcedNumberSchema,
    combinedOutputPowerKW: SourcedNumberSchema,
    combinedOutputTorqueNM: SourcedNumberSchema,
    thermalManagement: z.string(),
  }).nullable(),

  // Transmission
  transmission: z.object({
    type: z.enum(['DCT', 'Manual', 'TorqueConverterAuto', 'DirectDrive', 'Sequential']),
    designation: z.string(),
    speeds: z.number().int().min(1).max(10),
    gearRatios: z.array(z.object({
      gear: z.number().int(),
      ratio: z.number(),
    })),
    finalDriveRatio: SourcedNumberSchema,
    reverseRatio: SourcedNumberSchema,
    differential: z.string(),
  }),

  // Chassis & Running Gear
  chassis: z.object({
    frontSuspension: z.string(),
    rearSuspension: z.string(),
    damperType: z.string(),
    antiRollBarFront: z.string(),
    antiRollBarRear: z.string(),
    steeringType: z.string(),
    steeringRatio: SourcedNumberSchema,
    rearAxleSteering: z.boolean(),
    brakesFront: z.object({
      material: z.string(),
      discDiameterMM: SourcedNumberSchema,
      discThicknessMM: SourcedNumberSchema,
      caliperPistons: z.number().int(),
    }),
    brakesRear: z.object({
      material: z.string(),
      discDiameterMM: SourcedNumberSchema,
      discThicknessMM: SourcedNumberSchema,
      caliperPistons: z.number().int(),
    }),
    wheelsFront: z.string(),
    wheelsRear: z.string(),
    tyresFront: z.string(),
    tyresRear: z.string(),
  }),

  // Performance Telemetry
  performance: z.object({
    acceleration0to100KMH: SourcedNumberSchema,
    acceleration0to200KMH: SourcedNumberSchema,
    topSpeedKMH: SourcedNumberSchema,
    braking100to0M: SourcedNumberSchema,
    nurburgringLapTimeSec: SourcedNumberSchema.nullable(),
  }),

  // Hierarchical Parts Tree
  partsTree: z.array(PartNodeSchema),
});

export type VehicleRecord = z.infer<typeof VehicleRecordSchema>;
