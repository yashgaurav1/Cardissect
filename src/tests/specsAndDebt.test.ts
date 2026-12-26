import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getVehicleAudioConfig } from '../audio/EngineAudio';

describe('Technical debt elimination: specs, source audit statuses & audio mapping', () => {
  it('populates distinct peakPowerKW (ICE/EV) and acceleration0to200KMH cleanly across all 60 records', () => {
    const cars = Object.values(VEHICLE_REGISTRY) as any[];
    assert.strictEqual(cars.length, 60);
    let iceCount = 0;
    let evCount = 0;
    let hybridCount = 0;
    for (const c of cars) {
      if (c.engine) {
        iceCount++;
        if (c.electricDrive) hybridCount++;
        assert.strictEqual(typeof c.engine.peakPowerKW?.value, 'number', `${c.id} missing peakPowerKW`);
        assert.strictEqual(c.engine.peakPowerKW.unit, 'kW');
      } else {
        evCount++;
        assert.ok(c.electricDrive, `${c.id} must have electricDrive when engine is null`);
        assert.strictEqual(typeof c.electricDrive.combinedOutputPowerKW?.value, 'number', `${c.id} missing EV kW`);
      }
      assert.strictEqual(typeof c.performance?.acceleration0to200KMH?.value, 'number', `${c.id} missing 0-200 km/h`);
    }
    assert.strictEqual(iceCount, 57);
    assert.strictEqual(evCount, 3);
    assert.strictEqual(hybridCount, 15);
  });

  it('classifies all 262 remaining dead refs (13 unique URLs) with honest auditStatus values', () => {
    const cars = Object.values(VEHICLE_REGISTRY) as any[];
    const counts = { temporarily_unavailable: 0, retired_unresolved: 0 };
    const urls = new Set<string>();
    const walk = (obj: any) => {
      if (Array.isArray(obj)) return obj.forEach(walk);
      if (obj && typeof obj === 'object') {
        if (obj.sourceStatus === 'dead') {
          urls.add(String(obj.source));
          assert.ok(
            obj.auditStatus === 'temporarily_unavailable' || obj.auditStatus === 'retired_unresolved',
            `Unexpected auditStatus ${obj.auditStatus} on ${obj.source}`
          );
          counts[obj.auditStatus as keyof typeof counts]++;
        }
        Object.values(obj).forEach(walk);
      }
    };
    cars.forEach(walk);
    assert.strictEqual(urls.size, 13);
    assert.strictEqual(counts.temporarily_unavailable, 98);
    assert.strictEqual(counts.retired_unresolved, 164);
    assert.strictEqual(counts.temporarily_unavailable + counts.retired_unresolved, 262);
  });

  it('keeps live Chiron Super Sport fields free of stale Wayback notes', () => {
    const chiron = (VEHICLE_REGISTRY as any)['bugatti-chiron-super-sport'];
    const walk = (obj: any) => {
      if (Array.isArray(obj)) return obj.forEach(walk);
      if (obj && typeof obj === 'object') {
        if ((obj.sourceStatus === 'live' || obj.sourceStatus === 'reachable') && typeof obj.notes === 'string') {
          assert.ok(!obj.notes.includes('Wayback Machine'), `Stale Wayback note found: ${obj.notes}`);
        }
        Object.values(obj).forEach(walk);
      }
    };
    walk(chiron);
  });

  it('maps audio configurations strictly per vehicle architecture (EV isolated from ICE)', () => {
    const nevera = getVehicleAudioConfig('rimac-nevera', (VEHICLE_REGISTRY as any)['rimac-nevera']);
    assert.strictEqual(nevera.isElectric, true);
    assert.strictEqual(nevera.architecture, 'Electric');

    const gt3 = getVehicleAudioConfig('porsche-911-gt3-rs-992', (VEHICLE_REGISTRY as any)['porsche-911-gt3-rs-992']);
    assert.strictEqual(gt3.isElectric, false);
    assert.strictEqual(gt3.cylinders, 6);
    assert.strictEqual(gt3.turboCount, 0);

    const sto = getVehicleAudioConfig('lamborghini-huracan-sto', (VEHICLE_REGISTRY as any)['lamborghini-huracan-sto']);
    assert.strictEqual(sto.cylinders, 10);
    assert.strictEqual(sto.turboCount, 0);

    const chiron = getVehicleAudioConfig('bugatti-chiron-super-sport', (VEHICLE_REGISTRY as any)['bugatti-chiron-super-sport']);
    assert.strictEqual(chiron.cylinders, 16);
    assert.strictEqual(chiron.turboCount, 4);

    const vanquish = getVehicleAudioConfig('aston-martin-vanquish-2025', (VEHICLE_REGISTRY as any)['aston-martin-vanquish-2025']);
    assert.strictEqual(vanquish.cylinders, 12);
    assert.strictEqual(vanquish.turboCount, 2);
  });
});
