import test from 'node:test';
import assert from 'node:assert/strict';
import { getEncyclopediaEntry } from '../data/componentEncyclopedia';
import { useVehicleStore } from '../stores/vehicleStore';

test('componentEncyclopedia returns dual Beginner and Engineering explanations for core parts', () => {
  const cases = [
    ['Turbocharger 1', '20'],
    ['Piston, cylinder 1', '20'],
    ['Crankshaft', '20'],
    ['Battery pack tray', '25'],
    ['Dual-clutch gearbox (7-speed) casing', '30'],
    ['Lower wishbone (front left)', '40'],
    ['Brake disc (front left)', '50'],
    ['Rear wing', '65'],
  ] as const;

  for (const [name, sys] of cases) {
    const entry = getEncyclopediaEntry(name, sys);
    assert.ok(entry, `Missing encyclopedia entry for "${name}"`);
    assert.ok(entry!.beginner.length > 30, `Beginner explanation too short for "${name}"`);
    assert.ok(entry!.engineering.length > 50, `Engineering explanation too short for "${name}"`);
    assert.notEqual(entry!.beginner, entry!.engineering, `Modes must differ for "${name}"`);
    assert.ok(entry!.related.length >= 1, `Expected related components for "${name}"`);
  }
});

test('vehicleStore hide/show part visibility lifecycle', () => {
  const s = useVehicleStore.getState();
  s.showAllHiddenParts();
  s.selectPart('20-10-C-crankcase');
  s.isolatePart('20-10-C-crankcase');

  s.toggleHidePart('20-10-C-crankcase');
  assert.deepEqual(useVehicleStore.getState().hiddenPartIds, ['20-10-C-crankcase']);
  assert.equal(useVehicleStore.getState().selectedPartId, null);
  assert.equal(useVehicleStore.getState().isolatedPartId, null);

  // Toggling again restores the part
  s.toggleHidePart('20-10-C-crankcase');
  assert.deepEqual(useVehicleStore.getState().hiddenPartIds, []);

  // showAllHiddenParts clears multiple hidden entries
  s.toggleHidePart('15-40-L-door-left');
  s.toggleHidePart('15-40-R-door-right');
  assert.equal(useVehicleStore.getState().hiddenPartIds.length, 2);
  s.showAllHiddenParts();
  assert.deepEqual(useVehicleStore.getState().hiddenPartIds, []);
});
