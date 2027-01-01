import * as THREE from 'three';
import { drawnHeight, nearestSample, noise, seeded } from './ground';
import type { TrackDefinition } from './trackModel';

/** Tallest the picture of a tree is drawn, in metres; each tree then has its own size. */
const PICTURE_M = 10.1;

/**
 * The woods: thousands of flat pictures of whole trees (public/track/trees.webp, grown in Blender by
 * build_foliage.py) that turn to face the viewer. Clumps near the track, closed forest on the hills.
 */
export function plantWoods(track: TrackDefinition, most: number): THREE.InstancedBufferGeometry {
  const rand = seeded(1337);
  const at: number[] = [];
  const look: number[] = []; // size, which picture, mirrored, brightness
  for (let i = 0; i < most * 7 && at.length < most * 3; i++) {
    const near = i % 9 === 0; // one try in nine close to the road, where each tree counts
    const sp = track.samples[Math.floor(rand() * track.samples.length)];
    const reach = near ? sp.barrierHalf + 9 + rand() * 70 : 0;
    const side = rand() < 0.5 ? -1 : 1;
    const [x, z] = near ? [sp.x + sp.nx * side * reach, sp.z + sp.nz * side * reach] : [310 + (rand() - 0.5) * 2700, (rand() - 0.5) * 2700];
    const { dist, sample } = nearestSample(track, x, z);
    if (dist < sample.barrierHalf + 8) continue;
    if (Math.abs(x) < 62 && z > -240 && z < 190) continue; // pits and stands
    const far = Math.hypot(x - 310, z);
    const closed = Math.min(1, Math.max(0, (far - 560) / 220));
    if (noise(x / 62 + 40, z / 62) < 0.56 - 0.56 * closed) continue;
    const fir = noise(x / 170 + 3, z / 170 + 9) + (rand() - 0.5) * 0.3 > 0.5;
    const size = PICTURE_M * (fir ? 1.1 + rand() * 0.9 : 0.75 + rand() * 0.65) * (1 + 0.3 * closed);
    at.push(x, drawnHeight(track, x, z) - 0.2, z);
    look.push(size, (fir ? 2 : 0) + (rand() < 0.5 ? 0 : 1), rand() < 0.5 ? 1 : 0, 0.72 + rand() * 0.5);
  }
  const g = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  g.setIndex(card.getIndex());
  for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, card.getAttribute(name));
  g.setAttribute('treeAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute('treeLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 4));
  g.instanceCount = at.length / 3;
  return g;
}

const HEAD = `attribute vec3 treeAt; attribute vec4 treeLook; varying vec3 vTreeX; varying vec3 vTreeZ; varying vec2 vTree; varying float vLit;`;
const PLACE = (facing: string) => `
  vec3 treeTo = ${facing};
  vTreeZ = normalize(vec3(treeTo.x, 0.0, treeTo.z));
  vTreeX = vec3(vTreeZ.z, 0.0, -vTreeZ.x);
  vTree = uv; vLit = treeLook.w;
  vec3 transformed = treeAt + (vTreeX * position.x + vec3(0.0, position.y, 0.0)) * treeLook.x;`;
const PICTURE = `#include <uv_vertex>
  { float u = mix(uv.x, 1.0 - uv.x, treeLook.z) * 0.996 + 0.002; vMapUv = vec2(mod(treeLook.y, 2.0) + u, (treeLook.y < 1.5 ? 1.0 : 0.0) + uv.y * 0.996 + 0.002) * 0.5; }`;

/** Crowns take light as rounded things do, and the cut round their leaves stays full however small they get. */
export function woodsMaterials(map: THREE.Texture): { look: THREE.MeshLambertMaterial; depth: THREE.MeshDepthMaterial } {
  const look = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaToCoverage: true });
  look.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <uv_vertex>', PICTURE).replace('#include <begin_vertex>', PLACE('cameraPosition - treeAt'));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTreeX; varying vec3 vTreeZ; varying vec2 vTree; varying float vLit;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 px = fwidth(vMapUv) * 1536.0; float lod = max(0.0, log2(max(px.x, px.y)));
          float a = diffuseColor.a * (1.0 + lod * 0.3);
          diffuseColor.a = clamp((a - 0.45) / max(fwidth(a), 0.0001) + 0.5, 0.0, 1.0);
          if (diffuseColor.a < 0.05) discard;
          diffuseColor.rgb *= vLit * (0.85 + 0.6 * vTree.y); }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { vec2 q = (vTree - vec2(0.5, 0.55)) * 2.0;
          normal = normalize((viewMatrix * vec4(vTreeX * q.x * 1.5 + vec3(0.0, 0.45 + q.y * 0.7, 0.0) + vTreeZ * 0.55, 0.0)).xyz); }`);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <uv_vertex>', PICTURE).replace('#include <begin_vertex>', PLACE('vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])'));
  };
  return { look, depth };
}
