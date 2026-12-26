import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getPartFunction, GEOMETRY_FUNCTIONS } from '../vehicles/fleet/partFunctions';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { buildFleetModel } from '../vehicles/fleet/fleetModel';
import p911Anatomy from '../vehicles/porsche-911-gt3-rs-992/anatomy.json';
import { flattenAnatomyTree } from '../types/anatomy';

describe('Part Functions Metrology (§4.4): every part kind gets a specific, plain-language engineering function', () => {
  it('should return null for unknown part kinds rather than generic filler', () => {
    const res = getPartFunction('unknown-custom-bracket-99');
    assert.strictEqual(res, null, 'Unknown part must return null, no filler');
  });

  it('for every record part linked to fleet geometry across all 60 cars, function and "Drawn from" come from that geometry kind', () => {
    let linkedCount = 0;
    const mismatches: string[] = [];

    for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
      const model = buildFleetModel(record as never);
      for (const p of model.parts) {
        if (p.recordId && p.geomKind) {
          linkedCount++;
          const res = getPartFunction(p.recordId, p.name, p.geomKind);
          const expected = GEOMETRY_FUNCTIONS[p.geomKind];
          if (!res) {
            mismatches.push(`${slug}: ${p.recordId} (${p.name}) returned null for kind ${p.geomKind}`);
          } else if (res.functionText !== expected.functionText) {
            mismatches.push(`${slug}: ${p.recordId} functionText mismatch: expected "${expected.functionText}" got "${res.functionText}"`);
          } else if (JSON.stringify(res.sizedBy ?? null) !== JSON.stringify(expected.sizedBy ?? null)) {
            mismatches.push(`${slug}: ${p.recordId} sizedBy mismatch: expected ${JSON.stringify(expected.sizedBy)} got ${JSON.stringify(res.sizedBy)}`);
          }
        }
      }
    }

    assert(linkedCount > 300, `Expected >300 linked parts across fleet, got ${linkedCount}`);
    assert.strictEqual(
      mismatches.length,
      0,
      `Mismatches between linked geometry kind and returned function/sizing (${mismatches.length}):\n${mismatches.slice(0, 10).join('\n')}`
    );
  });

  it('should provide specific plain-language function for every part in the 911 anatomy', () => {
    const porscheParts = flattenAnatomyTree(p911Anatomy as never).filter((n) => n.kind === 'part');
    const missing: string[] = [];

    for (const p of porscheParts) {
      const res = getPartFunction(p.id, p.name);
      if (!res || !res.functionText || res.functionText.includes('Mechanical or electrical component')) {
        missing.push(`${p.id} (${p.name})`);
      }
    }

    assert.strictEqual(
      missing.length,
      0,
      `Missing or generic function for 911 parts (${missing.length}):\n${missing.join('\n')}`
    );
  });

  it('should provide specific plain-language function for every part across all 60 cars in the fleet', () => {
    const missingMap = new Map<string, string[]>();

    for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
      const model = buildFleetModel(record as never);
      const parts = flattenAnatomyTree(model.anatomy).filter((n) => n.kind === 'part');

      for (const p of parts) {
        const res = getPartFunction(p.id, p.name);
        if (!res || !res.functionText || res.functionText.includes('Mechanical or electrical component')) {
          const key = `${p.id} (${p.name})`;
          if (!missingMap.has(key)) missingMap.set(key, []);
          missingMap.get(key)!.push(slug);
        }
      }
    }

    const missingList = Array.from(missingMap.entries()).map(([k, cars]) => `${k} in ${cars.length} cars`);

    assert.strictEqual(
      missingList.length,
      0,
      `Missing or generic function for fleet parts (${missingList.length}):\n${missingList.slice(0, 50).join('\n')}`
    );
  });
});
