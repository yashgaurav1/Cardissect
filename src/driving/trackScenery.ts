import * as THREE from 'three';
import { projectOntoTrack, sampleTrackAt, type TrackDefinition } from './trackModel';

export interface TrackSceneryBundle {
  gantryBannerTex: THREE.CanvasTexture;
  treeTrunks: THREE.Matrix4[];
  treeCanopies: THREE.Matrix4[];
  tyreStacks: THREE.Matrix4[];
  lightPosts: THREE.Matrix4[];
  brakeBoards: Array<{ pos: [number, number, number]; yaw: number; labelTex: THREE.CanvasTexture }>;
  dispose: () => void;
}

function makeBannerTexture(text: string, bg: string, fg: string, width = 512, height = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#9b8b6c';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.fillStyle = fg;
  ctx.font = '600 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTrackScenery(track: TrackDefinition): TrackSceneryBundle {
  const gantryBannerTex = makeBannerTexture('CARDISSECT PROVING CIRCUIT', '#18181a', '#f1efe8', 768, 128);

  // Deterministic pseudo-random tree placement on rolling hills outside track corridor
  const treeTrunks: THREE.Matrix4[] = [];
  const treeCanopies: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 320 && treeTrunks.length < 180; i++) {
    const x = (rand() - 0.5) * 900;
    const z = (rand() - 0.5) * 900;
    const proj = projectOntoTrack(track, x, z);
    if (proj.dist < 28) continue;
    // Keep pit complex & grandstand corridor clear
    if (Math.abs(x) < 38 && z > -130 && z < 80) continue;

    const clearDist = Math.abs(proj.dist) - 22;
    const ramp = Math.min(1, Math.max(0, clearDist / 90));
    const hill =
      Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.0075 - 0.3) * 26 +
      Math.sin(x * 0.019 - z * 0.014) * 9;
    const groundY = Math.max(-0.1, ramp * ramp * (14 + hill));

    const scale = 0.85 + rand() * 0.85;
    dummy.position.set(x, groundY + 1.8 * scale, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    treeTrunks.push(dummy.matrix.clone());

    dummy.position.set(x, groundY + 5.2 * scale, z);
    dummy.scale.set(scale * 1.15, scale * 1.45, scale * 1.15);
    dummy.updateMatrix();
    treeCanopies.push(dummy.matrix.clone());
  }

  // Tyre barrier stacks at high-curvature corners
  const tyreStacks: THREE.Matrix4[] = [];
  for (let i = 0; i < track.samples.length; i += 4) {
    const sp = track.samples[i];
    if (Math.abs(sp.curvature) > 0.0065) {
      const side = sp.curvature > 0 ? -1 : 1;
      const dist = sp.barrierHalf - 0.7;
      dummy.position.set(sp.x + sp.nx * side * dist, 0.42, sp.z + sp.nz * side * dist);
      dummy.rotation.set(0, Math.atan2(sp.tx, sp.tz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tyreStacks.push(dummy.matrix.clone());
    }
  }

  // Trackside marshal/light posts spaced cleanly around the perimeter
  const lightPosts: THREE.Matrix4[] = [];
  for (let i = 0; i < track.samples.length; i += 10) {
    const sp = track.samples[i];
    const dist = sp.barrierHalf + 1.5;
    dummy.position.set(sp.x + sp.nx * dist, 3.2, sp.z + sp.nz * dist);
    dummy.rotation.set(0, Math.atan2(sp.tx, sp.tz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lightPosts.push(dummy.matrix.clone());
  }

  // Braking distance boards before major turns
  const brakeS = [0.15, 0.17, 0.19, 0.43, 0.45, 0.74, 0.76];
  const brakeLabels = ['150', '100', '50', '150', '100', '150', '100'];
  const brakeBoards = brakeS.map((s, idx) => {
    const sp = sampleTrackAt(track, s);
    const dist = sp.barrierHalf - 0.8;
    return {
      pos: [sp.x - sp.nx * dist, 1.35, sp.z - sp.nz * dist] as [number, number, number],
      yaw: Math.atan2(sp.tx, sp.tz),
      labelTex: makeBannerTexture(brakeLabels[idx], '#f1efe8', '#141416', 128, 128),
    };
  });

  return {
    gantryBannerTex,
    treeTrunks,
    treeCanopies,
    tyreStacks,
    lightPosts,
    brakeBoards,
    dispose: () => {
      gantryBannerTex.dispose();
      brakeBoards.forEach((b) => b.labelTex.dispose());
    },
  };
}
