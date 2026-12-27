import * as THREE from 'three';
import { sampleTrackAt, type TrackDefinition } from './trackModel';

export interface TrackMeshes {
  roadGeo: THREE.BufferGeometry;
  barrierLGeo: THREE.BufferGeometry;
  barrierRGeo: THREE.BufferGeometry;
  kerbGeo: THREE.BufferGeometry;
  startLineGeo: THREE.BufferGeometry;
  roadMat: THREE.MeshStandardMaterial;
  kerbMat: THREE.MeshStandardMaterial;
  barrierMat: THREE.MeshStandardMaterial;
  startMat: THREE.MeshStandardMaterial;
  groundMat: THREE.MeshStandardMaterial;
}

function buildRibbon(pts: { lx: number; lz: number; rx: number; rz: number; y: number }[], closed = true): THREE.BufferGeometry {
  const n = pts.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    positions.push(
      a.lx, a.y, a.lz,
      b.lx, b.y, b.lz,
      a.rx, a.y, a.rz,
      b.lx, b.y, b.lz,
      b.rx, b.y, b.rz,
      a.rx, a.y, a.rz
    );
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
    const v0 = i / n;
    const v1 = (i + 1) / n;
    uvs.push(0, v0, 0, v1, 1, v0, 0, v1, 1, v1, 1, v0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function buildWall(pts: { x: number; z: number }[], height = 0.95): THREE.BufferGeometry {
  const n = pts.length;
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    pos.push(
      a.x, 0, a.z, b.x, 0, b.z, a.x, height, a.z,
      b.x, 0, b.z, b.x, height, b.z, a.x, height, a.z
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildTrackGeometryBundle(track: TrackDefinition): TrackMeshes {
  const s = track.samples;
  const roadPts = s.map((p) => ({
    lx: p.x - p.nx * track.roadHalfM,
    lz: p.z - p.nz * track.roadHalfM,
    rx: p.x + p.nx * track.roadHalfM,
    rz: p.z + p.nz * track.roadHalfM,
    y: 0.015,
  }));
  const roadGeo = buildRibbon(roadPts, true);

  const kerbPts = s.map((p) => ({
    lx: p.x - p.nx * (track.roadHalfM + 0.65),
    lz: p.z - p.nz * (track.roadHalfM + 0.65),
    rx: p.x + p.nx * (track.roadHalfM + 0.65),
    rz: p.z + p.nz * (track.roadHalfM + 0.65),
    y: 0.008,
  }));
  const kerbGeo = buildRibbon(kerbPts, true);

  const barrierLGeo = buildWall(s.map((p) => ({ x: p.x - p.nx * track.barrierHalfM, z: p.z - p.nz * track.barrierHalfM })));
  const barrierRGeo = buildWall(s.map((p) => ({ x: p.x + p.nx * track.barrierHalfM, z: p.z + p.nz * track.barrierHalfM })));

  const sp0 = sampleTrackAt(track, 0);
  const sp1 = sampleTrackAt(track, 0.003);
  const startLineGeo = buildRibbon(
    [
      { lx: sp0.x - sp0.nx * track.roadHalfM, lz: sp0.z - sp0.nz * track.roadHalfM, rx: sp0.x + sp0.nx * track.roadHalfM, rz: sp0.z + sp0.nz * track.roadHalfM, y: 0.022 },
      { lx: sp1.x - sp1.nx * track.roadHalfM, lz: sp1.z - sp1.nz * track.roadHalfM, rx: sp1.x + sp1.nx * track.roadHalfM, rz: sp1.z + sp1.nz * track.roadHalfM, y: 0.022 },
    ],
    false
  );

  return {
    roadGeo,
    barrierLGeo,
    barrierRGeo,
    kerbGeo,
    startLineGeo,
    roadMat: new THREE.MeshStandardMaterial({ color: '#262523', roughness: 0.88, metalness: 0.04 }),
    kerbMat: new THREE.MeshStandardMaterial({ color: '#6b231e', roughness: 0.72, metalness: 0.05 }),
    barrierMat: new THREE.MeshStandardMaterial({ color: '#5c5850', roughness: 0.52, metalness: 0.35, side: THREE.DoubleSide }),
    startMat: new THREE.MeshStandardMaterial({ color: '#e8e3d9', roughness: 0.4, metalness: 0.05 }),
    groundMat: new THREE.MeshStandardMaterial({ color: '#1b1a17', roughness: 0.96, metalness: 0.0 }),
  };
}
