import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { getPartFunction } from '../vehicles/fleet/partFunctions';

const dir = path.resolve(__dirname, '../data/vehicles');
const names = (slug: string) => getFleetModel(JSON.parse(fs.readFileSync(path.join(dir, `${slug}.json`), 'utf8'))).parts.map((p) => p.name);
const has = (slug: string, re: RegExp) => names(slug).some((n) => re.test(n));

test('Older cars carry no electronics from a later time', () => {
  for (const slug of ['mercedes-benz-300-sl', 'ford-gt40-mk2', 'porsche-917k', 'lamborghini-miura-p400sv']) {
    assert.ok(!has(slug, /central display|control unit|control module|catalytic|air-conditioning|ignition coil/i), slug);
  }
  assert.ok(!has('ferrari-f40', /central display|ABS|catalytic/i));
  assert.ok(has('mercedes-benz-300-sl', /^Brake drum/) && !has('mercedes-benz-300-sl', /caliper|brake disc/i), 'the 300 SL record lists drum brakes');
});

test('What the record names, and what a modern car has, stays', () => {
  assert.ok(has('porsche-959', /^ABS unit$/) && has('bugatti-eb110-super-sport', /^ABS unit$/));
  assert.ok(has('ferrari-296-gtb', /^Central display$/) && has('ferrari-296-gtb', /^Transmission control unit$/));
  assert.ok(!has('gordon-murray-t50', /^Transmission control unit$/), 'manual gearbox');
});

test('Parts are explained as what they are', () => {
  const says = (name: string, re: RegExp) => assert.match(getPartFunction(name, name)?.functionText ?? '', re, name);
  says('Ignition coil, cylinder 3', /spark plug/);
  says('Air-conditioning compressor', /refrigerant/);
  says('Transmission control unit', /Computer/);
  says('Rear left reduction gearbox', /torque/);
  says('Wing endplate (left)', /wing/);
  says('Steering wheel', /steering/i);
  says('Brake drum (rear left)', /shoes/);
  says('Coil spring (front left)', /spring/);
});
