'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { fillPits, fillStand, peopleMaterial, peopleMesh, STAND, type People } from '../../driving/crowd';
import { noise } from '../../driving/ground';
import { signTexture } from '../../driving/trackTextures';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import { publicUrl } from '../../utils/publicUrl';
import type { DriveQualityTier } from './CircuitCanvas';

const MODEL = publicUrl('/track/paddock.glb');
const BAYS = Array.from({ length: 12 }, (_, i) => (i - 5.5) * 9);
/** Two garages are shut; the others show one of the three rooms. */
const ROOMS = [1, 3, 2, 0, 2, 1, 3, 2, 1, 0, 3, 2];
const PERCHES = [-40.5, -22.5, -4.5, 13.5, 31.5, 49.5];
const WALL_X = 13;
/** Stands begin where the fence ends, each side of the start line. */
const STANDS = [-58, 30];

const shift = (list: [number, number, number][], turn = 0) => list.map((p) => new THREE.Matrix4().makeRotationY(turn).setPosition(...p));

/** A plain copy in metres: the packed whole numbers would be cut off at their limit if scaled in place. */
function inMetres(src: THREE.Mesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setIndex(src.geometry.getIndex());
  for (const name of ['position', 'normal', 'color']) {
    const from = src.geometry.getAttribute(name);
    const to = new Float32Array(from.count * from.itemSize);
    for (let i = 0; i < from.count; i++) for (let k = 0; k < from.itemSize; k++) to[i * from.itemSize + k] = from.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(to, from.itemSize));
  }
  return g.applyMatrix4(src.matrixWorld);
}

/** Rain marks and wear, so that no wall is one flat colour. */
function weathered(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const size = 128;
  const px = new Uint8Array(size * size * 4);
  const turn = (v: number) => (v / size) * Math.PI * 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [a, b] = [turn(x), turn(y)];
    const v = 0.5 * noise(Math.cos(a) * 3 + 20, Math.sin(a) * 3 + Math.cos(b) * 2 + 9) + 0.3 * noise(Math.cos(a) * 11 + 40, Math.sin(a) * 11 + Math.sin(b) * 5) + 0.2 * noise(x * 0.9, y * 0.9);
    px.set([v * 255, v * 255, v * 255, 255], (y * size + x) * 4);
  }
  const marks = new THREE.DataTexture(px, size, size);
  marks.wrapS = marks.wrapT = THREE.RepeatWrapping;
  marks.minFilter = THREE.LinearMipmapLinearFilter;
  marks.magFilter = THREE.LinearFilter;
  marks.generateMipmaps = true;
  marks.needsUpdate = true;
  m.addEventListener('dispose', () => marks.dispose());
  m.onBeforeCompile = (s) => {
    s.uniforms.uMarks = { value: marks };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 q = vec4(transformed, 1.0); vec3 n = objectNormal;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
        #endif
        vAt = (modelMatrix * q).xyz; vUp = abs(n); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMarks; varying vec3 vAt; varying vec3 vUp;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vUp.y > 0.6 ? vAt.xz * 0.21 : vec2((vUp.x > vUp.z ? vAt.z : vAt.x) * 0.09, vAt.y * 0.045);
          float v = texture2D(uMarks, q).r * 0.65 + texture2D(uMarks, q * 3.1 + 0.37).r * 0.35;
          diffuseColor.rgb *= 0.82 + 0.34 * v; }`);
  };
  return m;
}

/** Everything along the start straight, drawn in the start line's frame: garages to the right, stands to the left. */
export function Paddock({ tier, stateRef, still }: { tier: DriveQualityTier; stateRef: React.MutableRefObject<VehicleDynamicState>; still: boolean }) {
  const { nodes } = useGLTF(MODEL, false, true) as unknown as { nodes: Record<string, THREE.Object3D> };
  const light = useLoader(THREE.TextureLoader, publicUrl('/track/bays.webp'));
  const made = useMemo(() => {
    light.colorSpace = THREE.SRGBColorSpace;
    light.flipY = false;
    light.anisotropy = 4;
    const looks = new Map<string, THREE.Material>();
    const shared = { time: { value: 0 }, car: { value: new THREE.Vector3() } };
    const people = peopleMaterial(shared);
    const lookOf = (from: THREE.Material): THREE.Material => {
      const kept = looks.get(from.name);
      if (kept) return kept;
      let m: THREE.Material;
      if (from.name === 'Baked') m = new THREE.MeshBasicMaterial({ map: light, color: new THREE.Color(0.8, 0.8, 0.8) });
      else {
        const std = (from as THREE.MeshStandardMaterial).clone();
        if (from.name === 'Concrete' || from.name === 'Pale') weathered(std);
        if (from.name === 'Glass') { std.transparent = true; std.depthWrite = false; std.side = THREE.DoubleSide; }
        m = std;
      }
      m.name = from.name;
      looks.set(from.name, m);
      return m;
    };
    const root = new THREE.Group();
    const pits = new THREE.Group();
    pits.position.set(-29, -0.04, 4);
    root.add(pits);
    const owned: THREE.BufferGeometry[] = [];
    const many = (to: THREE.Object3D, name: string, at: THREE.Matrix4[], cast = true) => {
      const node = nodes[name];
      if (!at.length) return;
      node.updateWorldMatrix(true, true);
      node.traverse((o) => {
        const src = o as THREE.Mesh;
        if (!src.isMesh) return;
        const look = lookOf(src.material as THREE.Material);
        const mesh = new THREE.InstancedMesh(src.geometry, look, at.length);
        at.forEach((m, i) => mesh.setMatrixAt(i, m.clone().multiply(src.matrixWorld)));
        mesh.computeBoundingSphere();
        mesh.castShadow = cast && !['Glass', 'Lit', 'Baked', 'Line'].includes(look.name);
        mesh.receiveShadow = look.name !== 'Baked';
        to.add(mesh);
      });
    };
    many(pits, 'PitFront', shift(BAYS.map((z) => [0, 0, z])));
    many(pits, 'Lounge', shift(BAYS.map((z) => [0, 0, z])), false);
    many(pits, 'PitLane', shift(BAYS.map((z) => [0, 0, z])), false);
    many(pits, 'PitWall', shift(BAYS.map((z) => [WALL_X, 0, z])));
    many(pits, 'Perch', shift(PERCHES.map((z) => [WALL_X, 0, z])));
    many(pits, 'PitEnd', [...shift([[0, 0, 54]]), ...shift([[0, 0, -54]], Math.PI)]);
    for (const k of [1, 2, 3]) many(pits, `Bay${k}`, shift(BAYS.filter((_, i) => ROOMS[i] === k).map((z) => [0, 0, z])), false);
    many(pits, 'LaneKit', shift(BAYS.filter((_, i) => ROOMS[i]).map((z) => [0, 0, z])));

    // The shut garages, the last column, and a number over every door
    const shut = new THREE.PlaneGeometry(8.3, 3.8, 1, 1).rotateY(Math.PI / 2);
    const slats = new THREE.MeshStandardMaterial({ color: '#6d6b66', roughness: 0.55, metalness: 0.5 });
    slats.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <normal_fragment_maps>', '{ float w = (fract(vH * 9.0) - 0.5) * (1.0 - smoothstep(0.15, 0.5, fwidth(vH * 9.0))); normal = normalize(normal + (viewMatrix * vec4(0.0, w * 0.9, 0.0, 0.0)).xyz); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.55 + 0.45 * smoothstep(0.0, 0.14, fract(vH * 9.0)), 0.94, smoothstep(0.15, 0.5, fwidth(vH * 9.0)));');
    };
    owned.push(shut);
    const plate = new THREE.PlaneGeometry(1.5, 0.56).rotateY(Math.PI / 2);
    owned.push(plate);
    const signs: THREE.MeshStandardMaterial[] = [];
    BAYS.forEach((z, i) => {
      const sign = new THREE.MeshStandardMaterial({ map: signTexture(String(i + 1), '#12110f', '#ece7db', 256, 96, 88), roughness: 0.6 });
      signs.push(sign);
      const num = new THREE.Mesh(plate, sign);
      num.position.set(6.52, 4.28, z);
      pits.add(num);
      if (ROOMS[i]) return;
      const door = new THREE.Mesh(shut, slats);
      door.position.set(6.02, 1.92, z);
      door.receiveShadow = true;
      pits.add(door);
    });

    const far = tier === 'high' ? '' : 'Far';
    const folk: { near: THREE.Group; away: THREE.Group; x: number; z: number }[] = [];
    const crowd = (to: THREE.Object3D, who: Record<string, People>, x: number, z: number) => {
      const [near, away] = [new THREE.Group(), new THREE.Group()];
      for (const [name, p] of Object.entries(who)) {
        if (!p.at.length) continue;
        for (const [group, kind] of [[near, far], [away, 'Far']] as const) {
          let src: THREE.Mesh | undefined;
          nodes[name + kind].updateWorldMatrix(true, true);
          nodes[name + kind].traverse((o) => { if ((o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
          const unpack = inMetres(src!);
          owned.push(unpack);
          const mesh = peopleMesh(unpack, people, p, /^Stand/.test(name));
          owned.push(mesh.geometry);
          group.add(mesh);
        }
      }
      to.add(near, away);
      folk.push({ near, away, x, z });
    };
    STANDS.forEach((z, k) => {
      const stand = new THREE.Group();
      stand.position.set(16.5, -0.1, z);
      const bays = Array.from({ length: STAND.bays }, (_, b): [number, number, number] => [0, 0, (b - (STAND.bays - 1) / 2) * STAND.bayM]);
      many(stand, 'Stand', shift(bays));
      many(stand, 'Seats', shift(bays), false);
      many(stand, 'StandEnd', shift([[0, 0, -36.16], [0, 0, 36]]));
      crowd(stand, fillStand(606 + k), 22, z);
      root.add(stand);
    });
    crowd(pits, fillPits(BAYS.filter((_, i) => ROOMS[i]), PERCHES, WALL_X), -20, 4);
    return { root, looks, people, slats, signs, owned, shared, folk };
  }, [nodes, light, tier]);
  useEffect(() => () => {
    made.owned.forEach((g) => g.dispose());
    made.signs.forEach((m) => { m.map?.dispose(); m.dispose(); });
    [...Array.from(made.looks.values()), made.people, made.slats].forEach((m) => m.dispose());
    made.root.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
  }, [made]);
  useFrame(({ camera, clock }) => {
    const s = stateRef.current;
    if (!still) made.shared.time.value = clock.elapsedTime;
    made.shared.car.value.set(s.x, s.y + 0.8, s.z);
    for (const f of made.folk) {
      const at = f.near.getWorldPosition(SPOT);
      const close = Math.hypot(camera.position.x - at.x, camera.position.z - at.z) < 75;
      f.near.visible = close;
      f.away.visible = !close;
    }
  });
  return <primitive object={made.root} />;
}

const SPOT = new THREE.Vector3();
