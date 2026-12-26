import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { buildFleetModel } from '../vehicles/fleet/fleetModel';

type RecordPart = { id?: string; name?: string };

/** Share of a car's record parts that are only listed, not drawn. G2 target: at most 10 %. */
function listedOnlyShare(record: unknown): { share: number; names: string[] } {
  const parts = ((record as { partsTree?: RecordPart[] }).partsTree ?? []).filter((p) => typeof p.id === 'string');
  const m = buildFleetModel(record as never);
  const drawn = new Set(m.parts.map((p) => p.recordId).filter(Boolean));
  const listed = parts.filter((p) => !drawn.has(p.id));
  return { share: parts.length ? listed.length / parts.length : 0, names: listed.map((p) => String(p.name)) };
}

describe('Fleet dissection coverage (G2)', () => {
  it('main engine, chassis and cockpit entries are drawn, never only listed', () => {
    const bad: string[] = [];
    for (const [slug, r] of Object.entries(VEHICLE_REGISTRY)) {
      if (slug === 'porsche-911-gt3-rs-992') continue;
      for (const n of listedOnlyShare(r).names) {
        if (/crankshaft|piston|connecting rod|cylinder head|monocoque|\btub\b|steering wheel|instrument|\becu\b|transaxle|gearbox|transmission/i.test(n)) bad.push(`${slug}: ${n}`);
      }
    }
    assert.deepStrictEqual(bad, []);
  });

  it('no car leaves more than 10 % of its record parts undrawn', () => {
    const bad: string[] = [];
    for (const [slug, r] of Object.entries(VEHICLE_REGISTRY)) {
      if (slug === 'porsche-911-gt3-rs-992') continue; // dedicated module, covered by its own anatomy
      const { share, names } = listedOnlyShare(r);
      if (share > 0.1) bad.push(`${slug} ${(share * 100).toFixed(0)} %: ${names.join(' | ')}`);
    }
    assert.deepStrictEqual(bad, []);
  });
});
