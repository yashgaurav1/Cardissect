import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateThermalCoolingDynamics,
  DEFAULT_992_GT3_RS_RADIATOR,
  THERMAL_CIRCUIT_PRESETS,
} from './thermalCoolingDynamics';

describe('Thermal & Heat Exchanger ε-NTU Dynamics (ADS-2026 Ch. 60)', () => {
  it('should calculate combustion energy balance and heat rejection targets from brake power', () => {
    const result = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 150,
      engineRPM: 7000,
      brakePowerKW: 300,
      ambientTempC: 22,
      coolantTempC: 90,
      oilTempC: 98,
    });

    // Total combustion heat = 300 / 0.365 ≈ 821.9 kW
    assert.ok(result.heatCombustionTotalKW > 800 && result.heatCombustionTotalKW < 850);
    // Coolant target ≈ 27.2% of combustion heat ≈ 223 kW
    assert.ok(result.heatRejectionCoolantTargetKW > 210 && result.heatRejectionCoolantTargetKW < 240);
    // Oil target ≈ 8.2% of combustion heat ≈ 67 kW
    assert.ok(result.heatRejectionOilTargetKW > 60 && result.heatRejectionOilTargetKW < 75);
    // Exhaust target ≈ 31.0% ≈ 254 kW
    assert.ok(result.heatRejectionExhaustKW > 240 && result.heatRejectionExhaustKW < 270);
  });

  it('should verify wax-pellet thermostat valve kinematics across cracking, modulating and fully open states', () => {
    // 1. Below cracking temperature (<= 82°C)
    const cold = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 50,
      engineRPM: 2500,
      brakePowerKW: 40,
      ambientTempC: 15,
      coolantTempC: 75,
      oilTempC: 70,
    });
    assert.strictEqual(cold.thermostatStrokePct, 0);
    assert.strictEqual(cold.thermostatState, 'CLOSED_BYPASS');
    assert.strictEqual(cold.bypassFlowFraction, 1.0);
    assert.strictEqual(cold.radiatorCoolantFlowLMin, 0);

    // 2. Modulating range (88.5°C = 50% stroke)
    const modulating = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 100,
      engineRPM: 5000,
      brakePowerKW: 150,
      ambientTempC: 20,
      coolantTempC: 88.5,
      oilTempC: 92,
    });
    assert.strictEqual(modulating.thermostatState, 'MODULATING');
    assert.ok(modulating.thermostatStrokePct >= 49 && modulating.thermostatStrokePct <= 51);
    assert.ok(modulating.radiatorCoolantFlowLMin > 0 && modulating.bypassCoolantFlowLMin > 0);

    // 3. Fully open (>= 95°C)
    const hot = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 220,
      engineRPM: 8500,
      brakePowerKW: 370,
      ambientTempC: 25,
      coolantTempC: 98,
      oilTempC: 108,
    });
    assert.strictEqual(hot.thermostatStrokePct, 100);
    assert.strictEqual(hot.thermostatState, 'FULLY_OPEN');
    assert.strictEqual(hot.bypassFlowFraction, 0.0);
    assert.strictEqual(hot.radiatorFlowFraction, 1.0);
    assert.strictEqual(hot.bypassCoolantFlowLMin, 0);
  });

  it('should scale mechanical water pump flow rate with engine RPM', () => {
    const idle = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 0,
      engineRPM: 850,
      brakePowerKW: 10,
      ambientTempC: 20,
      coolantTempC: 90,
      oilTempC: 90,
    });
    const redline = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 250,
      engineRPM: 9000,
      brakePowerKW: 386,
      ambientTempC: 20,
      coolantTempC: 95,
      oilTempC: 105,
    });

    assert.strictEqual(idle.waterPumpFlowLMin, 32.0);
    assert.strictEqual(redline.waterPumpFlowLMin, 240.0);
    assert.ok(redline.waterPumpPressureBar > idle.waterPumpPressureBar);
  });

  it('should correctly calculate aerothermodynamic ram air face velocity and mass flow', () => {
    const highSpeed = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 200, // 55.55 m/s
      engineRPM: 7500,
      brakePowerKW: 320,
      ambientTempC: 20,
      coolantTempC: 92,
      oilTempC: 100,
    });

    // Ram dynamic pressure = 0.5 * rho * v^2 ≈ 0.5 * 1.204 * 55.55^2 ≈ 1858 Pa
    assert.ok(highSpeed.ramAirDynamicPressurePa > 1700 && highSpeed.ramAirDynamicPressurePa < 2000);
    // Face velocity = 55.55 * 0.72 ≈ 40.0 m/s
    assert.ok(highSpeed.radiatorFaceAirspeedMS > 35 && highSpeed.radiatorFaceAirspeedMS < 45);
    assert.ok(highSpeed.radiatorAirMassFlowKGS > 10.0);
  });

  it('should compute valid ε-NTU heat exchanger effectiveness and heat rejection', () => {
    const result = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 160,
      engineRPM: 7000,
      brakePowerKW: 280,
      ambientTempC: 22,
      coolantTempC: 94,
      oilTempC: 102,
    });

    // Effectiveness must be between 0.05 and 0.98
    assert.ok(result.effectivenessEpsilon > 0.3 && result.effectivenessEpsilon < 0.95);
    assert.ok(result.ntu > 0.5);
    // Actual heat rejection must be strictly less than maximum theoretical heat rejection
    assert.ok(result.actualRadiatorHeatRejectionKW > 0);
    assert.ok(result.actualRadiatorHeatRejectionKW <= result.maxTheoreticalHeatRejectionKW);
    // Coolant delta T must be positive (fluid cools down across core)
    assert.ok(result.coolantDeltaTC > 0);
    assert.ok(result.coolantOutletTempC < 94);
    // Air delta T must be positive (air warms up across core)
    assert.ok(result.airDeltaTC > 0);
    assert.ok(result.airExitTempC > 22);
  });

  it('should elevate boiling point of 50/50 water-glycol under 1.4 bar relief cap', () => {
    const result = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 180,
      engineRPM: 8000,
      brakePowerKW: 340,
      ambientTempC: 30,
      coolantTempC: 100,
      oilTempC: 110,
      coolingCircuitPressureBar: 1.4,
    });

    // Elevated boiling point ≈ 107.5 + 1.4 * 18.2 ≈ 133.0°C
    assert.ok(result.glycolBoilingPointC > 130 && result.glycolBoilingPointC < 135);
    // Safety headroom to boil must be positive
    assert.ok(result.safetyMarginToBoilingC > 30);
  });

  it('should model stationary pit lane thermal soak enthalpy migration', () => {
    // Moving car at 180 km/h: zero thermal soak
    const moving = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 180,
      engineRPM: 8000,
      brakePowerKW: 350,
      ambientTempC: 25,
      coolantTempC: 102,
      oilTempC: 110,
    });
    assert.strictEqual(moving.thermalSoakDeltaC, 0);

    // Stationary vehicle (0 km/h) coming in hot (102°C): thermal soak spike
    const stoppedHot = calculateThermalCoolingDynamics({
      vehicleSpeedKMH: 0,
      engineRPM: 1100,
      brakePowerKW: 20,
      ambientTempC: 25,
      coolantTempC: 102,
      oilTempC: 110,
      auxiliaryFanActive: true,
    });
    assert.ok(stoppedHot.thermalSoakDeltaC > 2.0 && stoppedHot.thermalSoakDeltaC < 12.0);
  });

  it('should successfully execute all 5 curated motorsport circuit presets', () => {
    for (const preset of THERMAL_CIRCUIT_PRESETS) {
      const result = calculateThermalCoolingDynamics(preset);

      assert.ok(result.heatCombustionTotalKW > 0);
      assert.ok(result.glycolBoilingPointC > 125);
      assert.ok(result.radiatorSweepCurve.length === 9);
      assert.ok(result.actualRadiatorHeatRejectionKW >= 0);
    }
  });
});
