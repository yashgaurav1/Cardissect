import * as THREE from 'three';
import { landHeight, noise, seeded } from './ground';
import { gravelAt } from './trackGeometry';
import type { TrackDefinition } from './trackModel';

const LONG = 4; // one tuft patch per track sample
const WIDE = 2;

/** Every patch of blades along the lap, grouped by track sample: place, direction, slopes, height and dryness. */
interface Patch { at: [number, number, number]; way: [number, number]; rise: [number, number]; tall: number; dry: number; wide: number }

export function grassPatches(track: TrackDefinition): Patch[][] {
  const n = track.samples.length;
  return track.samples.map((sp, i) => {
    const list: Patch[] = [];
    const add = (lat: number, y: number, across: number, tall: number, wide: number) =>
      list.push({ at: [sp.x + sp.nx * lat, sp.y + y, sp.z + sp.nz * lat], way: [sp.tx, sp.tz], rise: [sp.slope, across], tall, dry: noise(i / 14 + Math.sign(lat) * 9, Math.abs(lat) / 5), wide });
    for (const side of [-1, 1]) {
      const [from, to] = [track.roadHalfM + 1.15, sp.barrierHalf - 0.25];
      // Where there is no kerb the grass comes up to the road
      let bent = false;
      for (let k = -10; k <= 10; k++) bent ||= Math.abs(track.samples[(i + k + n) % n].curvature) > 0.0055;
      if (!bent) add(side * (track.roadHalfM + 0.68), -0.04, 0, 0.05, 0.94);
      const rows = Math.max(1, Math.round((to - from) / WIDE));
      const w = (to - from) / rows;
      for (let k = 0; k < rows; k++) {
        if (gravelAt(track, i, side) > 0.2 && k > 0) continue;
        add(side * (from + w * (k + 0.5)), -0.045, 0, 0.065, w);
      }
      const edge = landHeight(track, sp.x + sp.nx * side * (sp.barrierHalf + 7), sp.z + sp.nz * side * (sp.barrierHalf + 7)) - sp.y;
      if (i * LONG < 150 || i > n - 60) continue; // paved behind the rail at the pits and stands
      for (let k = 0; k < 3; k++) {
        const f = (k + 0.5) / 3;
        add(side * (sp.barrierHalf + 0.6 + 6.4 * f), -0.045 + (edge * 0.6 + 0.045) * f, (side * edge * 0.6) / 6.4, 0.2 + 0.12 * noise(i / 5, k), 6.4 / 3);
      }
    }
    return list;
  });
}

/** One patch: single blades in loose tufts. Each vertex knows its blade's foot, so a blade sways and shrinks as one. */
export function grassGeometry(blades: number, patches: number): THREE.InstancedBufferGeometry {
  const rand = seeded(2024);
  const pos = new Float32Array(blades * 9);
  const foot = new Float32Array(blades * 9);
  for (let b = 0; b < blades; b++) {
    const [x, z] = [(rand() - 0.5), (rand() - 0.5) * LONG];
    const a = rand() * 6.283;
    const w = 0.011 + rand() * 0.011;
    const [lx, lz, tall] = [(rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7, 0.55 + rand() * 0.75];
    pos.set([Math.cos(a) * w, 0, Math.sin(a) * w, -Math.cos(a) * w, 0, -Math.sin(a) * w, lx, tall, lz], b * 9);
    const shade = rand();
    for (let k = 0; k < 3; k++) foot.set([x, z, shade], b * 9 + k * 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(blades * 9).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('foot', new THREE.BufferAttribute(foot, 3));
  for (const [name, size] of [['patchAt', 3], ['patchWay', 4], ['patchLook', 3]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(patches * size), size).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  return g;
}

/** Hands the geometry the patches round one track sample. */
export function fillGrass(g: THREE.InstancedBufferGeometry, all: Patch[][], middle: number, reach: number): void {
  const [at, way, look] = ['patchAt', 'patchWay', 'patchLook'].map((k) => g.getAttribute(k) as THREE.InstancedBufferAttribute);
  let i = 0;
  for (let k = -reach; k <= reach; k++) {
    for (const p of all[(middle + k + all.length) % all.length]) {
      if (i >= at.count) break;
      at.setXYZ(i, ...p.at);
      way.setXYZW(i, ...p.way, ...p.rise);
      look.setXYZ(i, p.tall, p.dry, p.wide);
      i++;
    }
  }
  g.instanceCount = i;
  at.needsUpdate = way.needsUpdate = look.needsUpdate = true;
}

export function grassMaterial(fadeM: number): { mat: THREE.MeshLambertMaterial; time: { value: number } } {
  const time = { value: 0 };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 foot; attribute vec3 patchAt; attribute vec4 patchWay; attribute vec3 patchLook; uniform float time; varying vec3 vBlade;`)
      .replace('#include <begin_vertex>', `
        vec2 nx = vec2(-patchWay.y, patchWay.x);
        float across = foot.x * patchLook.z;
        vec3 root = patchAt + vec3(patchWay.x * foot.y + nx.x * across, patchWay.z * foot.y + patchWay.w * across, patchWay.y * foot.y + nx.y * across);
        float off = distance(cameraPosition.xz, root.xz);
        float stand = patchLook.x * (1.0 - smoothstep(${(fadeM * 0.55).toFixed(1)}, ${fadeM.toFixed(1)}, off));
        float gust = sin(time * 1.7 + root.x * 0.35 + root.z * 0.22) * 0.5 + sin(time * 4.3 + root.x * 1.9 + root.z) * 0.2;
        vec3 blade = vec3(position.x * (position.y > 0.0 ? patchLook.x : 1.0 + off * 0.055), position.y * stand, position.z * (position.y > 0.0 ? patchLook.x : 1.0 + off * 0.055));
        blade.xz += position.y * stand * vec2(0.35, 0.2) * gust;
        vec3 transformed = root + blade;
        vBlade = vec3(position.y, patchLook.y, foot.z);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
      .replace('#include <color_fragment>', `
        vec3 blade = mix(vec3(0.050, 0.098, 0.027), vec3(0.108, 0.128, 0.050), vBlade.y * 0.6);
        diffuseColor.rgb = blade * (0.45 + 0.75 * clamp(vBlade.x, 0.0, 1.0)) * (0.75 + 0.6 * vBlade.z);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  return { mat, time };
}
