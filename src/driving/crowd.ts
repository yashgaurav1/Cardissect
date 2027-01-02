import * as THREE from 'three';
import { seeded } from './ground';

/** Seats and steps of one 12 m bay of the stand, as drawn in blender/scripts/build_paddock.py. */
export const STAND = { rows: 14, depth: 0.86, rise: 0.46, floor: 1.45, bays: 6, bayM: 12 };
const SEATS = Array.from({ length: 19 }, (_, k) => -4.52 + 0.557 * k);
/** How often each pose turns up among the spectators. */
const SEATED: [string, number][] = [['SitLap', 0.34], ['SitLean', 0.26], ['SitFold', 0.24], ['SitFilm', 0.16]];
const SKIN = ['#c99a7c', '#a9765a', '#7d5138', '#4d3123', '#d8ae92', '#8f6246'];
const HAIR = ['#17120f', '#2a1d15', '#4a3423', '#77695b', '#0e0d0d'];
const LEGS = ['#1b2230', '#232323', '#4d4638', '#2c3444', '#635c4f'];

export interface People { at: THREE.Matrix4[]; coat: THREE.Color[]; legs: THREE.Color[]; skin: THREE.Color[]; hair: THREE.Color[]; phase: number[] }
const none = (): People => ({ at: [], coat: [], legs: [], skin: [], hair: [], phase: [] });
const d = new THREE.Object3D();

function join(p: People, rand: () => number, x: number, y: number, z: number, turn: number, coat?: string) {
  const pick = (list: string[]) => new THREE.Color(list[Math.floor(rand() * list.length)]);
  const size = 0.93 + rand() * 0.13;
  d.position.set(x, y, z);
  d.rotation.set(0, turn, 0);
  d.scale.set(size * (0.95 + rand() * 0.16), size, size);
  d.updateMatrix();
  p.at.push(d.matrix.clone());
  // Coats stay muted: paint is the one strong colour on the circuit
  const v = 0.025 + rand() ** 2.9 * 0.42;
  p.coat.push(coat ? new THREE.Color(coat) : new THREE.Color().setRGB(v * (0.9 + rand() * 0.25), v * (0.92 + rand() * 0.08), v * (0.78 + rand() * 0.42)));
  p.legs.push(coat ? new THREE.Color('#1d1c1b') : pick(LEGS));
  p.skin.push(pick(SKIN));
  p.hair.push(pick(HAIR));
  p.phase.push(rand());
}

/** Who sits where in one stand: friends together, gaps between, a few on their feet. */
export function fillStand(seed: number): Record<string, People> {
  const rand = seeded(seed);
  const all: Record<string, People> = Object.fromEntries([...SEATED.map(([n]) => n), 'StandCheer', 'StandClap'].map((n) => [n, none()]));
  for (let b = 0; b < STAND.bays; b++) for (let i = 0; i < STAND.rows; i++) {
    let run = 0;
    let here = true;
    for (const seat of SEATS) {
      if (run-- <= 0) { here = rand() < 0.84 - 0.16 * Math.abs(i / STAND.rows - 0.4); run = here ? 1 + Math.floor(rand() * 6) : Math.floor(rand() * 2.4); }
      if (!here) continue;
      const up = rand() < 0.1;
      let roll = rand();
      const pose = up ? (rand() < 0.55 ? 'StandCheer' : 'StandClap') : (SEATED.find(([, share]) => (roll -= share) < 0) ?? SEATED[0])[0];
      const z = (b - (STAND.bays - 1) / 2) * STAND.bayM + seat;
      join(all[pose], rand, i * STAND.depth + (up ? -0.2 : 0.08), STAND.floor + i * STAND.rise, z + (rand() - 0.5) * 0.06, -Math.PI / 2 + (rand() - 0.5) * 0.35);
    }
  }
  return all;
}

/** The crews: by their open garages and on the perches along the wall. Places are in the pit building's frame. */
export function fillPits(bays: number[], perches: number[], wallX: number): Record<string, People> {
  const rand = seeded(91);
  const all: Record<string, People> = { CrewFold: none(), CrewReady: none(), SitLap: none(), SitLean: none(), StandClap: none() };
  const suits = ['#2a2826', '#8d877b', '#3b3f45', '#5b5348'];
  bays.forEach((z, i) => {
    const suit = suits[i % suits.length];
    const n = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) join(rand() < 0.5 ? all.CrewFold : all.CrewReady, rand, 5.4 + rand() * 3.2, 0.03, z + (k - (n - 1) / 2) * 1.5 + rand() * 0.5, Math.PI / 2 + (rand() - 0.5) * 1.3, suit);
    if (rand() < 0.7) join(all.StandClap, rand, 6.05, 5.02, z - 2 + rand() * 4, Math.PI / 2 + (rand() - 0.5) * 0.6); // a guest on the balcony
  });
  perches.forEach((z, i) => [-1.1, 0, 1.1].forEach((s) => { if (rand() < 0.85) join(rand() < 0.5 ? all.SitLean : all.SitLap, rand, wallX - 1.22, 0.53, z + s, Math.PI / 2 + (rand() - 0.5) * 0.3, suits[i % suits.length]); }));
  return all;
}

export interface CrowdUniforms { time: { value: number }; car: { value: THREE.Vector3 } }

/** Cloth, skin and hair by person; heads and shoulders follow the car, and those on their feet rock with the noise. */
export function peopleMaterial(shared: CrowdUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time;
    s.uniforms.uCar = shared.car;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aCoat; attribute vec3 aLegs; attribute vec3 aSkin; attribute vec3 aHair; attribute vec2 aWho; // who: phase, liveliness
        uniform float uTime; uniform vec3 uCar;
        float personTurn(float y) {
          mat4 m = modelMatrix * instanceMatrix;
          vec3 to = uCar - m[3].xyz; vec3 face = m[2].xyz;
          float a = atan(to.x * face.z - to.z * face.x, to.x * face.x + to.z * face.z);
          float near = 1.0 - smoothstep(120.0, 220.0, length(to));
          return clamp(a, -1.25, 1.25) * near * (0.35 * smoothstep(0.62, 0.95, y - aWho.y * 0.42) + 0.5 * smoothstep(1.02, 1.1, y - aWho.y * 0.44));
        }
        vec3 turned(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }`)
      .replace('#include <color_vertex>', 'vColor = vec4(color.r * aCoat + color.g * aLegs + color.b * aSkin + (1.0 - color.r - color.g - color.b) * aHair, 1.0);')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turned(normal, personTurn(position.y));')
      .replace('#include <begin_vertex>', `vec3 transformed = turned(position, personTurn(position.y));
        { float beat = uTime * (1.6 + aWho.x) + aWho.x * 40.0; float high = max(0.0, position.y - 0.5);
          transformed.x += sin(beat) * 0.022 * high * (0.35 + aWho.y); transformed.z += sin(beat * 0.63) * 0.014 * high;
          transformed.y += aWho.y * 0.035 * max(0.0, sin(beat * 2.0)) * smoothstep(0.3, 0.9, position.y); }`);
  };
  return m;
}

/** One pose, drawn for everyone who strikes it. */
export function peopleMesh(geometry: THREE.BufferGeometry, material: THREE.Material, p: People, lively: boolean): THREE.InstancedMesh {
  const g = new THREE.BufferGeometry();
  g.setIndex(geometry.getIndex());
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, geometry.getAttribute(k));
  const colours = (list: THREE.Color[]) => new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((c) => [c.r, c.g, c.b])), 3);
  g.setAttribute('aCoat', colours(p.coat));
  g.setAttribute('aLegs', colours(p.legs));
  g.setAttribute('aSkin', colours(p.skin));
  g.setAttribute('aHair', colours(p.hair));
  g.setAttribute('aWho', new THREE.InstancedBufferAttribute(new Float32Array(p.phase.flatMap((v) => [v, lively ? 1 : 0])), 2));
  const mesh = new THREE.InstancedMesh(g, material, p.at.length);
  p.at.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  return mesh;
}
