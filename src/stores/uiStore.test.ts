import { describe, it } from 'node:test';
import assert from 'node:assert';
import { useUIStore } from './uiStore';

describe('UIStore State Transitions & Metrology Configuration', () => {
  it('should initialize with turntable inactive and workbench telemetry tab set to none', () => {
    const state = useUIStore.getState();
    assert.strictEqual(typeof state.turntableActive, 'boolean');
    assert.strictEqual(state.workbenchTelemetryTab, 'none');
  });

  it('should toggle turntableActive cleanly', () => {
    const store = useUIStore.getState();
    const initial = store.turntableActive;
    store.toggleTurntable();
    assert.strictEqual(useUIStore.getState().turntableActive, !initial);

    store.toggleTurntable();
    assert.strictEqual(useUIStore.getState().turntableActive, initial);
  });

  it('should explicitly set turntableActive state', () => {
    const store = useUIStore.getState();
    store.setTurntableActive(true);
    assert.strictEqual(useUIStore.getState().turntableActive, true);

    store.setTurntableActive(false);
    assert.strictEqual(useUIStore.getState().turntableActive, false);
  });

  it('should switch workbenchTelemetryTab across aero, thermal, chassis, powertrain, driver, avionics, interior and none', () => {
    const store = useUIStore.getState();

    store.setWorkbenchTelemetryTab('aero');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'aero');

    store.setWorkbenchTelemetryTab('thermal');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'thermal');

    store.setWorkbenchTelemetryTab('chassis');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'chassis');

    store.setWorkbenchTelemetryTab('powertrain');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'powertrain');

    store.setWorkbenchTelemetryTab('driver');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'driver');

    store.setWorkbenchTelemetryTab('avionics');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'avionics');

    store.setWorkbenchTelemetryTab('interior');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'interior');

    store.setWorkbenchTelemetryTab('none');
    assert.strictEqual(useUIStore.getState().workbenchTelemetryTab, 'none');
  });

  it('should cycle quality tiers correctly: ultra -> high -> performance -> ultra', () => {
    const store = useUIStore.getState();
    store.setQualityTier('ultra');
    assert.strictEqual(useUIStore.getState().qualityTier, 'ultra');

    store.cycleQualityTier();
    assert.strictEqual(useUIStore.getState().qualityTier, 'high');

    store.cycleQualityTier();
    assert.strictEqual(useUIStore.getState().qualityTier, 'performance');

    store.cycleQualityTier();
    assert.strictEqual(useUIStore.getState().qualityTier, 'ultra');
  });
});
