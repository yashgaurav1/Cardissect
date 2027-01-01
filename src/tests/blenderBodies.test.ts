import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { BLENDER_BODY_SLUGS, blenderBodyOf, isBodywork } from '../vehicles/fleet/blenderBodies';
import { buildFleetModel } from '../vehicles/fleet/fleetModel';

const ROOT = path.resolve(__dirname, '../../public/models');
type Gltf = { nodes: { name?: string; children?: number[]; mesh?: number }[]; scenes: { nodes: number[] }[]; accessors: { min?: number[]; max?: number[] }[]; materials: { name: string }[] };

/** The JSON part of a .glb, which names the nodes without needing the mesh decoder. */
function header(file: string): Gltf {
  const raw = fs.readFileSync(file);
  return JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString('utf8'));
}
const roots = (g: Gltf) => g.scenes[0].nodes.map((n) => g.nodes[n].name!).sort();

describe('Blender bodies: every car but the 911 has its own, and it matches the app', () => {
  it('covers the whole fleet', () => {
    const fleet = Object.keys(VEHICLE_REGISTRY).filter((s) => s !== 'porsche-911-gt3-rs-992').sort();
    assert.deepStrictEqual([...BLENDER_BODY_SLUGS].sort(), fleet);
  });

  for (const slug of BLENDER_BODY_SLUGS) {
    it(`${slug}: the file holds exactly the body parts the app lists`, () => {
      const full = path.join(ROOT, slug, 'body.glb');
      const light = path.join(ROOT, slug, 'body.low.glb');
      const drawn = buildFleetModel(VEHICLE_REGISTRY[slug] as never).parts.filter(isBodywork).map((p) => p.genericId!).sort();
      const names = roots(header(full));
      assert.deepStrictEqual(names, drawn);
      assert.deepStrictEqual(roots(header(light)), names, 'the light copy has other parts');
      assert.ok(blenderBodyOf(slug)!.version, 'no version to fetch it by');

      const used = new Set(header(full).materials.map((m) => m.name));
      for (const look of ['BodyPaint', 'BodyGlass', 'BodyBulkhead']) assert.ok(used.has(look), `no ${look}`);
      assert.ok(fs.statSync(full).size < 1_100_000, 'body.glb is over 1.1 MB');
      assert.ok(fs.statSync(light).size < 560_000, 'body.low.glb is over 560 kB');
    });
  }
});
