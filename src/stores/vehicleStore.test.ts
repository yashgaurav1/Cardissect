import test from 'node:test';
import assert from 'node:assert';
import { useVehicleStore } from './vehicleStore';
import { detectDoorKinematicType } from '../utils/doorKinematics';

test('vehicleStore - default section plane state', () => {
  const state = useVehicleStore.getState();
  assert.strictEqual(state.sectionPlanes.enabled, false);
  assert.strictEqual(state.sectionPlanes.axis, 'y');
  assert.strictEqual(state.sectionPlanes.offset, 0);
  assert.strictEqual(state.sectionPlanes.inverted, false);
  assert.strictEqual(state.sectionPlanes.showPlaneMesh, true);
  assert.strictEqual(state.sectionPlanes.autoScan, false);
  assert.strictEqual(state.sectionPlanes.scanSpeed, 1.0);
});

test('vehicleStore - enable and configure CAD section slicing planes', () => {
  const store = useVehicleStore.getState();

  // Enable Sagittal X-axis cut
  store.setSectionPlanes({ enabled: true, axis: 'x', offset: -0.35 });
  let current = useVehicleStore.getState().sectionPlanes;
  assert.strictEqual(current.enabled, true);
  assert.strictEqual(current.axis, 'x');
  assert.strictEqual(current.offset, -0.35);

  // Invert cut normal
  store.setSectionPlanes({ inverted: true });
  current = useVehicleStore.getState().sectionPlanes;
  assert.strictEqual(current.inverted, true);

  // Switch to Transverse Z-axis station cut
  store.setSectionPlanes({ axis: 'z', offset: 0.75, inverted: false, stationPreset: 'engine' });
  current = useVehicleStore.getState().sectionPlanes;
  assert.strictEqual(current.axis, 'z');
  assert.strictEqual(current.offset, 0.75);
  assert.strictEqual(current.inverted, false);
  assert.strictEqual(current.stationPreset, 'engine');

  // Activate Auto-Scan sweep
  store.setSectionPlanes({ autoScan: true, scanSpeed: 2.0 });
  current = useVehicleStore.getState().sectionPlanes;
  assert.strictEqual(current.autoScan, true);
  assert.strictEqual(current.scanSpeed, 2.0);

  // Toggle 3D visualizer guide mesh
  store.setSectionPlanes({ showPlaneMesh: false });
  current = useVehicleStore.getState().sectionPlanes;
  assert.strictEqual(current.showPlaneMesh, false);

  // Disable section planes
  store.setSectionPlanes({ enabled: false, showPlaneMesh: true, autoScan: false });
  current = useVehicleStore.getState().sectionPlanes;
  assert.strictEqual(current.enabled, false);
});

test('vehicleStore - explode amount and ghost opacity bounds', () => {
  const store = useVehicleStore.getState();

  store.setExplodeAmount(1.5);
  assert.strictEqual(useVehicleStore.getState().explodeAmount, 1.0);

  store.setExplodeAmount(-0.3);
  assert.strictEqual(useVehicleStore.getState().explodeAmount, 0.0);

  store.setGhostOpacity(0.4);
  assert.strictEqual(useVehicleStore.getState().ghostOpacity, 0.4);
});

test('vehicleStore - ADS-2026 system filters', () => {
  const store = useVehicleStore.getState();
  store.clearSystemFilters();
  assert.deepStrictEqual(useVehicleStore.getState().activeSystemFilters, []);

  store.toggleSystemFilter('10');
  assert.deepStrictEqual(useVehicleStore.getState().activeSystemFilters, ['10']);

  store.toggleSystemFilter('20');
  assert.deepStrictEqual(useVehicleStore.getState().activeSystemFilters, ['10', '20']);

  store.toggleSystemFilter('10');
  assert.deepStrictEqual(useVehicleStore.getState().activeSystemFilters, ['20']);

  store.clearSystemFilters();
  assert.deepStrictEqual(useVehicleStore.getState().activeSystemFilters, []);
});

test('vehicleStore - component isolation and focus transitions', () => {
  const store = useVehicleStore.getState();

  // Initially no part isolated
  store.isolatePart(null);
  assert.strictEqual(useVehicleStore.getState().isolatedPartId, null);

  // Isolate engine assembly
  store.isolatePart('engine-assembly');
  assert.strictEqual(useVehicleStore.getState().isolatedPartId, 'engine-assembly');
  assert.strictEqual(useVehicleStore.getState().selectedPartId, 'engine-assembly');

  // Switch isolation to carbon ceramic brakes
  store.isolatePart('brakes-front');
  assert.strictEqual(useVehicleStore.getState().isolatedPartId, 'brakes-front');
  assert.strictEqual(useVehicleStore.getState().selectedPartId, 'brakes-front');

  // Clear isolation
  store.isolatePart(null);
  assert.strictEqual(useVehicleStore.getState().isolatedPartId, null);
});

test('vehicleStore - kinematic closures and aero controls', () => {
  const store = useVehicleStore.getState();

  // Reset to neutral
  store.resetClosures();
  let state = useVehicleStore.getState().closures;
  assert.strictEqual(state.doors, 0.0);
  assert.strictEqual(state.bonnet, 0.0);
  assert.strictEqual(state.engineCover, 0.0);
  assert.strictEqual(state.steeringLock, 0.0);
  assert.strictEqual(state.activeWing, 0.35);

  // Toggle doors
  store.toggleDoors();
  assert.strictEqual(useVehicleStore.getState().closures.doors, 1.0);
  store.toggleDoors();
  assert.strictEqual(useVehicleStore.getState().closures.doors, 0.0);

  // Toggle bonnet
  store.toggleBonnet();
  assert.strictEqual(useVehicleStore.getState().closures.bonnet, 1.0);
  store.toggleBonnet();
  assert.strictEqual(useVehicleStore.getState().closures.bonnet, 0.0);

  // Toggle engine cover
  store.toggleEngineCover();
  assert.strictEqual(useVehicleStore.getState().closures.engineCover, 1.0);
  store.toggleEngineCover();
  assert.strictEqual(useVehicleStore.getState().closures.engineCover, 0.0);

  // Active wing cycling (0.35 -> 1.0 -> 0.0 -> 0.35)
  store.toggleActiveWing();
  assert.strictEqual(useVehicleStore.getState().closures.activeWing, 1.0);
  store.toggleActiveWing();
  assert.strictEqual(useVehicleStore.getState().closures.activeWing, 0.0);
  store.toggleActiveWing();
  assert.strictEqual(useVehicleStore.getState().closures.activeWing, 0.35);

  // Manual closures set
  store.setClosure('steeringLock', -24);
  assert.strictEqual(useVehicleStore.getState().closures.steeringLock, -24);

  // Hydraulic Suspension Ride Height
  store.setRideHeightMode('track');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightMode, 'track');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightOffsetMM, -10);

  store.setRideHeightMode('lift');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightMode, 'lift');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightOffsetMM, 30);

  store.setRideHeightMode('normal');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightMode, 'normal');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightOffsetMM, 0);

  store.setRideHeightOffset(-15);
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightOffsetMM, -15);
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightMode, 'track');

  store.resetClosures();
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightMode, 'normal');
  assert.strictEqual(useVehicleStore.getState().closures.rideHeightOffsetMM, 0);

  // Toggle closures HUD
  const prevHud = useVehicleStore.getState().closures.hudOpen;
  store.toggleClosuresHUD();
  assert.strictEqual(useVehicleStore.getState().closures.hudOpen, !prevHud);

  // Toggle all closures
  store.toggleAllClosures();
  state = useVehicleStore.getState().closures;
  assert.strictEqual(state.doors, 1.0);
  assert.strictEqual(state.bonnet, 1.0);
  assert.strictEqual(state.engineCover, 1.0);

  store.toggleAllClosures();
  state = useVehicleStore.getState().closures;
  assert.strictEqual(state.doors, 0.0);
  assert.strictEqual(state.bonnet, 0.0);
  assert.strictEqual(state.engineCover, 0.0);
});

test('doorKinematics - auto detection across manufacturer architectures', () => {
  assert.strictEqual(detectDoorKinematicType({ id: 'porsche-911-gt3-rs-992', make: 'Porsche' } as any), 'conventional');
  assert.strictEqual(detectDoorKinematicType({ id: 'mclaren-750s', make: 'McLaren' } as any), 'dihedral');
  assert.strictEqual(detectDoorKinematicType({ id: 'mercedes-benz-300-sl', make: 'Mercedes-Benz' } as any), 'gullwing');
  assert.strictEqual(detectDoorKinematicType({ id: 'rolls-royce-phantom-viii', make: 'Rolls-Royce' } as any), 'coach');
  assert.strictEqual(detectDoorKinematicType({ id: 'lamborghini-revuelto', make: 'Lamborghini' } as any), 'scissor');
});

test('vehicleStore - explode above zero steps L0/L1 to L2 and leaves L3 alone', () => {
  {
    useVehicleStore.setState({ dissectionLevel: 0, explodeAmount: 0 });
    useVehicleStore.getState().setExplodeAmount(0.5);
    assert.strictEqual(useVehicleStore.getState().dissectionLevel, 2);
    useVehicleStore.setState({ dissectionLevel: 3 });
    useVehicleStore.getState().setExplodeAmount(0.2);
    assert.strictEqual(useVehicleStore.getState().dissectionLevel, 3);
    useVehicleStore.setState({ dissectionLevel: 1 });
    useVehicleStore.getState().setExplodeAmount(0);
    assert.strictEqual(useVehicleStore.getState().dissectionLevel, 1);
  }
});
