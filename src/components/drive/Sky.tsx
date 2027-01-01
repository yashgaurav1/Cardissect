'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { EnvironmentProfile } from '../../driving/environmentProfiles';

const VERTEX = `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }`;
const FRAGMENT = `
varying vec3 vDir;
uniform vec3 zenith, horizon, glow, sun;
uniform float clouds, disc, time;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){ v+=a*n2(p); p=p*2.03+17.0; a*=0.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 c = mix(horizon, zenith, pow(1.0 - exp(-up * 4.2), 0.9));
  float s = max(dot(d, sun), 0.0);
  c += glow * (0.42 * pow(s, 6.0) + 0.5 * pow(s, 48.0)) * (0.35 + 0.65 * (1.0 - up));
  vec2 q = d.xz / (up + 0.13) * 1.15 + time * 0.004;
  float body = fbm(q + fbm(q * 0.7) * 0.9);
  float cover = smoothstep(0.62 - clouds * 0.24, 0.9 - clouds * 0.2, body) * smoothstep(0.015, 0.16, up);
  float lit = fbm(q + sun.xz * 0.16);
  vec3 cloud = mix(horizon * 0.62 + zenith * 0.25, horizon * 1.18 + glow * 0.34 * pow(s, 2.0), clamp(1.25 - lit * 1.5 + (body - 0.5) * 0.4, 0.0, 1.0));
  c = mix(c, cloud, cover * 0.86);
  c += glow * disc * 14.0 * smoothstep(0.99962, 0.99985, s) * (1.0 - cover);
  if (d.y < 0.0) c = mix(horizon, vec3(0.13, 0.125, 0.1) * (0.5 + horizon), smoothstep(0.0, -0.12, d.y));
  if (disc < 0.5) { // what the paint mirrors also has wooded hills along the horizon and grey road below
    c = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.5); // and its blue is spread thin, as light from a whole sky is
    float way = atan(d.x, d.z);
    float ridge = 0.05 + 0.07 * n2(vec2(way * 2.2 + 9.0, 1.0)) + 0.025 * n2(vec2(way * 19.0, 4.0));
    c = mix(c, mix(vec3(0.05, 0.068, 0.034), horizon, 0.16), smoothstep(ridge + 0.012, ridge - 0.012, d.y) * smoothstep(-0.05, 0.0, d.y));
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Sky, clouds and the glow round the sun. Drawn once more without the sun's disc for the reflections in the paint. */
export function Sky({ profile, disc = true }: { profile: EnvironmentProfile; disc?: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
      uniforms: {
        zenith: { value: new THREE.Vector3(...profile.zenith) }, horizon: { value: new THREE.Vector3(...profile.horizon) },
        glow: { value: new THREE.Vector3(...profile.glow) }, sun: { value: new THREE.Vector3(...profile.sun).normalize() },
        clouds: { value: profile.clouds }, disc: { value: disc ? 1 : 0 }, time: { value: 0 },
      },
    }),
    [profile, disc]
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => { mat.uniforms.time.value = s.clock.elapsedTime; });
  return <mesh ref={mesh} material={mat} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[1, 32, 20]} /></mesh>;
}
