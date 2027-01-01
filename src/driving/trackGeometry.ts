import * as THREE from 'three';
import { LAND, landHeight, nearestSample, noise } from './ground';
import type { TrackDefinition, TrackSample } from './trackModel';
import { wearRoad } from './roadSurface';
import { asphaltTextures, grassTexture, kerbTexture, startLineTexture } from './trackTextures';

/** The tyres touch the road at the track's own height. */
export const ROAD_Y = 0;
type RGB = [number, number, number];
type Spot = { lat: number; y: number; u?: number; colour?: RGB };

const mixRGB = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const ramp = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** Lays one cross-section after another along the lap. `v` counts metres travelled, over `tileM`. */
function sweep(track: TrackDefinition, tileM: number, section: (sp: TrackSample, i: number) => Spot[] | null): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const n = track.samples.length;
  const step = track.lengthM / n;
  let before = 0;
  for (let i = 0; i <= n; i++) {
    const sp = track.samples[i % n];
    const spots = section(sp, i % n);
    if (!spots) {
      before = 0;
      continue;
    }
    const base = pos.length / 3;
    spots.forEach((s, k) => {
      pos.push(sp.x + sp.nx * s.lat, sp.y + s.y, sp.z + sp.nz * s.lat);
      uv.push((i * step) / tileM, s.u ?? s.lat / tileM);
      col.push(...(s.colour ?? [1, 1, 1]));
      if (before && k) idx.push(base - before + k - 1, base - before + k, base + k - 1, base - before + k, base + k, base + k - 1);
    });
    before = spots.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** How hard cars brake at each sample: the road there carries the most rubber. */
function brakingZones(track: TrackDefinition): number[] {
  const n = track.samples.length;
  return track.samples.map((_, i) => {
    let bend = 0;
    for (let k = 4; k < 26; k++) bend = Math.max(bend, Math.abs(track.samples[(i + k) % n].lineCurvature) * (1 - k / 40));
    return ramp(0.005, 0.014, bend);
  });
}

const TAR: RGB = [0.15, 0.149, 0.147];
const WORN: RGB = [0.225, 0.221, 0.214];
const RUBBER: RGB = [0.05, 0.05, 0.05];

function road(track: TrackDefinition): THREE.BufferGeometry {
  const zones = brakingZones(track);
  const across = 22;
  return sweep(track, 4, (sp, i) =>
    Array.from({ length: across + 1 }, (_, k) => {
      const lat = -track.roadHalfM + (k / across) * 2 * track.roadHalfM;
      // Two dark tracks, a car's width apart, along the racing line
      const off = Math.abs(lat - sp.line);
      const groove = Math.exp(-(((off - 0.8) / 0.55) ** 2)) + 0.55 * Math.exp(-((off / 1.9) ** 2));
      const patch = noise(i / 9, lat * 0.6 + 20);
      return { lat, y: ROAD_Y + 0.02 * (1 - (lat / track.roadHalfM) ** 2), colour: mixRGB(mixRGB(TAR, WORN, patch), RUBBER, Math.min(0.9, groove * (0.45 + 0.5 * zones[i]))) };
    })
  );
}

function lines(track: TrackDefinition): THREE.BufferGeometry[] {
  return [-1, 1].map((side) => sweep(track, 4, () => [-0.07, 0.07].map((d) => ({ lat: side * (track.roadHalfM - 0.28) + d, y: ROAD_Y + 0.008 }))));
}

/** Raised kerbs on the inside of each bend and where cars run out of it. */
function kerbs(track: TrackDefinition): THREE.BufferGeometry[] {
  const n = track.samples.length;
  const bendy = track.samples.map((s) => Math.abs(s.curvature) > 0.0055);
  return [-1, 1].map((side) =>
    sweep(track, 2.4, (sp, i) => {
      let near = false;
      for (let k = -6; k <= 9 && !near; k++) {
        const j = (i + k + n) % n;
        const inside = Math.sign(track.samples[j].curvature) === side;
        near = bendy[j] && (inside ? Math.abs(k) < 5 : k < -1 || k > 5);
      }
      if (!near) return null;
      const e = side * track.roadHalfM;
      const spots = [
        { lat: e - side * 0.1, y: ROAD_Y + 0.004, u: 0 },
        { lat: e + side * 0.25, y: ROAD_Y + 0.045, u: 0.3 },
        { lat: e + side * 0.95, y: ROAD_Y + 0.075, u: 0.9 },
        { lat: e + side * 1.05, y: -0.02, u: 1 },
      ];
      return side > 0 ? spots : spots.reverse();
    })
  );
}

const GRASS: RGB = [0.095, 0.155, 0.046];
const DRY: RGB = [0.19, 0.195, 0.082];
const GRAVEL: RGB = [0.5, 0.455, 0.375];

/** Share of gravel on one side of the road, 0..1: outside the quick corners, where cars run wide. */
export function gravelAt(track: TrackDefinition, i: number, side: number): number {
  const n = track.samples.length;
  let trap = 0;
  for (let k = -4; k <= 12; k++) {
    const s = track.samples[(i - k + n) % n];
    if (Math.sign(s.curvature) !== side) trap = Math.max(trap, ramp(0.008, 0.014, Math.abs(s.curvature)));
  }
  return trap;
}

/** Ground between road and barrier and a strip beyond it: grass, with gravel outside the quick corners. */
function verges(track: TrackDefinition): THREE.BufferGeometry[] {
  return [-1, 1].map((side) =>
    sweep(track, 5, (sp, i) => {
      const trap = gravelAt(track, i, side);
      const e = track.roadHalfM;
      const room = sp.barrierHalf;
      const spots = [e - 0.2, e + 1.1, e + 1.8, (e + room) / 2, room - 0.6, room + 0.6, room + 7, room + 16].map((d, k) => {
        const lat = side * d;
        const grass = mixRGB(GRASS, DRY, noise(i / 14 + side * 9, d / 5) * 0.8);
        const edge = d > room ? landHeight(track, sp.x + sp.nx * lat, sp.z + sp.nz * lat) - sp.y : 0;
        return { lat, y: k === 7 ? edge - 0.9 : k === 6 ? edge * 0.6 : k === 0 ? -0.03 : -0.045, colour: mixRGB(grass, GRAVEL, k >= 2 && k <= 4 ? trap : 0) };
      });
      return side > 0 ? spots : spots.reverse();
    })
  );
}

/** Steel rail in its folded section, both faces. */
function rails(track: TrackDefinition): THREE.BufferGeometry[] {
  const fold: [number, number][] = [[0, 0.32], [0.07, 0.38], [0.07, 0.46], [0, 0.52], [0.07, 0.58], [0.07, 0.66], [0, 0.72], [0, 0.78], [0.07, 0.84], [0.07, 0.92], [0, 0.98], [0.07, 1.04], [0.07, 1.12], [0, 1.18]];
  return [-1, 1].map((side) => sweep(track, 4, (sp) => fold.map(([out, y]) => ({ lat: side * (sp.barrierHalf - out), y, u: y }))));
}

function land(track: TrackDefinition): THREE.BufferGeometry {
  const { size, cells } = LAND;
  const g = new THREE.PlaneGeometry(size, size, cells, cells);
  g.rotateX(-Math.PI / 2);
  g.translate(LAND.x, 0, LAND.z);
  const p = g.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const near = nearestSample(track, x, z);
    const h = landHeight(track, x, z);
    // Tuck under the road and its verges, which are drawn on their own
    p.setY(i, near.dist < 46 ? Math.min(h, near.sample.y) - 1.1 * (1 - ramp(30, 46, near.dist)) - 0.12 : h);
    const tone = mixRGB(GRASS, DRY, ramp(0.25, 0.85, noise(x / 70, z / 70)) * 0.75);
    const wood = ramp(430, 760, Math.hypot(x - LAND.x, z - LAND.z)) * (0.75 + 0.25 * noise(x / 45, z / 45));
    col.set(mixRGB(tone, [0.028, 0.052, 0.016], wood), i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 7, p.getZ(i) / 7);
  g.computeVertexNormals();
  return g;
}

export function buildTrack(track: TrackDefinition) {
  const asphalt = asphaltTextures();
  const [grass, kerb, start] = [grassTexture(), kerbTexture(), startLineTexture()];
  const mat = {
    road: new THREE.MeshPhysicalMaterial({ specularIntensity: 0.55, map: asphalt.map, normalMap: asphalt.normal, normalScale: new THREE.Vector2(0.2, 0.2), vertexColors: true, roughness: 0.8 }),
    line: new THREE.MeshStandardMaterial({ color: '#cfc9bb', roughness: 0.6 }),
    kerb: new THREE.MeshStandardMaterial({ map: kerb, roughness: 0.62 }),
    // Grass has no sheen: without this, a low sun turns it beige
    verge: new THREE.MeshPhysicalMaterial({ specularIntensity: 0, map: grass, vertexColors: true, roughness: 1 }),
    rail: new THREE.MeshStandardMaterial({ color: '#77797a', roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide }),
    land: new THREE.MeshPhysicalMaterial({ specularIntensity: 0, map: grass, vertexColors: true, roughness: 1 }),
    start: new THREE.MeshStandardMaterial({ map: start, roughness: 0.65 }),
  };
  const { wet } = wearRoad(mat.road);
  const s0 = track.samples[0];
  const startLine = new THREE.PlaneGeometry(track.roadHalfM * 2 - 0.7, 1.5);
  startLine.rotateX(-Math.PI / 2);
  startLine.rotateY(Math.atan2(s0.tx, s0.tz));
  startLine.translate(s0.x, s0.y + ROAD_Y + 0.026, s0.z);
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material; cast?: boolean }[] = [
    { geo: road(track), mat: mat.road },
    ...lines(track).map((geo) => ({ geo, mat: mat.line })),
    ...kerbs(track).map((geo) => ({ geo, mat: mat.kerb })),
    ...verges(track).map((geo) => ({ geo, mat: mat.verge })),
    ...rails(track).map((geo) => ({ geo, mat: mat.rail, cast: true })),
    { geo: land(track), mat: mat.land },
    { geo: startLine, mat: mat.start },
  ];
  return {
    parts,
    roadMat: mat.road,
    wet,
    dispose: () => {
      parts.forEach((p) => p.geo.dispose());
      Object.values(mat).forEach((m) => m.dispose());
      [asphalt.map, asphalt.normal, grass, kerb, start].forEach((t) => t.dispose());
    },
  };
}
