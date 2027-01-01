import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  evaluateFlat6Cylinder,
  FLAT6_ROD_LEN,
  FLAT6_THROW_R,
} from '../generators/engine/flat6Kinematics';

interface AnatomyEntry {
  id: string;
  systemCode: string;
  centroid: [number, number, number];
  bbox: { min: [number, number, number]; max: [number, number, number] };
}

const INDEX_PATH = path.resolve(
  process.cwd(),
  'public/models/porsche-911-gt3-rs-992/anatomy.index.json'
);
const indexData = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8')) as Record<string, AnatomyEntry>;

const size = (e: AnatomyEntry): [number, number, number] => [
  e.bbox.max[0] - e.bbox.min[0],
  e.bbox.max[1] - e.bbox.min[1],
  e.bbox.max[2] - e.bbox.min[2],
];

describe('911 GT3 RS reference vehicle geometry regressions', () => {
  it('places left and right suspension, brake, and wheel corners symmetrically across X', () => {
    const pairs: [string, string][] = [
      ['40-10-FL-aero-double-wishbone-lower', '40-10-FR-aero-double-wishbone-lower'],
      ['40-12-FL-wishbone-upper', '40-12-FR-wishbone-upper'],
      ['40-14-FL-wheel-upright-knuckle', '40-14-FR-wheel-upright-knuckle'],
      ['40-24-RL-camber-link-upper', '40-24-RR-camber-link-upper'],
      ['40-26-RL-track-control-arm', '40-26-RR-track-control-arm'],
      ['50-10-FL-rotor-pccb', '50-10-FR-rotor-pccb'],
      ['50-20-FL-caliper-6piston-monobloc', '50-20-FR-caliper-6piston-monobloc'],
      ['50-45-FL-braided-stainless-line', '50-45-FR-braided-stainless-line'],
      ['50-45-RL-braided-stainless-line', '50-45-RR-braided-stainless-line'],
      ['55-10-FL-wheel-rim-forged', '55-10-FR-wheel-rim-forged'],
      ['55-10-RL-wheel-rim-forged', '55-10-RR-wheel-rim-forged'],
      ['55-20-FL-tyre-cup2r', '55-20-FR-tyre-cup2r'],
      ['55-30-FL-centrelock-nut-anodized', '55-30-FR-centrelock-nut-anodized'],
      ['55-35-FL-hub-drive-pins', '55-35-FR-hub-drive-pins'],
    ];
    for (const [lId, rId] of pairs) {
      const l = indexData[lId];
      const r = indexData[rId];
      assert.ok(l && r, `Missing pair ${lId} / ${rId}`);
      assert.ok(l.centroid[0] < -0.4, `${lId} must sit on left (-X), got ${l.centroid[0]}`);
      assert.ok(r.centroid[0] > 0.4, `${rId} must sit on right (+X), got ${r.centroid[0]}`);
      assert.ok(Math.abs(l.centroid[0] + r.centroid[0]) < 0.01, `${lId}/${rId} must mirror across X`);
    }
  });

  it('keeps exhaust muffler transverse, cats/GPFs horizontal, and heat shields wrapped over the cats', () => {
    const muffler = size(indexData['35-30-C-titanium-silencer-muffler']);
    assert.ok(muffler[0] > muffler[2] * 2, `Muffler must be transverse along X: ${muffler}`);

    for (const id of ['35-20-L-catalytic-converter-sport', '35-25-L-gpf-particulate-filter']) {
      const sz = size(indexData[id]);
      assert.ok(sz[2] > sz[1], `${id} must lie horizontally along Z: ${sz}`);
    }

    const shield = size(indexData['35-60-L-exhaust-heat-shield-embossed']);
    assert.ok(shield[1] < shield[0] / 2 && shield[2] > 0.15, `Heat shield must be a shallow arch along the exhaust: ${shield}`);
    const shieldBox = indexData['35-60-L-exhaust-heat-shield-embossed'].bbox;
    const catBox = indexData['35-20-L-catalytic-converter-sport'].bbox;
    assert.ok(shieldBox.min[0] <= catBox.min[0] && shieldBox.max[0] >= catBox.max[0], 'Heat shield must cover the full width of the catalytic converter');
    assert.ok(shieldBox.max[1] > catBox.max[1], 'Heat shield must sit above the catalytic converter');
  });

  it('orients rear suspension camber and track links horizontally across X', () => {
    for (const id of ['40-24-RL-camber-link-upper', '40-24-RR-camber-link-upper', '40-26-RL-track-control-arm', '40-26-RR-track-control-arm']) {
      const sz = size(indexData[id]);
      assert.ok(sz[0] > sz[1] * 4, `${id} must span horizontally across X: ${sz}`);
    }
  });

  it('tucks front brake calipers cleanly behind forged rim spokes with zero overlap', () => {
    const frRim = indexData['55-10-FR-wheel-rim-forged'];
    const frCal = indexData['50-20-FR-caliper-6piston-monobloc'];
    const frSpokeFaceX = frRim.centroid[0] + (0.245 / 2 - 0.042);
    assert.ok(frCal.bbox.max[0] < frSpokeFaceX, `FR caliper (${frCal.bbox.max[0].toFixed(3)}) must clear spokes (${frSpokeFaceX.toFixed(3)})`);
  });

  it('aligns Flat-6 pistons, rods, valves, springs, plugs, cam covers, and timing chains', () => {
    const restPinDist = FLAT6_THROW_R + FLAT6_ROD_LEN;
    for (let cyl = 1; cyl <= 6; cyl++) {
      const sign = cyl <= 3 ? 1 : -1;
      const piston = indexData[`20-25-C-piston-cyl-${cyl}`];
      const pin = indexData[`20-25-C-pin-cyl-${cyl}`];
      assert.ok(Math.abs(piston.centroid[0] - sign * restPinDist) < 0.002);
      assert.ok(Math.abs(pin.centroid[0] - piston.centroid[0]) < 0.001);
    }

    const camCover = size(indexData['20-35-L-cam-cover-bank1']);
    assert.ok(camCover[2] > camCover[0] * 3, `Cam cover must run along Z: ${camCover}`);

    const chain = indexData['20-29-L-timing-chain-bank1'];
    const sprocket = indexData['20-28-C-timing-chain-drive-sprocket'];
    assert.ok(Math.abs(chain.centroid[2] - sprocket.centroid[2]) < 0.02, 'Timing chain must sit on sprocket plane');

    for (const id of ['20-34-intake-valve-cyl-1-v1', '20-34-exhaust-valve-cyl-1-v1', '20-36-spring-intake-cyl-1-v1', '20-62-spark-plug-cyl-1', '20-64-ignition-coil-cyl-1']) {
      const sz = size(indexData[id]);
      assert.ok(sz[0] > sz[1], `${id} must lie horizontally along X: ${sz}`);
    }

    const v1 = indexData['20-34-intake-valve-cyl-1-v1'];
    const v2 = indexData['20-34-intake-valve-cyl-1-v2'];
    assert.ok(Math.abs(v1.centroid[2] - v2.centroid[2]) > 0.03, 'Dual intake valves must be separated along Z');
  });

  it('maintains zero connecting-rod length drift across the entire 720-degree Flat-6 cycle', () => {
    for (let deg = 0; deg < 720; deg += 5) {
      for (let cyl = 1; cyl <= 6; cyl++) {
        const p = evaluateFlat6Cylinder(cyl, deg);
        const dx = p.wristPinOutwardM - p.crankPinOutwardM;
        const dy = -p.crankPinYM;
        const len = Math.hypot(dx, dy);
        assert.ok(
          Math.abs(len - FLAT6_ROD_LEN) < 1e-6,
          `Rod drift at cyl ${cyl}, ${deg}°: len=${len}`
        );
      }
    }
  });

  it('clears front auxiliary oil coolers ahead of front tyres', () => {
    const cooler = indexData['60-20-L-auxiliary-oil-cooler'];
    const tyre = indexData['55-20-FL-tyre-cup2r'];
    const overlapX = cooler.bbox.max[0] > tyre.bbox.min[0] && cooler.bbox.min[0] < tyre.bbox.max[0];
    const overlapZ = cooler.bbox.max[2] > tyre.bbox.min[2] && cooler.bbox.min[2] < tyre.bbox.max[2];
    assert.ok(!(overlapX && overlapZ), 'Front oil cooler must not intersect front tyre envelope');

  });
});
