import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { boxerCrankcase, cylinderHead, gearboxCasing } from '../src/generators/csgShapes';

const OUT_DIR = path.resolve(__dirname, '..', 'public', 'models', 'porsche-911-gt3-rs-992', 'csg');
fs.mkdirSync(OUT_DIR, { recursive: true });

console.log('=== PRECOMPUTING CSG WORKPIECES (P2) ===');

// Specifications matching Flat6Engine.tsx and Driveline.tsx for Porsche 911 GT3 RS
const crankcaseSpec = {
  deckHalfWidth: 0.22,
  height: 0.18,
  length: 0.52,
  boreRadius: 0.051,
  boreZ: [-0.17, 0, 0.17],
  oppositeBankZOffset: 0.038,
};

function saveGeometry(name: string, geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position.array as Float32Array;
  const norm = geo.attributes.normal?.array as Float32Array | undefined;
  const uv = geo.attributes.uv?.array as Float32Array | undefined;
  const index = geo.index?.array as Uint16Array | Uint32Array | undefined;

  const header = {
    name,
    vertexCount: geo.attributes.position.count,
    hasIndex: !!index,
    indexCount: index ? index.length : 0,
    indexType: index instanceof Uint32Array ? 'uint32' : 'uint16',
  };

  const jsonHeader = Buffer.from(JSON.stringify(header));
  const headerLenBuf = Buffer.alloc(4);
  headerLenBuf.writeUInt32LE(jsonHeader.length, 0);

  const posBuf = Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength);
  const normBuf = norm ? Buffer.from(norm.buffer, norm.byteOffset, norm.byteLength) : Buffer.alloc(0);
  const uvBuf = uv ? Buffer.from(uv.buffer, uv.byteOffset, uv.byteLength) : Buffer.alloc(0);
  const indexBuf = index ? Buffer.from(index.buffer, index.byteOffset, index.byteLength) : Buffer.alloc(0);

  const totalBuf = Buffer.concat([headerLenBuf, jsonHeader, posBuf, normBuf, uvBuf, indexBuf]);
  fs.writeFileSync(path.join(OUT_DIR, `${name}.bin`), totalBuf);
  console.log(`Saved ${name}.bin: ${totalBuf.length} bytes, vertices: ${header.vertexCount}`);
}

const t0 = performance.now();
console.log('Computing boxerCrankcase...');
const crankcaseGeo = boxerCrankcase(crankcaseSpec);
const t1 = performance.now();
console.log(`boxerCrankcase took ${(t1 - t0).toFixed(1)} ms`);
saveGeometry('crankcase', crankcaseGeo);

const t2 = performance.now();
console.log('Computing cylinderHead...');
const headGeo = cylinderHead(0.13, 0.16, 0.52, [-0.17, 0, 0.17], 0.016);
const t3 = performance.now();
console.log(`cylinderHead took ${(t3 - t2).toFixed(1)} ms`);
saveGeometry('cylinderHead', headGeo);

const t4 = performance.now();
console.log('Computing gearboxCasing...');
const gearboxGeo = gearboxCasing(0.26, 0.28, 0.58);
const t5 = performance.now();
console.log(`gearboxCasing took ${(t5 - t4).toFixed(1)} ms`);
saveGeometry('gearboxCasing', gearboxGeo);

const totalTime = t5 - t0;
console.log(`\nTotal CSG main-thread blocking time eliminated: ${totalTime.toFixed(1)} ms`);
