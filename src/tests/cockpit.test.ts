import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { createBodySurface } from '../vehicles/fleet/bodySurface';
import { buildCockpit } from '../vehicles/cockpit/buildCockpit';
import { CABIN_911 } from '../vehicles/cockpit/cabin911';
import { cockpitStyle, DRESSED_CABINS } from '../vehicles/cockpit/cockpitStyle';
import { buildDrivingConfig } from '../driving/vehicleConfig';
import { getDepthNote } from '../data/encyclopediaDepth';
import { getEncyclopediaEntry } from '../data/componentEncyclopedia';
import { computeTelemetryAtT } from '../simulation/simulationTelemetry';
import outlines from '../data/sideOutlines.json';

const DIR = path.join(process.cwd(), 'src/data/vehicles');
const slugs = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const DEDICATED = 'porsche-911-gt3-rs-992';
const partsOf = (slug: string) => (slug === DEDICATED ? CABIN_911 : getFleetModel(JSON.parse(fs.readFileSync(path.join(DIR, `${slug}.json`), 'utf8'))).parts);

describe('cabins', () => {
  it('every car has its own cabin style and a side outline', () => {
    for (const slug of slugs) {
      assert.ok(DRESSED_CABINS.includes(slug), `${slug} has no cabin style`);
      assert.ok((outlines as Record<string, { body: unknown[] }>)[slug]?.body.length, `${slug} has no side outline`);
    }
  });

  it('every cabin builds with sound geometry, a wheel and dials in front of the driver', () => {
    for (const slug of slugs) {
      const made = buildCockpit(partsOf(slug), cockpitStyle(slug), { together: true });
      assert.ok(made.wheel && made.panels.length, slug);
      for (const p of [...made.pieces, ...made.wheel.pieces]) {
        const at = p.geometry.getAttribute('position') as THREE.BufferAttribute;
        assert.ok(at.count > 0 && Array.from(at.array).every(Number.isFinite), `${slug}: ${p.finish} has broken points`);
        p.geometry.dispose();
      }
      assert.ok(Math.abs(made.panels[0].at[0] - made.wheel.at[0]) < 0.01, `${slug}: dials are not behind the wheel`);
      assert.ok(made.panels[0].at[2] < made.wheel.at[2], `${slug}: dials are in front of the wheel`);
    }
  });

  it('seats stay under the roof', () => {
    for (const slug of slugs.filter((s) => s !== DEDICATED)) {
      const parts = partsOf(slug);
      const body = parts.find((p) => p.shape.kind === 'body');
      if (body?.shape.kind !== 'body') continue;
      const skin = createBodySurface(body.shape.stations);
      for (const p of parts) {
        if (p.shape.kind !== 'seat') continue;
        const room = skin.at(p.pos[2] + 0.38).top - (p.pos[1] + p.shape.back * 0.95 + 0.16);
        assert.ok(room > -0.02, `${slug}: ${p.name} is ${(-room * 1000).toFixed(0)} mm through the roof`);
      }
    }
  });
});

describe('side drawings', () => {
  it('each outline runs the whole length and height of its car', () => {
    for (const slug of slugs) {
      const d = JSON.parse(fs.readFileSync(path.join(DIR, `${slug}.json`), 'utf8')).dimensions;
      const pts = (outlines as unknown as Record<string, { body: [number, number][][] }>)[slug].body;
      const area = pts.reduce((sum, l) => sum + l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + (x * v - u * y) / 2; }, 0), 0);
      const xs = pts.flat().map((p) => p[0]);
      const ys = pts.flat().map((p) => p[1]);
      const [long, high] = [d.lengthMM.value / 10, d.heightMM.value / 10];
      assert.ok(Math.max(...xs) - Math.min(...xs) > long * 0.94, `${slug}: length`);
      assert.ok(Math.max(...ys) > high * 0.9, `${slug}: height`);
      assert.ok(area / (long * high) > 0.5, `${slug}: only ${(area / (long * high)).toFixed(2)} of its box is filled`);
    }
  });
});

describe('what the record says shows in the car', () => {
  const record = (slug: string) => JSON.parse(fs.readFileSync(path.join(DIR, `${slug}.json`), 'utf8'));

  it('an engine never passes its redline in any run, hybrids included', () => {
    for (const slug of slugs) {
      const v = record(slug);
      const redline = v.engine?.redlineRPM?.value;
      if (!redline) continue;
      for (const run of ['standing_start', 'braking_100_0', 'circuit_lap'] as const) for (let t = 0; t <= 1; t += 0.02) assert.ok(computeTelemetryAtT(run, t, v).engineRPM <= redline + 1, `${slug} at ${t}`);
    }
  });

  it('a manual car has a clutch pedal and no gear paddles', () => {
    const count = (manual: boolean) => buildCockpit(partsOf('mclaren-f1'), cockpitStyle('mclaren-f1'), { manual }).pieces.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0);
    assert.notEqual(count(true), count(false));
    assert.equal(buildDrivingConfig(record('mclaren-f1')).manual, true);
    assert.equal(buildDrivingConfig(record('ferrari-laferrari')).manual, false);
  });

  it('cabin parts are not described as suspension or bodywork', () => {
    for (const slug of slugs.filter((s) => s !== DEDICATED)) for (const p of partsOf(slug)) {
      if (p.system !== '80' && p.system !== '45') continue;
      const text = `${getDepthNote(p.name, p.system)?.typicalConstruction} ${getEncyclopediaEntry(p.name, p.system)?.beginner}`;
      assert.ok(!/wishbone|outer skin|undefined/.test(text), `${slug}: ${p.name}`);
    }
  });
});
