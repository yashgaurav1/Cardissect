import { describe, it } from 'node:test';
import assert from 'node:assert';
import { useSimulationStore, computeTelemetryAtT } from './simulationStore';
import benchmarkPorsche from '../data/vehicles/porsche-911-gt3-rs-992.json';
import chironData from '../data/vehicles/bugatti-chiron-super-sport.json';
import neveraData from '../data/vehicles/rimac-nevera.json';
import phantomData from '../data/vehicles/rolls-royce-phantom-viii.json';

describe('Parametric Vehicle Simulation & Telemetry Engine', () => {
  it('should calculate top speed and launch parameters according to vehicle specs', () => {
    // 1. Porsche 911 GT3 RS
    const porscheT1 = computeTelemetryAtT('standing_start', 1.0, benchmarkPorsche);
    assert.strictEqual(porscheT1.speedKMH, 296, 'Porsche 911 GT3 RS Vmax must reach 296 km/h');
    assert(porscheT1.engineRPM <= 9000, 'Porsche RPM must not exceed 9000 redline');

    // 2. Bugatti Chiron Super Sport
    const chironT1 = computeTelemetryAtT('standing_start', 1.0, chironData);
    assert.strictEqual(chironT1.speedKMH, 440, 'Bugatti Chiron Super Sport Vmax must reach 440 km/h');
    const chironBoost = computeTelemetryAtT('standing_start', 0.35, chironData);
    assert(chironBoost.boostBar > 2.0, 'Bugatti Quad-Turbo boost under acceleration must exceed 2.0 bar');
    assert(chironT1.powerOutputPS! > 1000, 'Bugatti power output must exceed 1000 PS');

    // 3. Rimac Nevera
    const neveraT1 = computeTelemetryAtT('standing_start', 1.0, neveraData);
    assert.strictEqual(neveraT1.speedKMH, 412, 'Rimac Nevera Vmax must reach 412 km/h');
    assert.strictEqual(neveraT1.activeGear, 1, 'Rimac Nevera single-speed EV must remain in gear 1');
    assert(neveraT1.powerOutputKW! > 800, 'Rimac Nevera power output must reflect multi-motor electric drive');
    assert(neveraT1.motorTorqueNM !== undefined, 'Rimac Nevera must provide 4-wheel torque vectoring telemetry');

    // 4. Rolls-Royce Phantom VIII
    const phantomT1 = computeTelemetryAtT('standing_start', 1.0, phantomData);
    assert.strictEqual(phantomT1.speedKMH, 250, 'Rolls-Royce Phantom Vmax must be 250 km/h');
    assert(phantomT1.powerReservePct !== undefined, 'Rolls-Royce must compute power reserve percentage');
  });

  it('should compute appropriate braking deceleration and pitch angles for luxury vs track cars', () => {
    const porscheBraking = computeTelemetryAtT('braking_100_0', 0.5, benchmarkPorsche);
    const phantomBraking = computeTelemetryAtT('braking_100_0', 0.5, phantomData);

    assert(porscheBraking.accelG < -1.2, 'Track GT car must achieve severe carbon-ceramic deceleration');
    assert(phantomBraking.accelG >= -1.2, 'Luxury sedan deceleration should be tuned for passenger composure');
    assert(porscheBraking.activeAeroWingDeg > 20, 'Track GT with active wing must deploy airbrake');
  });

  it('should correctly update simulationStore activeVehicleData and recompute telemetry', () => {
    const store = useSimulationStore.getState();

    // Set Chiron
    store.setActiveVehicleData(chironData);
    assert.strictEqual(useSimulationStore.getState().activeVehicleData.id, 'bugatti-chiron-super-sport');

    // Scrub to end of run
    store.setTimelineT(1.0);
    const tel = useSimulationStore.getState().telemetry;
    assert.strictEqual(tel.speedKMH, 440, 'Telemetry must match Chiron top speed');

    // Switch to Nevera
    store.setActiveVehicleData(neveraData);
    assert.strictEqual(useSimulationStore.getState().telemetry.speedKMH, 412, 'Telemetry must update to Nevera');
  });
});
