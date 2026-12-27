import * as THREE from 'three';
import { projectOntoTrack, type TrackDefinition } from './trackModel';

export interface TrackGeometryBundle {
  roadGeo: THREE.BufferGeometry;
  runoffGeo: THREE.BufferGeometry;
  edgeLinesGeo: THREE.BufferGeometry;
  kerbGeo: THREE.BufferGeometry;
  barrierLGeo: THREE.BufferGeometry;
  barrierRGeo: THREE.BufferGeometry;
  startLineGeo: THREE.BufferGeometry;
  terrainGeo: THREE.BufferGeometry;
  roadMat: THREE.MeshStandardMaterial;
  runoffMat: THREE.MeshStandardMaterial;
  lineMat: THREE.MeshStandardMaterial;
  kerbMat: THREE.MeshStandardMaterial;
  barrierMat: THREE.MeshStandardMaterial;
  startMat: THREE.MeshStandardMaterial;
  terrainMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export const ENV_COLORS = {
  skyBg: '#b8cde0',
  fogColor: '#c8d8e6',
  sunColor: '#fff5e4',
  hemiSky: '#d4e6f8',
  hemiGround: '#4a4b42',
  gantrySteel: '#2c2f34',
  pitWall: '#d9d5cc',
  pitBuilding: '#25272b',
  pitBay: '#141518',
  pitCanopy: '#3b3e44',
  grandstandBase: '#33353a',
  grandstandSeats: '#7a2521',
  trunk: '#4b3b2c',
  canopy: '#2e4729',
  tyreStack: '#1c1d20',
  lightPost: '#6d727a',
  lightHead: '#f6f2e8',
  countdownRed: '#c82820',
  raceGreen: '#2c9e4b',
  envTop: '#cfe2f7',
  envSideL: '#e6eff8',
  envSideR: '#ffeede',
  envGround: '#595a50',
} as const;

export function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  g.addColorStop(0, 'rgba(8,8,10,0.72)');
  g.addColorStop(0.55, 'rgba(8,8,10,0.38)');
  g.addColorStop(1, 'rgba(8,8,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAsphaltTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#2c2d30';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // PRNG noise to eliminate repeating lattice dots on tiled asphalt
  let seed = 424242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Multi-scale mineral aggregate speckle
  for (let i = 0; i < 24000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = rand() > 0.85 ? 2 : 1;
    const v = 34 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(x, y, w, w);

    const bv = 92 + Math.floor(rand() * 72);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, w, w);
  }

  // Subtle dual tyre-rubbered racing groove along U
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, 'rgba(20,20,22,0)');
  grad.addColorStop(0.28, 'rgba(18,18,20,0.28)');
  grad.addColorStop(0.45, 'rgba(24,24,26,0.08)');
  grad.addColorStop(0.72, 'rgba(18,18,20,0.28)');
  grad.addColorStop(1.0, 'rgba(20,20,22,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

function makeKerbTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a8221e';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#ece9e1';
  ctx.fillRect(128, 0, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#47523a';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 53) % size;
    const y = (i * 139 + Math.floor(i / 5) * 19) % size;
    const g = 70 + ((i * 17) % 28);
    ctx.fillStyle = `rgb(${g - 14},${g},${g - 24})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStartFinishTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const cell = 16;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const dark = ((x / cell + y / cell) % 2) === 0;
      ctx.fillStyle = dark ? '#1a1a1c' : '#f1efe8';
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbon(
  track: TrackDefinition,
  halfW: number,
  yOffset: number,
  offsetLat = 0,
  uRepeat = 110
): THREE.BufferGeometry {
  const n = track.samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const sp = track.samples[i % n];
    const lx = sp.x + sp.nx * (offsetLat - halfW);
    const lz = sp.z + sp.nz * (offsetLat - halfW);
    const rx = sp.x + sp.nx * (offsetLat + halfW);
    const rz = sp.z + sp.nz * (offsetLat + halfW);
    positions.push(lx, yOffset, lz, rx, yOffset, rz);
    const u = (i / n) * uRepeat;
    uvs.push(u, 0, u, 1);
    if (i < n) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildDualEdgeLines(track: TrackDefinition, edgeLat: number, halfLineW: number, yOffset: number): THREE.BufferGeometry {
  const left = buildRibbon(track, halfLineW, yOffset, -edgeLat, 1);
  const right = buildRibbon(track, halfLineW, yOffset, edgeLat, 1);
  const posL = left.getAttribute('position').array as Float32Array;
  const posR = right.getAttribute('position').array as Float32Array;
  const idxL = Array.from(left.getIndex()!.array);
  const vCountL = posL.length / 3;
  const idxR = Array.from(right.getIndex()!.array).map((i) => i + vCountL);
  left.dispose();
  right.dispose();

  const mergedPos = new Float32Array(posL.length + posR.length);
  mergedPos.set(posL, 0);
  mergedPos.set(posR, posL.length);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(mergedPos, 3));
  geo.setIndex([...idxL, ...idxR]);
  geo.computeVertexNormals();
  return geo;
}

function buildGuardrailWall(track: TrackDefinition, sideSign: -1 | 1, heightM: number): THREE.BufferGeometry {
  const n = track.samples.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const sp = track.samples[i % n];
    const dist = sp.barrierHalf + 0.35;
    const x = sp.x + sp.nx * sideSign * dist;
    const z = sp.z + sp.nz * sideSign * dist;
    positions.push(x, 0, z, x, heightM, z);
    if (i < n) {
      const b = i * 2;
      if (sideSign > 0) {
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      } else {
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrain(track: TrackDefinition): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1600, 1600, 84, 84);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const proj = projectOntoTrack(track, x, z);
    const clearDist = Math.abs(proj.dist) - 26;
    if (clearDist > 0) {
      const ramp = Math.min(1, clearDist / 90);
      const hill =
        Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.0075 - 0.3) * 26 +
        Math.sin(x * 0.019 - z * 0.014) * 9;
      pos.setY(i, Math.max(-0.25, ramp * ramp * (14 + hill) - 0.25));
    } else {
      pos.setY(i, -0.45);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildTrackGeometryBundle(track: TrackDefinition): TrackGeometryBundle {
  const asphalt = makeAsphaltTextures();
  const kerbTex = makeKerbTexture();
  const grassTex = makeGrassTexture();
  const startTex = makeStartFinishTexture();

  const roadGeo = buildRibbon(track, track.roadHalfM, 0.075, 0, 125);
  const runoffGeo = buildRibbon(track, track.barrierHalfM + 1.2, 0.03, 0, 60);
  const edgeLinesGeo = buildDualEdgeLines(track, track.roadHalfM - 0.45, 0.12, 0.088);
  const kerbGeo = buildRibbon(track, track.roadHalfM + 0.9, 0.055, 0, 180);
  const barrierLGeo = buildGuardrailWall(track, -1, 0.92);
  const barrierRGeo = buildGuardrailWall(track, 1, 0.92);

  const sp0 = track.samples[0];
  const startLineGeo = new THREE.PlaneGeometry(track.roadHalfM * 1.9, 2.4);
  startLineGeo.rotateX(-Math.PI / 2);
  startLineGeo.rotateY(Math.atan2(sp0.tx, sp0.tz));
  startLineGeo.translate(sp0.x, 0.092, sp0.z);

  const terrainGeo = buildTerrain(track);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    bumpMap: asphalt.bumpMap,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.06,
  });
  const runoffMat = new THREE.MeshStandardMaterial({ color: '#45433d', roughness: 0.94, metalness: 0.02 });
  const lineMat = new THREE.MeshStandardMaterial({ color: '#e9e6dd', roughness: 0.65, metalness: 0.04 });
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.72, metalness: 0.05 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: '#b4b8be', roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide });
  const startMat = new THREE.MeshStandardMaterial({ map: startTex, roughness: 0.7, metalness: 0.05 });
  const terrainMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0.0 });

  return {
    roadGeo,
    runoffGeo,
    edgeLinesGeo,
    kerbGeo,
    barrierLGeo,
    barrierRGeo,
    startLineGeo,
    terrainGeo,
    roadMat,
    runoffMat,
    lineMat,
    kerbMat,
    barrierMat,
    startMat,
    terrainMat,
    dispose: () => {
      [roadGeo, runoffGeo, edgeLinesGeo, kerbGeo, barrierLGeo, barrierRGeo, startLineGeo, terrainGeo].forEach((g) => g.dispose());
      [asphalt.map, asphalt.bumpMap, kerbTex, grassTex, startTex].forEach((t) => t.dispose());
      [roadMat, runoffMat, lineMat, kerbMat, barrierMat, startMat, terrainMat].forEach((m) => m.dispose());
    },
  };
}
