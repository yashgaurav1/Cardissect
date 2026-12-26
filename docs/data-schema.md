# Technical Data Schema & Benchmark Specification (Zod)

This specification defines the strict type definitions, physical bounds validation, and evidentiary confidence rules governing all automobile records in the encyclopedia.

---

## 1. Core Architectural Principles
1. **Zero Unverified Numbers:** Every numeric value is an object carrying an explicit `unit`, a canonical `source` URL (manufacturer press release, homologation certificate, FIA papers, or verified GPS road test), and a `confidence` level:
   - `published`: Verified in official manufacturer technical specifications, technical drawings, or homologation papers.
   - `derived`: Calculated directly from verified published numbers using physical formulas (e.g., power-to-weight, displacement from bore and stroke).
   - `estimated`: Derived from engineering consensus or cross-referenced teardown analysis; visibly marked with a warning badge in the UI.
2. **Strict Physical Sanity Bounds:** The build pipeline validation script enforces realistic physical constraints (e.g., curb weight between 500 kg and 3,500 kg, power-to-weight between 100 hp/tonne and 2,500 hp/tonne).
3. **No Uncoded Parts:** Every component in the 3D parts tree must have a valid 2-digit ADS-2026 system code.

---

## 2. Zod Schema Definition (`src/types/vehicle.ts`)

```typescript
import { z } from 'zod';

export const ConfidenceLevelSchema = z.enum(['published', 'derived', 'estimated']);

export const SourcedNumberSchema = z.object({
  value: z.number().nullable(),
  unit: z.string(),
  source: z.string().url().nullable(),
  confidence: ConfidenceLevelSchema,
  notes: z.string().optional()
});

export type SourcedNumber = z.infer<typeof SourcedNumberSchema>;

export const SystemCodeSchema = z.enum([
  '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '60', '65', '70', '80'
]);

export const PartNodeSchema = z.object({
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
  children: z.lazy(() => z.array(PartNodeSchema)).optional()
});

export type PartNode = z.infer<typeof PartNodeSchema>;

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

  // Chassis Architecture
  layout: z.enum([
    'FR', 'F-AWD', 'F-Mid-RWD', 'F-Mid-AWD', 'Mid-RWD', 'Mid-AWD', 'Rear-RWD', 'Rear-AWD', 'Quad-Motor-AWD'
  ]),
  structureType: z.enum([
    'carbon_monocoque', 'aluminum_spaceframe', 'steel_monocoque', 'carbon_titanium_tub', 'tubular_spaceframe'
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
    overhangRearMM: SourcedNumberSchema
  }),

  // Mass & Balance
  mass: z.object({
    curbWeightDIN_KG: SourcedNumberSchema,
    dryWeightKG: SourcedNumberSchema,
    weightDistributionFront: SourcedNumberSchema, // percent
    weightDistributionRear: SourcedNumberSchema   // percent
  }),

  // Aerodynamic Telemetry
  aerodynamics: z.object({
    dragCoefficientCd: SourcedNumberSchema,
    frontalAreaM2: SourcedNumberSchema,
    downforceMaxKG: SourcedNumberSchema,
    downforceSpeedKMH: SourcedNumberSchema,
    activeElements: z.array(z.string()),
    dragReductionSystemDRS: z.boolean()
  }),

  // Internal Combustion Engine (nullable for pure BEVs)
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
    peakTorqueRPM: SourcedNumberSchema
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
    thermalManagement: z.string()
  }).nullable(),

  // Transmission & Geartrain
  transmission: z.object({
    type: z.enum(['DCT', 'Manual', 'TorqueConverterAuto', 'DirectDrive', 'Sequential']),
    designation: z.string(),
    speeds: z.number().int().min(1).max(10),
    gearRatios: z.array(z.object({
      gear: z.number().int(),
      ratio: z.number()
    })),
    finalDriveRatio: SourcedNumberSchema,
    reverseRatio: SourcedNumberSchema,
    differential: z.string()
  }),

  // Chassis, Suspension & Wheels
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
      caliperPistons: z.number().int()
    }),
    brakesRear: z.object({
      material: z.string(),
      discDiameterMM: SourcedNumberSchema,
      discThicknessMM: SourcedNumberSchema,
      caliperPistons: z.number().int()
    }),
    wheelsFront: z.string(),
    wheelsRear: z.string(),
    tyresFront: z.string(),
    tyresRear: z.string()
  }),

  // Performance Benchmarks
  performance: z.object({
    acceleration0to100KMH: SourcedNumberSchema,
    acceleration0to200KMH: SourcedNumberSchema,
    topSpeedKMH: SourcedNumberSchema,
    braking100to0M: SourcedNumberSchema,
    nurburgringLapTimeSec: SourcedNumberSchema.nullable()
  }),

  // Hierarchical Parts Tree
  partsTree: z.array(PartNodeSchema)
});

export type VehicleRecord = z.infer<typeof VehicleRecordSchema>;
```

---

## 3. Benchmark Ground Truth Data Record: Porsche 911 GT3 RS (992)

```json
{
  "id": "porsche-911-gt3-rs-992",
  "slug": "911-gt3-rs-992",
  "make": "Porsche",
  "model": "911 GT3 RS",
  "generation": "992.1",
  "productionStart": 2022,
  "productionEnd": null,
  "category": "supercar",
  "assemblyLocation": "Stuttgart-Zuffenhausen, Germany",
  "layout": "Rear-RWD",
  "structureType": "aluminum_spaceframe",
  "torsionalRigidityNMPerDeg": {
    "value": 40000,
    "unit": "Nm/deg",
    "source": "https://press.porsche.com/prod/presse_pag/PressResources.nsf/Content?ReadForm&language=en&open=&id=992_gt3rs",
    "confidence": "estimated",
    "notes": "Derived from 992 Cup chassis telemetry and factory engineering publications"
  },
  "dimensions": {
    "lengthMM": {
      "value": 4572,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "widthMM": {
      "value": 1900,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "widthWithMirrorsMM": {
      "value": 2027,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "heightMM": {
      "value": 1322,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "wheelbaseMM": {
      "value": 2457,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "trackFrontMM": {
      "value": 1630,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "trackRearMM": {
      "value": 1582,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "groundClearanceMM": {
      "value": 100,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "overhangFrontMM": {
      "value": 1058,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "derived"
    },
    "overhangRearMM": {
      "value": 1057,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "derived"
    }
  },
  "mass": {
    "curbWeightDIN_KG": {
      "value": 1450,
      "unit": "kg",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published",
      "notes": "DIN unladen weight with 90% fuel tank and standard equipment"
    },
    "dryWeightKG": {
      "value": 1380,
      "unit": "kg",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "derived"
    },
    "weightDistributionFront": {
      "value": 38.5,
      "unit": "%",
      "source": "https://www.caranddriver.com/reviews/a44410986/2023-porsche-911-gt3-rs-test/",
      "confidence": "published"
    },
    "weightDistributionRear": {
      "value": 61.5,
      "unit": "%",
      "source": "https://www.caranddriver.com/reviews/a44410986/2023-porsche-911-gt3-rs-test/",
      "confidence": "published"
    }
  },
  "aerodynamics": {
    "dragCoefficientCd": {
      "value": 0.39,
      "unit": "Cd",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published",
      "notes": "Low downforce DRS mode"
    },
    "frontalAreaM2": {
      "value": 2.08,
      "unit": "m²",
      "source": "https://press.porsche.com",
      "confidence": "estimated"
    },
    "downforceMaxKG": {
      "value": 860,
      "unit": "kg",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published",
      "notes": "860 kg at 285 km/h; 409 kg at 200 km/h"
    },
    "downforceSpeedKMH": {
      "value": 285,
      "unit": "km/h",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "activeElements": [
      "Continuously adjustable two-stage front underbody flaps",
      "Upper rear wing active hydraulic DRS blade"
    ],
    "dragReductionSystemDRS": true
  },
  "engine": {
    "engineCode": "MA275",
    "architecture": "Flat-6",
    "bankAngleDeg": 180,
    "aspiration": "Naturally Aspirated",
    "displacementCC": {
      "value": 3996,
      "unit": "cc",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "boreMM": {
      "value": 102.0,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "strokeMM": {
      "value": 81.5,
      "unit": "mm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "compressionRatio": {
      "value": 13.3,
      "unit": ":1",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "firingOrder": "1-6-2-4-3-5",
    "valvetrain": "DOHC 4 valves per cylinder with rigid rocker arms, individual throttle bodies (ITBs)",
    "lubrication": "Dry sump with separate engine oil tank and 7-stage suction scavenge pump",
    "redlineRPM": {
      "value": 9000,
      "unit": "rpm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "peakPowerKW": {
      "value": 386,
      "unit": "kW",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "peakPowerHP": {
      "value": 518,
      "unit": "hp",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published",
      "notes": "525 PS European homologation rating"
    },
    "peakPowerRPM": {
      "value": 8500,
      "unit": "rpm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "peakTorqueNM": {
      "value": 465,
      "unit": "Nm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "peakTorqueRPM": {
      "value": 6300,
      "unit": "rpm",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    }
  },
  "electricDrive": null,
  "transmission": {
    "type": "DCT",
    "designation": "Porsche Doppelkupplung (PDK)",
    "speeds": 7,
    "gearRatios": [
      { "gear": 1, "ratio": 3.75 },
      { "gear": 2, "ratio": 2.38 },
      { "gear": 3, "ratio": 1.72 },
      { "gear": 4, "ratio": 1.34 },
      { "gear": 5, "ratio": 1.11 },
      { "gear": 6, "ratio": 0.96 },
      { "gear": 7, "ratio": 0.84 }
    ],
    "finalDriveRatio": {
      "value": 4.19,
      "unit": ":1",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "reverseRatio": {
      "value": 3.42,
      "unit": ":1",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "differential": "Electronically regulated rear differential lock with fully variable torque distribution (Porsche Torque Vectoring Plus / PTV Plus)"
  },
  "chassis": {
    "frontSuspension": "Double-wishbone front axle with aerodynamically profiled teardrop-section wishbones (40 kg downforce at top speed), ball joints on all pivot points",
    "rearSuspension": "Multi-link rear axle with helper springs and integrated rear-axle steering",
    "damperType": "PASM electronic 4-valve dampers with independent rebound and compression adjustment from cockpit dials",
    "antiRollBarFront": "Tubular 3-hole adjustable anti-roll bar with uniball drop links",
    "antiRollBarRear": "Tubular 3-hole adjustable anti-roll bar with uniball drop links",
    "steeringType": "Electromechanical power steering with variable steering ratio and speed-sensitive assist",
    "steeringRatio": {
      "value": 14.2,
      "unit": ":1",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "rearAxleSteering": true,
    "brakesFront": {
      "material": "Porsche Ceramic Composite Brake (PCCB) ventilated cross-drilled carbon-ceramic discs",
      "discDiameterMM": {
        "value": 410,
        "unit": "mm",
        "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
        "confidence": "published"
      },
      "discThicknessMM": {
        "value": 36,
        "unit": "mm",
        "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
        "confidence": "published"
      },
      "caliperPistons": 6
    },
    "brakesRear": {
      "material": "Porsche Ceramic Composite Brake (PCCB) ventilated cross-drilled carbon-ceramic discs",
      "discDiameterMM": {
        "value": 390,
        "unit": "mm",
        "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
        "confidence": "published"
      },
      "discThicknessMM": {
        "value": 32,
        "unit": "mm",
        "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
        "confidence": "published"
      },
      "caliperPistons": 4
    },
    "wheelsFront": "9.5J x 20-inch forged lightweight magnesium (Weissach Package) with center-lock nut",
    "wheelsRear": "12.0J x 21-inch forged lightweight magnesium (Weissach Package) with center-lock nut",
    "tyresFront": "275/35 ZR 20 Michelin Pilot Sport Cup 2 R",
    "tyresRear": "335/30 ZR 21 Michelin Pilot Sport Cup 2 R"
  },
  "performance": {
    "acceleration0to100KMH": {
      "value": 3.2,
      "unit": "s",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "acceleration0to200KMH": {
      "value": 10.6,
      "unit": "s",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "topSpeedKMH": {
      "value": 296,
      "unit": "km/h",
      "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
      "confidence": "published"
    },
    "braking100to0M": {
      "value": 28.2,
      "unit": "m",
      "source": "https://www.auto-motor-und-sport.de/test/porsche-911-gt3-rs-992-supertest/",
      "confidence": "published"
    },
    "nurburgringLapTimeSec": {
      "value": 409.3,
      "unit": "s",
      "source": "https://newsroom.porsche.com/en/2022/motorsports/porsche-911-gt3-rs-nuerburgring-nordschleife-lap-record-30232.html",
      "confidence": "published",
      "notes": "6:49.328 on 20.832 km Nordschleife circuit, Jörg Bergmeister"
    }
  },
  "partsTree": [
    {
      "id": "10-10-C-aluminum-hybrid-spaceframe",
      "systemCode": "10",
      "subCode": "10",
      "name": "Aluminum-Steel Composite Spaceframe Tub",
      "side": "C",
      "material": "High-Strength Aluminum / Steel Hybrid Sheet",
      "massKG": {
        "value": 240.0,
        "unit": "kg",
        "source": "https://press.porsche.com",
        "confidence": "estimated"
      },
      "supplierOEM": "Porsche Motorsport / Dr. Ing. h.c. F. Porsche AG",
      "explodeVector": [0, 0, 0],
      "explodeDistanceMM": 0,
      "meshIdentifier": "mesh_10_10_tub"
    },
    {
      "id": "10-50-C-carbon-roll-cage-weissach",
      "systemCode": "10",
      "subCode": "50",
      "name": "Carbon-Fiber Reinforced Plastic (CFRP) Roll Cage",
      "side": "C",
      "material": "Autoclaved Prepreg Carbon Fiber CFRP",
      "massKG": {
        "value": 12.0,
        "unit": "kg",
        "source": "https://newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html",
        "confidence": "published",
        "notes": "Weissach package saves approx 6 kg vs steel cage"
      },
      "supplierOEM": "Porsche Motorsport",
      "explodeVector": [0, 1, 0],
      "explodeDistanceMM": 250,
      "meshIdentifier": "mesh_10_50_rollcage"
    },
    {
      "id": "20-10-C-boxer6-crankcase",
      "systemCode": "20",
      "subCode": "10",
      "name": "4.0L Boxer Crankcase & Bedplate",
      "side": "C",
      "material": "AlSi7Mg0.3 Cast Aluminum Alloy",
      "massKG": {
        "value": 45.0,
        "unit": "kg",
        "source": "https://press.porsche.com",
        "confidence": "estimated"
      },
      "supplierOEM": "Porsche Werk Zuffenhausen",
      "explodeVector": [0, -0.2, 0.8],
      "explodeDistanceMM": 400,
      "meshIdentifier": "mesh_20_10_crankcase"
    },
    {
      "id": "20-20-C-crankshaft-flat6",
      "systemCode": "20",
      "subCode": "20",
      "name": "Forged Nitrided Lightweight Crankshaft",
      "side": "C",
      "material": "Forged 42CrMo4 Micro-Alloy Steel",
      "massKG": {
        "value": 13.8,
        "unit": "kg",
        "source": "https://press.porsche.com",
        "confidence": "estimated"
      },
      "supplierOEM": "Pankl Racing Systems AG",
      "explodeVector": [0, 0, 0],
      "explodeDistanceMM": 0,
      "meshIdentifier": "mesh_20_20_crankshaft"
    },
    {
      "id": "20-20-FL-connecting-rod-ti",
      "systemCode": "20",
      "subCode": "20",
      "name": "Forged Titanium Connecting Rod (Cylinder 1)",
      "side": "FL",
      "material": "Ti-6Al-4V Forged Titanium",
      "massKG": {
        "value": 0.42,
        "unit": "kg",
        "source": "https://newsroom.porsche.com",
        "confidence": "published"
      },
      "supplierOEM": "Pankl Racing Systems AG",
      "explodeVector": [-0.8, 0, 0],
      "explodeDistanceMM": 120,
      "meshIdentifier": "mesh_20_20_rod_cyl1"
    },
    {
      "id": "40-10-FL-aero-double-wishbone-lower",
      "systemCode": "40",
      "subCode": "10",
      "name": "Front-Left Lower Wishbone (Teardrop Aero Profile)",
      "side": "FL",
      "material": "Forged 6082-T6 Aluminum",
      "massKG": {
        "value": 3.8,
        "unit": "kg",
        "source": "https://newsroom.porsche.com",
        "confidence": "estimated"
      },
      "supplierOEM": "Porsche Motorsport",
      "explodeVector": [-1, 0, 0],
      "explodeDistanceMM": 350,
      "meshIdentifier": "mesh_40_10_wishbone_fl"
    },
    {
      "id": "50-10-FL-rotor-pccb",
      "systemCode": "50",
      "subCode": "10",
      "name": "Front-Left 410mm PCCB Carbon-Ceramic Disc",
      "side": "FL",
      "material": "Carbon-Silicon-Carbide (C/SiC) Composite",
      "massKG": {
        "value": 6.8,
        "unit": "kg",
        "source": "https://newsroom.porsche.com",
        "confidence": "published"
      },
      "supplierOEM": "Brembo S.p.A. / SGL Carbon",
      "explodeVector": [-1, 0, 0],
      "explodeDistanceMM": 450,
      "meshIdentifier": "mesh_50_10_pccb_fl"
    },
    {
      "id": "65-30-C-rear-wing-drs-assembly",
      "systemCode": "65",
      "subCode": "30",
      "name": "Swan-Neck DRS Dual-Element Active Rear Wing",
      "side": "C",
      "material": "High-Modulus Carbon Fiber Prepreg",
      "massKG": {
        "value": 14.5,
        "unit": "kg",
        "source": "https://press.porsche.com",
        "confidence": "estimated"
      },
      "supplierOEM": "Porsche Motorsport",
      "explodeVector": [0, 0.8, 0.5],
      "explodeDistanceMM": 500,
      "meshIdentifier": "mesh_65_30_rear_wing"
    }
  ]
}
```
