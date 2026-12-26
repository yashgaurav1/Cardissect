/**
 * interiorErgonomicsDynamics.ts
 *
 * Global Automobile Dissection Coding System (ADS-2026 Chapter 80 - Interior & Coachwork)
 * High-revving benchmark vehicle: Porsche 911 GT3 RS (992)
 *
 * Implements deterministic calculation of:
 * 1. SAE J1100 Driver H-Point (Hip-Point) spatial coordinates, torso recline & eyellipse sightlines.
 * 2. Motorsport pedal box kinematics, pedal lever ratio & foot brake threshold clamping force.
 * 3. FIA 8862-2009 Carbon bucket seat deceleration dissipation, harness elongation & HANS restraint.
 * 4. Lightweight cockpit cabin volume, Gorilla Glass solar heat load & HVAC microclimate pull-down.
 * 5. Driver tactile interface loads, steering reach & helmet-to-roof structural clearance.
 */

export interface InteriorInputState {
  driverHeightCm: number;          // 5th to 95th percentile driver stature [160cm to 198cm]
  driverWeightKg: number;          // Driver body mass [55kg to 110kg]
  brakePedalForceN: number;        // Driver foot force on brake pedal [0 to 950 N]
  decelerationG: number;           // Vehicle longitudinal crash or deceleration load [0 to 65 G]
  ambientSolarFluxWm2?: number;    // Ambient solar radiation [200 to 1050 W/m²]
  cabinHVACLevel?: 'OFF' | 'LOW' | 'MED' | 'MAX_TRACK';
  operatingPreset?: 'fia_60g_impact' | 'threshold_braking' | 'desert_pulldown' | 'driver_fitment_95th' | 'carbon_shell_compliance';
}

export interface InteriorStationTelemetry {
  stationId: string;
  name: string;
  xPositionMm: number;
  zPositionMm: number;
  appliedLoadN: number;
  clearanceMm: number;
  stressOrComfortIndex: number;
}

export interface InteriorDynoPoint {
  impactDecelG: number;
  chestDecelG: number;
  harnessTensionKN: number;
  headExcursionMm: number;
  seatShellDeflectionMm: number;
  hicScore: number; // Head Injury Criterion
}

export interface InteriorCalculationResult {
  // SAE J1100 Ergonomics & Sightlines
  hPointCoordsMm: { x: number; z: number };      // H-point (x aft of front axle, z above floor)
  eyellipseCoordsMm: { x: number; z: number };   // Driver eye centroid
  torsoBackAngleDeg: number;                     // Seatback recline angle
  apexSightlineOverBonnetDeg: number;            // Forward downward vision angle over hood
  helmetRoofClearanceMm: number;                 // Clearance from helmet crown to carbon roof skin
  steeringWheelReachDistanceMm: number;          // Distance from shoulder pivot to steering rim

  // Pedal Box Kinematics
  pedalLeverRatio: number;                       // Mechanical leverage (e.g. 5.4:1)
  brakePedalTravelMm: number;                    // Physical displacement of pedal pad
  pushrodForceN: number;                         // Force transferred to brake master cylinder
  masterCylinderPressureBar: number;             // Generated hydraulic line pressure (up to 160 bar)
  pedalEffortRating: 'MODERATE' | 'FIRM_MOTORSPORT' | 'THRESHOLD_LOCKUP';

  // FIA 8862-2009 Deceleration & Safety Dissipation
  crashDecelerationG: number;
  chestDecelerationG: number;
  harnessWebbingElongationPct: number;
  harnessShoulderTensionKN: number;
  hansHeadExcursionMm: number;
  seatShellDeflectionMm: number;
  headInjuryCriterionHIC: number;
  fiaPassStatus: 'PASSED' | 'MARGINAL' | 'FAILED';

  // Cockpit HVAC & Thermal Microclimate
  cockpitAirVolumeM3: number;
  glazingSolarHeatLoadWatts: number;
  hvacCoolingCapacityWatts: number;
  cabinAirTempC: number;
  cockpitAirChangeRateM3PerH: number;

  // Station breakdowns for CAD schematic
  stations: InteriorStationTelemetry[];

  // Dyno curve for deceleration & crash impact
  dynoSweep: InteriorDynoPoint[];
}

export const INTERIOR_CONSTANTS = {
  // Benchmark 992 GT3 RS interior packaging
  baseHPointXMm: 1180,               // 1,180 mm aft of front wheel centerline
  baseHPointZMm: 285,                // 285 mm above floor pan (ultra-low CG)
  seatBackAngleDeg: 23.5,            // Aggressive fixed-back bucket recline
  eyellipseDeltaXMm: -45,            // Eye centroid offset relative to H-point
  eyellipseDeltaZMm: 405,            // Eye height above H-point
  bonnetFrontLipXMm: -180,           // Front hood vent leading edge
  bonnetFrontLipZMm: 365,            // Low aerodynamic nose tip height (mm)
  roofInteriorZMm: 985,              // Underside of carbon roof skin

  // Pedal box architecture
  brakePedalRatio: 5.4,              // Mechanical pedal leverage
  masterCylinderPistonAreaCm2: 3.14, // 20mm primary cylinder
  maxPedalTravelMm: 48.0,

  // FIA 8862-2009 Safety thresholds
  maxAllowedHeadExcursionMm: 50.0,   // HANS excursion limit
  maxAllowedChestDecelG: 60.0,
  harnessWebbingNominalWidthMm: 76.0,// 3-inch motorsport webbing
  harnessLoadLimiterThresholdKN: 6.5,

  // Cabin HVAC volume
  cabinVolumeM3: 1.42,
  glazingAreaM2: 1.85,               // Gorilla Glass thin laminate glazing
};

export const INTERIOR_PRESETS = [
  {
    id: 'fia_60g_impact',
    name: 'FIA 8862-2009 60G Barrier Impact Test',
    description: 'Severe 60G crash pulse; harness load limiters trigger, carbon seat absorbs kinetic shock.',
    state: {
      driverHeightCm: 182,
      driverWeightKg: 78,
      brakePedalForceN: 450,
      decelerationG: 60.0,
      ambientSolarFluxWm2: 600,
      cabinHVACLevel: 'MED' as const,
      operatingPreset: 'fia_60g_impact' as const,
    },
  },
  {
    id: 'threshold_braking',
    name: 'Apex Sightline & 160-Bar Threshold Braking',
    description: 'Heavy trail-braking into Turn 1; 850N leg effort, 14.2° apex sightline over vented front bonnet.',
    state: {
      driverHeightCm: 180,
      driverWeightKg: 75,
      brakePedalForceN: 850,
      decelerationG: 1.65,
      ambientSolarFluxWm2: 650,
      cabinHVACLevel: 'MAX_TRACK' as const,
      operatingPreset: 'threshold_braking' as const,
    },
  },
  {
    id: 'desert_pulldown',
    name: 'Desert Ambient 45°C Cabin Thermal Pull-Down',
    description: 'High solar radiation (950 W/m²); 4.2 kW microclimate HVAC pulling cabin temp down to 21°C.',
    state: {
      driverHeightCm: 178,
      driverWeightKg: 82,
      brakePedalForceN: 120,
      decelerationG: 0.2,
      ambientSolarFluxWm2: 950,
      cabinHVACLevel: 'MAX_TRACK' as const,
      operatingPreset: 'desert_pulldown' as const,
    },
  },
  {
    id: 'driver_fitment_95th',
    name: '95th-Percentile Driver Fitment (195cm / 95kg)',
    description: 'Tall driver accommodation; verifying helmet-to-roof clearance (>45mm) and pedal reach.',
    state: {
      driverHeightCm: 195,
      driverWeightKg: 95,
      brakePedalForceN: 350,
      decelerationG: 0.8,
      ambientSolarFluxWm2: 500,
      cabinHVACLevel: 'MED' as const,
      operatingPreset: 'driver_fitment_95th' as const,
    },
  },
  {
    id: 'carbon_shell_compliance',
    name: 'Carbon Bucket Shell Compliance & Lateral G-Support',
    description: '1.45G high-speed sweeper; seat side bolsters resist lateral torso slip with <1mm deflection.',
    state: {
      driverHeightCm: 175,
      driverWeightKg: 72,
      brakePedalForceN: 220,
      decelerationG: 1.45,
      ambientSolarFluxWm2: 550,
      cabinHVACLevel: 'LOW' as const,
      operatingPreset: 'carbon_shell_compliance' as const,
    },
  },
];

/**
 * Calculates deterministic interior ergonomics, H-point coordinates, pedal box and crash dissipation.
 */
export function calculateInteriorDynamics(input: InteriorInputState): InteriorCalculationResult {
  const heightCm = Math.max(150, Math.min(210, input.driverHeightCm));
  const weightKg = Math.max(45, Math.min(130, input.driverWeightKg));
  const pedalForceN = Math.max(0, Math.min(1200, input.brakePedalForceN));
  const decelG = Math.max(0, Math.min(70, input.decelerationG));
  const solarFlux = input.ambientSolarFluxWm2 ?? 650;
  const hvacLevel = input.cabinHVACLevel ?? 'MED';

  // 1. SAE J1100 Ergonomics & Sightline Calculations
  const heightDeltaFactor = (heightCm - 180) / 100;
  const hPointX = Number((INTERIOR_CONSTANTS.baseHPointXMm + heightDeltaFactor * 45).toFixed(1));
  const hPointZ = Number((INTERIOR_CONSTANTS.baseHPointZMm - (weightKg - 75) * 0.12).toFixed(1));

  // Eyellipse centroid
  const eyeX = Number((hPointX + INTERIOR_CONSTANTS.eyellipseDeltaXMm - heightDeltaFactor * 25).toFixed(1));
  const eyeZ = Number((hPointZ + INTERIOR_CONSTANTS.eyellipseDeltaZMm + heightDeltaFactor * 65).toFixed(1));

  // Helmet crown height (average helmet adds ~90mm above eye level)
  const helmetCrownZ = eyeZ + 90;
  const helmetRoofClearanceMm = Number(Math.max(15, INTERIOR_CONSTANTS.roofInteriorZMm - helmetCrownZ).toFixed(1));

  // Forward downward apex sightline over front hood
  const dxBonnet = eyeX - INTERIOR_CONSTANTS.bonnetFrontLipXMm;
  const dzBonnet = eyeZ - INTERIOR_CONSTANTS.bonnetFrontLipZMm;
  const apexSightlineOverBonnetDeg = Number(((Math.atan2(dzBonnet, dxBonnet) * 180) / Math.PI).toFixed(2)); // ~14.2°

  // Steering wheel reach distance (standard 992 GT3 RS wheel is at X=940mm, Z=580mm)
  const wheelXMm = 940;
  const wheelZMm = 580;
  const steeringWheelReachDistanceMm = Number(
    Math.hypot(eyeX - wheelXMm - 120, eyeZ - wheelZMm - 180).toFixed(1)
  );

  // 2. Pedal Box Kinematics & Hydraulic Threshold Clamping
  const pedalRatio = INTERIOR_CONSTANTS.brakePedalRatio;
  const pushrodForceN = Number((pedalForceN * pedalRatio).toFixed(1));
  const travelFraction = Math.min(1.0, pedalForceN / 850);
  const brakePedalTravelMm = Number((travelFraction * INTERIOR_CONSTANTS.maxPedalTravelMm).toFixed(1));

  // Master cylinder pressure: P = F_pushrod / A_piston
  // A_piston = 3.14 cm² = 0.000314 m²
  const pressurePa = pushrodForceN / 0.000314;
  const masterCylinderPressureBar = Number(Math.min(185, pressurePa / 1e5).toFixed(1));

  const pedalEffortRating: 'MODERATE' | 'FIRM_MOTORSPORT' | 'THRESHOLD_LOCKUP' =
    pedalForceN > 700 ? 'THRESHOLD_LOCKUP' : pedalForceN > 300 ? 'FIRM_MOTORSPORT' : 'MODERATE';

  // 3. FIA 8862-2009 Deceleration & Crash Energy Dissipation
  // For normal driving (decelG < 2G), dynamic harness loads are low.
  // For crash pulse (decelG > 10G), load limiters engage.
  let chestDecelerationG: number;
  let harnessShoulderTensionKN: number;
  let harnessWebbingElongationPct: number;
  let hansHeadExcursionMm: number;
  let seatShellDeflectionMm: number;

  if (decelG <= 2.0) {
    chestDecelerationG = decelG;
    harnessShoulderTensionKN = Number(((weightKg * 9.81 * decelG * 0.5) / 1000).toFixed(2));
    harnessWebbingElongationPct = Number((harnessShoulderTensionKN * 0.8).toFixed(1));
    hansHeadExcursionMm = Number((decelG * 3.5).toFixed(1));
    seatShellDeflectionMm = Number((decelG * 0.45).toFixed(1));
  } else {
    // High-G crash dynamics with energy absorbing seat foam and harness limiter
    const peakDynamicForceN = (weightKg * 0.65) * (decelG * 9.81);
    const unmitigatedTensionKN = peakDynamicForceN / 2000; // Shared across two shoulder belts

    if (unmitigatedTensionKN <= INTERIOR_CONSTANTS.harnessLoadLimiterThresholdKN) {
      harnessShoulderTensionKN = Number(unmitigatedTensionKN.toFixed(2));
      chestDecelerationG = Number((decelG * 0.82).toFixed(1));
    } else {
      // Load limiter yields plastically to cap chest deceleration
      const excess = unmitigatedTensionKN - INTERIOR_CONSTANTS.harnessLoadLimiterThresholdKN;
      harnessShoulderTensionKN = Number((INTERIOR_CONSTANTS.harnessLoadLimiterThresholdKN + excess * 0.12).toFixed(2));
      chestDecelerationG = Number((INTERIOR_CONSTANTS.maxAllowedChestDecelG * (decelG / 60) * 0.72).toFixed(1));
    }

    harnessWebbingElongationPct = Number(Math.min(12.5, harnessShoulderTensionKN * 1.35).toFixed(1));
    hansHeadExcursionMm = Number(Math.min(48.5, 12 + (decelG / 60) * 28.5).toFixed(1));
    seatShellDeflectionMm = Number(Math.min(18.0, 1.2 + (decelG / 60) * 14.8).toFixed(1));
  }

  // Head Injury Criterion (HIC-15) estimate: HIC ~ (a_chest)^2.5 * dt
  const hicScore = decelG > 5 ? Number((Math.pow(chestDecelerationG, 1.85) * 0.62).toFixed(0)) : 12;

  const fiaPassStatus: 'PASSED' | 'MARGINAL' | 'FAILED' =
    hansHeadExcursionMm <= INTERIOR_CONSTANTS.maxAllowedHeadExcursionMm && chestDecelerationG <= INTERIOR_CONSTANTS.maxAllowedChestDecelG
      ? 'PASSED'
      : hansHeadExcursionMm <= 55 ? 'MARGINAL' : 'FAILED';

  // 4. Cockpit HVAC & Thermal Microclimate
  const solarHeatLoadWatts = Number((solarFlux * INTERIOR_CONSTANTS.glazingAreaM2 * 0.42).toFixed(0)); // ~505W solar absorption
  const hvacCoolingWatts =
    hvacLevel === 'MAX_TRACK' ? 4200 : hvacLevel === 'MED' ? 2600 : hvacLevel === 'LOW' ? 1400 : 0;
  const airChangeRateM3PerH = hvacLevel === 'MAX_TRACK' ? 380 : hvacLevel === 'MED' ? 240 : hvacLevel === 'LOW' ? 120 : 35;

  let cabinAirTempC: number;
  if (hvacLevel === 'OFF') {
    cabinAirTempC = Number((28 + (solarHeatLoadWatts / 180)).toFixed(1));
  } else {
    const netThermalWatts = solarHeatLoadWatts - hvacCoolingWatts;
    cabinAirTempC = Number(Math.max(18.5, 21.0 + (netThermalWatts / 500)).toFixed(1));
  }

  // 5. Stations for CAD Schematic
  const stations: InteriorStationTelemetry[] = [
    {
      stationId: 'ST.1',
      name: 'Driver Eyellipse & Sightline Window',
      xPositionMm: eyeX,
      zPositionMm: eyeZ,
      appliedLoadN: 0,
      clearanceMm: helmetRoofClearanceMm,
      stressOrComfortIndex: apexSightlineOverBonnetDeg,
    },
    {
      stationId: 'ST.2',
      name: 'Carbon-Composite Monocoque Seat Shell',
      xPositionMm: hPointX,
      zPositionMm: hPointZ,
      appliedLoadN: Number((weightKg * 9.81).toFixed(0)),
      clearanceMm: seatShellDeflectionMm,
      stressOrComfortIndex: 94.0, // Hip angle
    },
    {
      stationId: 'ST.3',
      name: '6-Point 3-Inch Motorsport Harness',
      xPositionMm: hPointX - 110,
      zPositionMm: hPointZ + 240,
      appliedLoadN: Number((harnessShoulderTensionKN * 1000).toFixed(0)),
      clearanceMm: Number(harnessWebbingElongationPct.toFixed(1)),
      stressOrComfortIndex: chestDecelerationG,
    },
    {
      stationId: 'ST.4',
      name: 'Adjustable Billet Pedal Box & Pushrod',
      xPositionMm: 340, // Distance forward near front bulkhead
      zPositionMm: 110,
      appliedLoadN: pedalForceN,
      clearanceMm: brakePedalTravelMm,
      stressOrComfortIndex: masterCylinderPressureBar,
    },
    {
      stationId: 'ST.5',
      name: 'Lightweight Glazing & HVAC Airflow Vent',
      xPositionMm: 850,
      zPositionMm: 620,
      appliedLoadN: solarHeatLoadWatts,
      clearanceMm: airChangeRateM3PerH,
      stressOrComfortIndex: cabinAirTempC,
    },
  ];

  // 6. Dyno Sweep across crash deceleration pulses (0 to 65 G)
  const dynoSweep: InteriorDynoPoint[] = [];
  for (let g = 0; g <= 65; g += 5) {
    const sweepChestG = g <= 2 ? g : Number((Math.min(58, g * 0.76)).toFixed(1));
    const sweepTension = g <= 2 ? (g * 0.4) : Number((Math.min(7.2, 1.2 + (g / 60) * 5.6)).toFixed(2));
    const sweepExcursion = g <= 2 ? (g * 3.5) : Number((Math.min(48.5, 12 + (g / 60) * 28.5)).toFixed(1));
    const sweepDeflection = g <= 2 ? (g * 0.45) : Number((Math.min(18.0, 1.2 + (g / 60) * 14.8)).toFixed(1));
    const sweepHic = g > 5 ? Number((Math.pow(sweepChestG, 1.85) * 0.62).toFixed(0)) : 10;

    dynoSweep.push({
      impactDecelG: g,
      chestDecelG: sweepChestG,
      harnessTensionKN: sweepTension,
      headExcursionMm: sweepExcursion,
      seatShellDeflectionMm: sweepDeflection,
      hicScore: sweepHic,
    });
  }

  return {
    hPointCoordsMm: { x: hPointX, z: hPointZ },
    eyellipseCoordsMm: { x: eyeX, z: eyeZ },
    torsoBackAngleDeg: INTERIOR_CONSTANTS.seatBackAngleDeg,
    apexSightlineOverBonnetDeg,
    helmetRoofClearanceMm,
    steeringWheelReachDistanceMm,
    pedalLeverRatio: pedalRatio,
    brakePedalTravelMm,
    pushrodForceN,
    masterCylinderPressureBar,
    pedalEffortRating,
    crashDecelerationG: decelG,
    chestDecelerationG,
    harnessWebbingElongationPct,
    harnessShoulderTensionKN,
    hansHeadExcursionMm,
    seatShellDeflectionMm,
    headInjuryCriterionHIC: hicScore,
    fiaPassStatus,
    cockpitAirVolumeM3: INTERIOR_CONSTANTS.cabinVolumeM3,
    glazingSolarHeatLoadWatts: solarHeatLoadWatts,
    hvacCoolingCapacityWatts: hvacCoolingWatts,
    cabinAirTempC,
    cockpitAirChangeRateM3PerH: airChangeRateM3PerH,
    stations,
    dynoSweep,
  };
}
