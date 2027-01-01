import type * as THREE from 'three';

/**
 * Years of use, painted over the repeating stones so the road never looks tiled: paler and darker runs, the seam
 * between two paver passes, squares dug up and laid again, and standing water after rain.
 */
export function wearRoad(mat: THREE.MeshStandardMaterial): { wet: { value: number } } {
  const wet = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.wet = wet;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float wet; float roadTar; float roadPool;
        float rh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y); }
        float rf(vec2 p){ return rn(p)*0.55 + rn(p*2.1+7.0)*0.28 + rn(p*4.3+3.0)*0.17; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 m = vMapUv * 4.0; float soft = fwidth(m.y) + 0.004;
          float runs = rf(vec2(m.x * 0.05, m.y * 0.55));
          float stain = rf(m * 0.33 + 31.0);
          diffuseColor.rgb *= 0.78 + 0.30 * runs + 0.18 * stain;
          float seam = (1.0 - smoothstep(0.016, 0.016 + soft, abs(m.y - 0.15 + 0.03 * rn(vec2(m.x * 0.7, 1.0))))) * 0.5;
          // Here and there a square cut out and laid again, sealed round its edge
          vec2 cell = vec2(13.0, 3.1); vec2 id = floor(m / cell); vec2 in_ = (fract(m / cell) - 0.5) * cell;
          vec2 half_ = vec2(1.6 + 3.6 * rh(id + 3.0), 0.7 + 0.6 * rh(id + 9.0));
          vec2 d = abs(in_) - half_; float edge = max(d.x, d.y); float cut = step(0.90, rh(id + 0.5));
          float patch_ = cut * (1.0 - smoothstep(0.0, soft, edge));
          diffuseColor.rgb *= 1.0 - 0.20 * patch_;
          roadTar = max(seam, cut * 0.9 * (1.0 - smoothstep(0.025, 0.025 + soft, abs(edge))));
          diffuseColor.rgb *= 1.0 - 0.5 * roadTar;
          roadPool = wet * smoothstep(0.50, 0.60, rf(m * vec2(0.10, 0.30) + 5.0));
          diffuseColor.rgb *= 1.0 - wet * 0.32 - roadPool * 0.3; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(roughnessFactor, 0.5, roadTar), 0.035, roadPool);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, max(roadPool, roadTar * 0.7)));`);
  };
  return { wet };
}
