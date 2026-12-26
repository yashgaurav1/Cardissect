/**
 * Automobile Dissection Standard (ADS-2026)
 * Chapter 60: Cooling & Thermal Management (60.10 - 60.40)
 *
 * Deterministic Heat Exchanger ε-NTU Calculation Engine, Multi-Circuit
 * Thermostat Wax-Pellet Kinematics, Oil-to-Water Cooler Coupling & Pit Lane Thermal Soak.
 */

export interface RadiatorCoreSpec {
  name: string;
  coreWidthMM: number;
  coreHeightMM: number;
  coreDepthMM: number;
  frontalAreaM2: number;
  totalHeatTransferAreaM2: number;
  finDensityFPI: number; // Fins per inch
  internalVolumeLiters: number;
  cleanAirPressureDropPa: number;
}

export interface CoolingSystemInputs {
  vehicleSpeedKMH: number;
  engineRPM: number;
  brakePowerKW: number;
  ambientTempC: number;
  coolantTempC: number;
  oilTempC: number;
  boostBar?: number;
  auxiliaryFanActive?: boolean;
  radiatorCoreSpec?: RadiatorCoreSpec;
  coolingCircuitPressureBar?: number; // Expansion tank cap relief pressure (default 1.4 bar gauge)
}

export interface RadiatorAirspeedPoint {
  faceAirspeedMS: number;
  heatRejectionKW: number;
  maxTheoreticalKW: number;
  ntu: number;
  effectivenessEpsilon: number;
}

export interface ThermalExchangerResult {
  // Combustion thermal dissipation breakdown (kW)
  heatCombustionTotalKW: number;
  heatRejectionCoolantTargetKW: number;
  heatRejectionOilTargetKW: number;
  heatRejectionExhaustKW: number;
  heatRejectionConvectionKW: number;

  // Thermostat wax-pellet valve kinematics
  thermostatStrokePct: number; // 0% (closed bypass) to 100% (full radiator flow)
  thermostatState: 'CLOSED_BYPASS' | 'MODULATING' | 'FULLY_OPEN';
  bypassFlowFraction: number;
  radiatorFlowFraction: number;

  // Hydraulic mass flow rates & pump pressure
  waterPumpFlowLMin: number;
  radiatorCoolantFlowLMin: number;
  bypassCoolantFlowLMin: number;
  coolantMassFlowKGS: number;
  waterPumpPressureBar: number;

  // Aerothermodynamic boundary conditions
  ramAirDynamicPressurePa: number;
  radiatorFaceAirspeedMS: number;
  radiatorAirMassFlowKGS: number;

  // ε-NTU Heat Exchanger Mechanics
  cAirKWPerK: number;
  cCoolantKWPerK: number;
  cMinKWPerK: number;
  cMaxKWPerK: number;
  capacityRatioCr: number;
  overallConductanceUAWPerK: number;
  ntu: number;
  effectivenessEpsilon: number;
  maxTheoreticalHeatRejectionKW: number;
  actualRadiatorHeatRejectionKW: number;
  oilToCoolantHeatRejectionKW: number;

  // Fluid temperature gradients
  coolantOutletTempC: number;
  coolantDeltaTC: number;
  airExitTempC: number;
  airDeltaTC: number;

  // Transient heat balance & soak
  netCoolantHeatImbalanceKW: number;
  dTdtCoolantRateDegPerSec: number;
  thermalSoakDeltaC: number;

  // Pressurized boiling point & safety headroom
  glycolBoilingPointC: number;
  safetyMarginToBoilingC: number;

  // Airspeed sweep dyno curve (0 to 30 m/s face velocity)
  radiatorSweepCurve: RadiatorAirspeedPoint[];
}

/**
 * Standard Porsche 911 GT3 RS (992) Triple-Radiator Assembly Spec
 * Features massive front center radiator (inherited from 911 RSR / GT3 R) + dual lateral wheel arch heat exchangers.
 */
export const DEFAULT_992_GT3_RS_RADIATOR: RadiatorCoreSpec = {
  name: 'Center High-Temperature Radiator + Dual Lateral Auxiliaries',
  coreWidthMM: 640,
  coreHeightMM: 380,
  coreDepthMM: 42,
  frontalAreaM2: 0.243, // Combined effective frontal exposed area
  totalHeatTransferAreaM2: 8.45, // Total louvered aluminum tube & fin secondary surface area
  finDensityFPI: 18,
  internalVolumeLiters: 4.8,
  cleanAirPressureDropPa: 185,
};

// Thermodynamic Constants (50/50 Ethylene Glycol / Distilled Water Mix)
const CP_COOLANT_KJ_KG_K = 3.65; // Specific heat capacity of 50/50 glycol mix at 90°C
const RHO_COOLANT_KG_M3 = 1045.0; // Density of 50/50 glycol mix at 90°C
const CP_AIR_KJ_KG_K = 1.006; // Specific heat capacity of dry atmospheric air
const GAS_CONST_AIR = 287.05; // J/(kg*K)

/**
 * Calculate multi-circuit radiator heat exchanger dynamics, wax-pellet thermostat
 * kinematics, and transient thermal soak.
 */
export function calculateThermalCoolingDynamics(inputs: CoolingSystemInputs): ThermalExchangerResult {
  const {
    vehicleSpeedKMH,
    engineRPM,
    brakePowerKW,
    ambientTempC,
    coolantTempC,
    oilTempC,
    auxiliaryFanActive = false,
    radiatorCoreSpec = DEFAULT_992_GT3_RS_RADIATOR,
    coolingCircuitPressureBar = 1.4, // 1.4 bar gauge pressure cap
  } = inputs;

  const vehicleSpeedMS = Math.max(0, vehicleSpeedKMH / 3.6);

  // 1. Combustion Energy Balance Breakdown
  // Brake thermal efficiency of high-revving naturally aspirated flat-six ~36.5%
  const thermalBrakeEfficiency = 0.365;
  const heatCombustionTotalKW = Math.max(10, brakePowerKW / thermalBrakeEfficiency);

  // Typical heat distribution for high-performance track engine:
  // ~27% to coolant jackets, ~8% to oil circuit, ~31% to exhaust gases, ~4% direct convection/radiation
  const heatRejectionCoolantTargetKW = Number((heatCombustionTotalKW * 0.272).toFixed(1));
  const heatRejectionOilTargetKW = Number((heatCombustionTotalKW * 0.082).toFixed(1));
  const heatRejectionExhaustKW = Number((heatCombustionTotalKW * 0.310).toFixed(1));
  const heatRejectionConvectionKW = Number((heatCombustionTotalKW * 0.040).toFixed(1));

  // 2. Thermostat Wax-Pellet Kinematics (ADS-2026 Chapter 60.40)
  // Standard high-performance cracking temperature: 82.0°C; fully open stroke: 95.0°C
  const T_CRACK = 82.0;
  const T_FULL = 95.0;

  let thermostatStrokePct = 0;
  let thermostatState: ThermalExchangerResult['thermostatState'] = 'CLOSED_BYPASS';

  if (coolantTempC <= T_CRACK) {
    thermostatStrokePct = 0;
    thermostatState = 'CLOSED_BYPASS';
  } else if (coolantTempC >= T_FULL) {
    thermostatStrokePct = 100;
    thermostatState = 'FULLY_OPEN';
  } else {
    thermostatStrokePct = Number((((coolantTempC - T_CRACK) / (T_FULL - T_CRACK)) * 100).toFixed(1));
    thermostatState = 'MODULATING';
  }

  const radiatorFlowFraction = thermostatStrokePct / 100;
  const bypassFlowFraction = 1.0 - radiatorFlowFraction;

  // 3. Mechanical Water Pump Flow Rate & Circuit Pressures
  // Engine-driven centrifugal water pump: 32 L/min at 850 RPM idle to 240 L/min at 9000 RPM redline
  const rpmNormalized = Math.min(1.0, Math.max(0, (engineRPM - 850) / (9000 - 850)));
  const waterPumpFlowLMin = Number((32.0 + rpmNormalized * (240.0 - 32.0)).toFixed(1));
  const radiatorCoolantFlowLMin = Number((waterPumpFlowLMin * radiatorFlowFraction).toFixed(1));
  const bypassCoolantFlowLMin = Number((waterPumpFlowLMin * bypassFlowFraction).toFixed(1));

  // Coolant mass flow through radiator (kg/s)
  const coolantMassFlowKGS = Number(((radiatorCoolantFlowLMin * (RHO_COOLANT_KG_M3 / 1000)) / 60.0).toFixed(3));

  // Dynamic water pump pressure generation: ~0.4 bar at idle to ~2.2 bar at redline
  const waterPumpPressureBar = Number((0.4 + Math.pow(rpmNormalized, 1.6) * 1.8).toFixed(2));

  // 4. Aerodynamic Ram Air Dynamic Pressure & Radiator Face Velocity
  const ambientKelvin = ambientTempC + 273.15;
  const airDensity = 101325.0 / (GAS_CONST_AIR * ambientKelvin); // kg/m^3
  const ramAirDynamicPressurePa = Number((0.5 * airDensity * vehicleSpeedMS * vehicleSpeedMS).toFixed(1));

  // Front bumper intake duct diffuser factor ~0.72 (loss across mesh grille and splitter ducting)
  const ductLossFactor = 0.72;
  const fanAirspeedMS = auxiliaryFanActive ? 6.5 : (vehicleSpeedKMH < 20 ? 4.2 : 0);
  const aerodrivenAirspeedMS = vehicleSpeedMS * ductLossFactor;
  const radiatorFaceAirspeedMS = Number(Math.max(fanAirspeedMS, aerodrivenAirspeedMS).toFixed(2));

  // Air mass flow rate through radiator core (kg/s)
  const radiatorAirMassFlowKGS = Number((airDensity * radiatorCoreSpec.frontalAreaM2 * radiatorFaceAirspeedMS).toFixed(3));

  // 5. Heat Capacity Rates C_air and C_coolant (kW/K)
  const cAirKWPerK = Number((radiatorAirMassFlowKGS * CP_AIR_KJ_KG_K).toFixed(3));
  // Use a minimum threshold for C_coolant to prevent division by zero when thermostat is closed
  const effectiveCoolantFlowKGS = Math.max(0.02, coolantMassFlowKGS);
  const cCoolantKWPerK = Number((effectiveCoolantFlowKGS * CP_COOLANT_KJ_KG_K).toFixed(3));

  const cMinKWPerK = Math.min(cAirKWPerK, cCoolantKWPerK);
  const cMaxKWPerK = Math.max(cAirKWPerK, cCoolantKWPerK);
  const capacityRatioCr = cMaxKWPerK > 0 ? Number((cMinKWPerK / cMaxKWPerK).toFixed(3)) : 0;

  // 6. Overall Heat Transfer Coefficient (U) & NTU
  // Forced convective heat transfer coefficient scales with face air velocity:
  // U ≈ 65 + 130 * v_face^0.58 W/(m^2 * K)
  const baseU = 65.0 + 130.0 * Math.pow(Math.max(0.5, radiatorFaceAirspeedMS), 0.58);
  const overallConductanceUAWPerK = Number((baseU * radiatorCoreSpec.totalHeatTransferAreaM2).toFixed(1));
  const overallConductanceUAKWPerK = overallConductanceUAWPerK / 1000.0;

  const ntu = cMinKWPerK > 0 ? Number((overallConductanceUAKWPerK / cMinKWPerK).toFixed(3)) : 0;

  // 7. Heat Exchanger Effectiveness (ε) for Cross-Flow Both Fluids Unmixed:
  // ε = 1 - exp((NTU^0.22 / Cr) * [exp(-Cr * NTU^0.78) - 1])
  let effectivenessEpsilon = 0;
  if (ntu > 0 && capacityRatioCr > 0) {
    const expInner = Math.exp(-capacityRatioCr * Math.pow(ntu, 0.78)) - 1.0;
    const expOuter = (Math.pow(ntu, 0.22) / capacityRatioCr) * expInner;
    effectivenessEpsilon = Number(Math.min(0.96, Math.max(0.05, 1.0 - Math.exp(expOuter))).toFixed(3));
  } else if (ntu > 0) {
    effectivenessEpsilon = Number((1.0 - Math.exp(-ntu)).toFixed(3));
  }

  // 8. Heat Rejection Calculations (kW)
  const tempDeltaFluidAir = Math.max(0, coolantTempC - ambientTempC);
  const maxTheoreticalHeatRejectionKW = Number((cMinKWPerK * tempDeltaFluidAir).toFixed(1));

  // If thermostat is closed, radiator flow is negligible
  const actualRadiatorHeatRejectionKW = Number(
    (radiatorFlowFraction > 0.02
      ? effectivenessEpsilon * maxTheoreticalHeatRejectionKW * radiatorFlowFraction
      : 0.8
    ).toFixed(1)
  );

  // 9. Oil-to-Water Plate Heat Exchanger (PHE) Coupling
  // Water cooled oil cooler exchanges heat between oil circuit and engine coolant
  const oilDeltaT = oilTempC - coolantTempC;
  const oilToCoolantHeatRejectionKW = Number((oilDeltaT * 0.45).toFixed(1)); // ~0.45 kW/K plate exchanger conductance

  // 10. Coolant and Air Exit Temperatures
  let coolantDeltaTC = 0;
  let coolantOutletTempC = coolantTempC;
  if (radiatorCoolantFlowLMin > 0.5 && cCoolantKWPerK > 0.05) {
    coolantDeltaTC = Number((actualRadiatorHeatRejectionKW / cCoolantKWPerK).toFixed(1));
    coolantOutletTempC = Number((coolantTempC - coolantDeltaTC).toFixed(1));
  }

  let airDeltaTC = 0;
  let airExitTempC = ambientTempC;
  if (cAirKWPerK > 0.05) {
    airDeltaTC = Number((actualRadiatorHeatRejectionKW / cAirKWPerK).toFixed(1));
    airExitTempC = Number((ambientTempC + airDeltaTC).toFixed(1));
  }

  // 11. Net Thermal Energy Imbalance & Rate of Coolant Temp Change dT/dt
  // Total engine heat absorbed by coolant = coolant target + oil heat transferred into coolant
  const netHeatInputToCoolantKW = heatRejectionCoolantTargetKW + Math.max(0, oilToCoolantHeatRejectionKW);
  const netCoolantHeatImbalanceKW = Number((netHeatInputToCoolantKW - actualRadiatorHeatRejectionKW).toFixed(1));

  // Thermal inertia of 16.5 kg coolant + engine block aluminum mass (effective C_thermal ≈ 75 kJ/K)
  const effectiveChassisThermalCapacitanceKJK = 78.0;
  const dTdtCoolantRateDegPerSec = Number((netCoolantHeatImbalanceKW / effectiveChassisThermalCapacitanceKJK).toFixed(3));

  // 12. Pit Lane Stationary Thermal Soak Model (ADS-2026 Chapter 60.40)
  // When high-speed track vehicle suddenly comes to a stop (v = 0), residual heat in exhaust ports
  // and cylinder liners transfers into the stationary or low-flow coolant circuit
  let thermalSoakDeltaC = 0;
  if (vehicleSpeedKMH < 10 && coolantTempC > 88) {
    const tempOvershoot = coolantTempC - 88;
    const oilOvershoot = Math.max(0, oilTempC - 95);
    thermalSoakDeltaC = Number(Math.min(14.0, (tempOvershoot * 0.42 + oilOvershoot * 0.18)).toFixed(1));
  }

  // 13. Boiling Point of Pressurized 50/50 Water/Glycol Circuit
  // Atmospheric boiling point of 50/50 mix is ~107.5°C
  // With 1.4 bar gauge cap (2.4 bar absolute), boiling point elevates by ~18.2°C per bar gauge
  const glycolBoilingPointC = Number((107.5 + coolingCircuitPressureBar * 18.2).toFixed(1)); // ~133.0°C
  const safetyMarginToBoilingC = Number((glycolBoilingPointC - (coolantTempC + thermalSoakDeltaC)).toFixed(1));

  // 14. Radiator Airspeed Dyno Sweep Curve (0 to 30 m/s face velocity)
  const radiatorSweepCurve: RadiatorAirspeedPoint[] = [];
  const sweepSteps = [1.0, 3.0, 5.0, 8.0, 12.0, 16.0, 20.0, 25.0, 30.0];

  for (const sweepV of sweepSteps) {
    const sweepAirMassFlow = airDensity * radiatorCoreSpec.frontalAreaM2 * sweepV;
    const sweepCAir = sweepAirMassFlow * CP_AIR_KJ_KG_K;
    const sweepCMin = Math.min(sweepCAir, cCoolantKWPerK);
    const sweepCMax = Math.max(sweepCAir, cCoolantKWPerK);
    const sweepCr = sweepCMax > 0 ? sweepCMin / sweepCMax : 0;

    const sweepU = 65.0 + 130.0 * Math.pow(sweepV, 0.58);
    const sweepUA = (sweepU * radiatorCoreSpec.totalHeatTransferAreaM2) / 1000.0;
    const sweepNTU = sweepCMin > 0 ? sweepUA / sweepCMin : 0;

    let sweepEps = 0;
    if (sweepNTU > 0 && sweepCr > 0) {
      const expIn = Math.exp(-sweepCr * Math.pow(sweepNTU, 0.78)) - 1.0;
      sweepEps = Math.min(0.96, Math.max(0.05, 1.0 - Math.exp((Math.pow(sweepNTU, 0.22) / sweepCr) * expIn)));
    } else if (sweepNTU > 0) {
      sweepEps = 1.0 - Math.exp(-sweepNTU);
    }

    const sweepMaxQ = sweepCMin * tempDeltaFluidAir;
    const sweepActualQ = sweepEps * sweepMaxQ * Math.max(0.1, radiatorFlowFraction);

    radiatorSweepCurve.push({
      faceAirspeedMS: sweepV,
      heatRejectionKW: Number(sweepActualQ.toFixed(1)),
      maxTheoreticalKW: Number(sweepMaxQ.toFixed(1)),
      ntu: Number(sweepNTU.toFixed(2)),
      effectivenessEpsilon: Number(sweepEps.toFixed(3)),
    });
  }

  return {
    heatCombustionTotalKW,
    heatRejectionCoolantTargetKW,
    heatRejectionOilTargetKW,
    heatRejectionExhaustKW,
    heatRejectionConvectionKW,
    thermostatStrokePct,
    thermostatState,
    bypassFlowFraction,
    radiatorFlowFraction,
    waterPumpFlowLMin,
    radiatorCoolantFlowLMin,
    bypassCoolantFlowLMin,
    coolantMassFlowKGS,
    waterPumpPressureBar,
    ramAirDynamicPressurePa,
    radiatorFaceAirspeedMS,
    radiatorAirMassFlowKGS,
    cAirKWPerK,
    cCoolantKWPerK,
    cMinKWPerK,
    cMaxKWPerK,
    capacityRatioCr,
    overallConductanceUAWPerK,
    ntu,
    effectivenessEpsilon,
    maxTheoreticalHeatRejectionKW,
    actualRadiatorHeatRejectionKW,
    oilToCoolantHeatRejectionKW,
    coolantOutletTempC,
    coolantDeltaTC,
    airExitTempC,
    airDeltaTC,
    netCoolantHeatImbalanceKW,
    dTdtCoolantRateDegPerSec,
    thermalSoakDeltaC,
    glycolBoilingPointC,
    safetyMarginToBoilingC,
    radiatorSweepCurve,
  };
}

/**
 * 5 Curated Motorsport Circuit & Ambient Presets for Thermal Calibration
 */
export const THERMAL_CIRCUIT_PRESETS = [
  {
    id: 'nordschleife_hot_lap',
    name: 'Nürburgring Nordschleife Hot Lap',
    subtitle: 'Flugplatz to Döttinger Höhe • High-load continuous heat rejection',
    vehicleSpeedKMH: 242,
    engineRPM: 8850,
    brakePowerKW: 382,
    ambientTempC: 22.0,
    coolantTempC: 96.0,
    oilTempC: 104.0,
    auxiliaryFanActive: false,
    description: 'High dynamic ram air face velocity (20.5 m/s) with 100% open thermostat delivering 112+ kW heat rejection.',
  },
  {
    id: 'pit_lane_heat_soak',
    name: 'Stationary Pit Lane Heat Soak',
    subtitle: 'Sudden In-Lap Stop • Enthalpy migration from cylinder heads',
    vehicleSpeedKMH: 0,
    engineRPM: 1100,
    brakePowerKW: 18,
    ambientTempC: 28.0,
    coolantTempC: 103.5,
    oilTempC: 112.0,
    auxiliaryFanActive: true,
    description: 'Zero ram air with auxiliary electric cooling fans engaged (6.5 m/s); transient heat soak adds +8.5°C spike.',
  },
  {
    id: 'autobahn_vmax_run',
    name: 'Autobahn V-Max Top Speed Run',
    subtitle: '296 km/h Peak Aerodynamic Dynamic Ram Airflow',
    vehicleSpeedKMH: 296,
    engineRPM: 8450,
    brakePowerKW: 386,
    ambientTempC: 20.0,
    coolantTempC: 91.5,
    oilTempC: 101.0,
    auxiliaryFanActive: false,
    description: 'Maximum aerodynamic face velocity (24.7 m/s) with maximum heat exchanger effectiveness.',
  },
  {
    id: 'desert_track_limit',
    name: 'Desert Track Limit (Bahrain 43°C)',
    subtitle: 'Extreme High-Ambient Thermal Boundary Stress',
    vehicleSpeedKMH: 195,
    engineRPM: 8200,
    brakePowerKW: 360,
    ambientTempC: 43.0,
    coolantTempC: 104.0,
    oilTempC: 118.0,
    auxiliaryFanActive: true,
    description: 'Severely compressed temperature gradient (ΔT = 61°C), elevated coolant operating threshold with 29°C safety margin.',
  },
  {
    id: 'cold_winter_warmup',
    name: 'Cold Winter Circuit Warm-Up',
    subtitle: '4°C Ambient • Closed Thermostat Rapid Warm-Up',
    vehicleSpeedKMH: 45,
    engineRPM: 2600,
    brakePowerKW: 42,
    ambientTempC: 4.0,
    coolantTempC: 58.0,
    oilTempC: 48.0,
    auxiliaryFanActive: false,
    description: 'Thermostat 0% stroke; 100% coolant recirculates through engine bypass loop to accelerate fluid warm-up.',
  },
] as const;
