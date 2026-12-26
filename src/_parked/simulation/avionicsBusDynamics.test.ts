/**
 * avionicsBusDynamics.test.ts
 *
 * Unit test suite for Electrical & Avionics Bus Dynamics, Zonal Harness,
 * Domain Controllers & Power Distribution (ADS-2026 Chapter 70).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateAvionicsDynamics,
  AVIONICS_CONSTANTS,
  AVIONICS_PRESETS,
} from './avionicsBusDynamics';

describe('Avionics & Electrical Bus Dynamics (ADS-2026 Chapter 70)', () => {
  it('should verify zonal architecture harness length and mass reduction', () => {
    const res = calculateAvionicsDynamics(AVIONICS_PRESETS[0].state);

    assert.strictEqual(res.conventionalHarnessLengthM, 2840);
    assert.strictEqual(res.zonalHarnessLengthM, 1420);
    assert.strictEqual(res.harnessLengthReductionPct, 50.0);
    assert.ok(res.harnessMassSavingKg > 20.0, `Mass saving ${res.harnessMassSavingKg}kg expected > 20kg`);
    assert.ok(res.signalPropagationDelayNs > 50 && res.signalPropagationDelayNs < 120);
  });

  it('should report realistic domain controller power and operating temperatures', () => {
    const trackRes = calculateAvionicsDynamics(AVIONICS_PRESETS[0].state);

    assert.strictEqual(trackRes.domainControllers.length, 5);
    assert.ok(trackRes.totalComputePowerWatts > 100 && trackRes.totalComputePowerWatts < 750, `Compute power ${trackRes.totalComputePowerWatts}W expected in 100-750W range`);

    // Sleep mode should draw minimal compute power
    const sleepRes = calculateAvionicsDynamics(AVIONICS_PRESETS[4].state);
    assert.ok(sleepRes.totalComputePowerWatts < 1.0, `Sleep compute power ${sleepRes.totalComputePowerWatts}W expected < 1W`);
    assert.strictEqual(sleepRes.totalQuiescentCurrentMa, AVIONICS_CONSTANTS.baseQuiescentCurrentMa);
  });

  it('should evaluate multi-protocol bus utilization across Ethernet, CAN-FD, FlexRay and LIN', () => {
    const res = calculateAvionicsDynamics(AVIONICS_PRESETS[0].state);

    assert.strictEqual(res.busChannels.length, 4);
    
    // CAN-FD utilization under track telemetry
    const canChannel = res.busChannels.find((b) => b.busType === 'CAN_FD_5M');
    assert.ok(canChannel);
    assert.ok(canChannel.busUtilizationPct > 60.0, `CAN-FD utilization ${canChannel.busUtilizationPct}% expected > 60%`);

    // Ethernet utilization under diagnostic dump
    const diagRes = calculateAvionicsDynamics(AVIONICS_PRESETS[2].state);
    const ethChannel = diagRes.busChannels.find((b) => b.busType === 'Ethernet_1000BASE_T1');
    assert.ok(ethChannel);
    assert.ok(ethChannel.busUtilizationPct > 75.0, `DoIP Ethernet utilization ${ethChannel.busUtilizationPct}% expected > 75%`);
  });

  it('should maintain 48V auxiliary rail and 12V LiFePO4 battery regulation', () => {
    const res = calculateAvionicsDynamics(AVIONICS_PRESETS[0].state);

    assert.ok(res.mainBatteryVoltageV >= 12.0 && res.mainBatteryVoltageV <= 14.5);
    assert.ok(res.auxiliary48VRailVoltageV >= 46.0 && res.auxiliary48VRailVoltageV <= 50.0);
    assert.ok(res.dcDcConverterEfficiencyPct > 90.0, `DC-DC efficiency ${res.dcDcConverterEfficiencyPct}% expected > 90%`);
  });

  it('should execute and validate all 5 curated avionics presets without physical violations', () => {
    for (const preset of AVIONICS_PRESETS) {
      const res = calculateAvionicsDynamics(preset.state);
      assert.ok(res.totalNetworkThroughputMbps >= 0);
      assert.ok(res.averageBusLatencyMs >= 0 && res.averageBusLatencyMs <= 50);
      assert.ok(res.dynoSweep.length >= 20);
    }
  });
});
