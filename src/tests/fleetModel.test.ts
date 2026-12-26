import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { buildFleetModel } from '../vehicles/fleet/fleetModel';
import { flattenAnatomyTree } from '../types/anatomy';

describe('Fleet dissection: every car builds a valid illustrative layout from its record', () => {
  for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
    it(`${slug}: unique ids, finite numbers, core systems present`, () => {
      const m = buildFleetModel(record as never);
      const ids = m.parts.map((p) => p.id);
      assert.strictEqual(new Set(ids).size, ids.length, `duplicate part ids in ${slug}`);
      for (const p of m.parts) {
        for (const v of [...p.pos, ...p.sys, ...p.part]) assert.ok(Number.isFinite(v), `${p.id} has a non-finite position or offset`);
        assert.match(p.id, /^\d{2}-/, `${p.id} lacks a two-digit system code`);
      }
      const systems = new Set(m.parts.map((p) => p.system));
      for (const code of ['10', '15', '40', '50', '55', '75', '80']) assert.ok(systems.has(code), `${slug} is missing system ${code}`);
      const electric = !record.engine && !!record.electricDrive;
      assert.ok(systems.has(electric ? '25' : '20'), `${slug} has no ${electric ? 'electric drive' : 'engine'}`);
      assert.ok(m.parts.length >= 80, `${slug} has only ${m.parts.length} parts`);

      // Anatomy covers every drawn part, and every record part appears in the tree.
      const nodes = flattenAnatomyTree(m.anatomy);
      const nodeIds = new Set(nodes.map((n) => n.id));
      for (const id of ids) assert.ok(nodeIds.has(id), `${id} missing from anatomy`);
      for (const rp of record.partsTree ?? []) assert.ok(nodeIds.has(rp.id), `record part ${rp.id} missing from anatomy`);
    });
  }
});
