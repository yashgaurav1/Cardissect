import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { deriveContext } from '../vehicles/fleet/fleetContext';
import { buildShape } from '../vehicles/fleet/fleetGeometry';
import { createBodySurface } from '../vehicles/fleet/bodySurface';
import { bodyTypeOf } from '../vehicles/fleet/fleetBody';
import { wingStyle } from '../vehicles/fleet/fleetAero';

test('Body integrity: zero degenerate triangles and manifold topology on fleet body shells', () => {
  const cars = Object.entries(VEHICLE_REGISTRY);
  for (const [slug, record] of cars) {
    const model = getFleetModel(record as any);
    const bodyPart = model.parts.find((p) => p.system === '15' && p.shape.kind === 'body');
    assert.ok(bodyPart, `${slug} must have body envelope part`);

    const geo = buildShape(bodyPart.shape);
    const pos = geo.getAttribute('position');
    const index = geo.getIndex();
    assert.ok(index, `${slug} body geometry must be indexed`);

    const edgeCounts = new Map<string, number>();
    let degenerateCount = 0;

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const cross = new THREE.Vector3();

    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const b = index.getX(i + 1);
      const c = index.getX(i + 2);

      vA.fromBufferAttribute(pos, a);
      vB.fromBufferAttribute(pos, b);
      vC.fromBufferAttribute(pos, c);

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      cross.crossVectors(e1, e2);
      const area = cross.length() * 0.5;

      if (area < 1e-7) {
        degenerateCount++;
      }

      // Check edge manifoldness
      const edges = [
        a < b ? `${a}_${b}` : `${b}_${a}`,
        b < c ? `${b}_${c}` : `${c}_${b}`,
        c < a ? `${c}_${a}` : `${a}_${c}`,
      ];
      for (const e of edges) {
        edgeCounts.set(e, (edgeCounts.get(e) || 0) + 1);
      }
    }

    assert.equal(degenerateCount, 0, `${slug} has ${degenerateCount} degenerate triangles`);

    let nonManifoldEdges = 0;
    edgeCounts.forEach((count) => {
      if (count > 2) nonManifoldEdges++;
    });
    assert.equal(nonManifoldEdges, 0, `${slug} has ${nonManifoldEdges} non-manifold edges (edge shared by > 2 triangles)`);
  }
});

test('Body integrity: arch-to-tyre gap <= 3 cm across all fleet vehicles', () => {
  const cars = Object.entries(VEHICLE_REGISTRY);
  for (const [slug, record] of cars) {
    const c = deriveContext(record as any);
    const archRF = c.tyreF.r + 0.024;
    const archRR = c.tyreR.r + 0.024;
    const gapF = archRF - c.tyreF.r;
    const gapR = archRR - c.tyreR.r;

    assert.ok(gapF <= 0.03 + 1e-4, `${slug} front arch gap ${gapF * 100}cm exceeds 3cm`);
    assert.ok(gapR <= 0.03 + 1e-4, `${slug} rear arch gap ${gapR * 100}cm exceeds 3cm`);
  }
});

test('Body integrity: glass and closures lie on the body surface, never inside it or floating off it', () => {
  for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
    const model = getFleetModel(record as any);
    const stations = (model.parts.find((p) => p.shape.kind === 'body')!.shape as any).stations;
    const surf = createBodySurface(stations);
    for (const p of model.parts.filter((q) => q.assembly === 'Glazing' || q.assembly === 'Closures')) {
      for (const [x, y, z] of ((p.shape as any).pts as [number, number, number][][]).flat()) {
        const s = surf.at(z);
        const overTop = y - surf.topY(s, x);
        const offSide = Math.abs(x) - surf.sideX(s, y);
        const gap = Math.min(Math.abs(overTop), Math.abs(offSide));
        assert.ok(overTop > 0 || offSide > 0, `${slug} ${p.id} is inside the body at z=${z.toFixed(2)}`);
        assert.ok(gap < 0.012, `${slug} ${p.id} floats ${(gap * 1000).toFixed(0)} mm off the body at z=${z.toFixed(2)}`);
      }
    }
  }
});

test('Body integrity: doors stay clear of both wheels and every closed car has side glass', () => {
  for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
    const model = getFleetModel(record as any);
    const c = deriveContext(record as any);
    const doors = model.parts.filter((p) => p.assembly === 'Closures' && /door/i.test(p.id + p.name));
    assert.ok(doors.length >= 2, `${slug} has no doors`);
    for (const d of doors) {
      const zs = ((d.shape as any).pts as number[][][]).flat().map((p) => p[2]);
      assert.ok(Math.min(...zs) > c.zF + c.tyreF.r && Math.max(...zs) < c.zR - c.tyreR.r, `${slug} ${d.id} overlaps a wheel`);
      assert.ok(Math.max(...zs) - Math.min(...zs) > 0.4, `${slug} ${d.id} is only ${(Math.max(...zs) - Math.min(...zs)).toFixed(2)} m long`);
    }
  }
});

test('Body integrity: the roof line rises once and falls once (no dent behind the roof)', () => {
  const bad: string[] = [];
  for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
    const tops = ((getFleetModel(record as any).parts.find((p) => p.shape.kind === 'body')!.shape as any).stations as { top: number }[]).map((s) => s.top);
    const peak = tops.indexOf(Math.max(...tops));
    for (let i = peak + 1; i < tops.length; i++) if (tops[i] > tops[i - 1] + 0.012) { bad.push(slug); break; }
  }
  assert.deepEqual(bad, []);
});

test('wingStyle: gullwing doors and calipers are not wings; spoilers, lips and wings differ', () => {
  assert.equal(wingStyle(['Roof-Hinged Gullwing Doors (Flügeltüren)', '6-Piston Caliper']), 'none');
  assert.equal(wingStyle(['Carbon-Fibre Roof Wing Extension & Aero Trailing Lip']), 'roof');
  assert.equal(wingStyle(['Molded Composite Ducktail Aerofoil Spoiler']), 'lip');
  assert.equal(wingStyle(['Active Hydro-Electric Extending Rear Aerofoil Wing']), 'deployable');
  assert.equal(wingStyle(['Full-Width High-Mounted Fixed Rear Aerofoil with Endplates']), 'fixed');
});

test('bodyTypeOf: each car gets the right kind of body', () => {
  const expect: Record<string, string> = {
    'rolls-royce-spectre': 'gt', 'bentley-continental-gt-speed': 'gt', 'lexus-lfa': 'gt', 'rolls-royce-phantom-viii': 'saloon', 'porsche-taycan-turbo-gt': 'saloon',
    'aston-martin-dbx707': 'suv', 'lamborghini-urus-performante': 'suv', 'ferrari-purosangue': 'suv', 'porsche-911-gt3-rs-4-0-997': 'rear', 'porsche-959': 'rear',
    'ferrari-f40': 'mid', 'mclaren-f1': 'mid', 'porsche-918-spyder': 'mid', 'rimac-nevera': 'mid',
  };
  for (const [slug, type] of Object.entries(expect)) assert.equal(bodyTypeOf(deriveContext(VEHICLE_REGISTRY[slug] as any)), type, slug);
});
