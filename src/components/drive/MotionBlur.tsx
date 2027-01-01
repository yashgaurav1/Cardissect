'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Effect, EffectAttribute } from 'postprocessing';
import type { VehicleDynamicState } from '../../driving/vehicleState';

const CARS = 4;
/** How long the shutter stays open, in seconds. */
const SHUTTER = 0.0095;

const SHADER = `
uniform mat4 nowInverse; uniform mat4 before; uniform mat4 cars[${CARS}]; uniform vec3 half_[${CARS}]; uniform float open;
float far_(float d) { return cameraNear * cameraFar / (cameraFar - d * (cameraFar - cameraNear)); }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  outputColor = inputColor;
  if (open <= 0.0) return;
  vec4 w = nowInverse * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
  w /= w.w;
  // The cars travel with the viewer, so they stay sharp while the road streams past
  for (int i = 0; i < ${CARS}; i++) { vec3 q = abs((cars[i] * w).xyz); if (half_[i].x > 0.0 && all(lessThan(q, half_[i]))) return; }
  vec4 p = before * w;
  vec2 v = (uv - (p.xy / p.w * 0.5 + 0.5)) * open;
  float len = length(v * resolution);
  if (len < 0.7) return;
  v *= min(1.0, 46.0 / len);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  float here = far_(depth);
  vec3 sum = inputColor.rgb; float n = 1.0;
  for (int i = 0; i < 9; i++) {
    vec2 at = uv + v * ((float(i) + 0.5 + jitter) / 9.0 - 0.5);
    if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) continue;
    if (far_(readDepth(at)) < here * 0.72 - 0.4) continue; // nothing nearer may smear into what lies behind it
    sum += min(texture2D(inputBuffer, at).rgb, vec3(6.0)); n += 1.0;
  }
  outputColor.rgb = sum / n;
}`;

class Streaks extends Effect {
  constructor() {
    super('Streaks', SHADER, {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ['nowInverse', new THREE.Uniform(new THREE.Matrix4())], ['before', new THREE.Uniform(new THREE.Matrix4())], ['open', new THREE.Uniform(0)],
        ['cars', new THREE.Uniform(Array.from({ length: CARS }, () => new THREE.Matrix4()))], ['half_', new THREE.Uniform(Array.from({ length: CARS }, () => new THREE.Vector3()))],
      ]),
    });
  }
}

/** Blur as a camera with an open shutter sees it: from the viewer's own movement and the depth of each pixel. */
export function MotionBlur({ cars }: { cars: React.MutableRefObject<VehicleDynamicState>[] }) {
  const made = useMemo(() => ({ effect: new Streaks(), last: new THREE.Matrix4(), place: new THREE.Vector3(), primed: false, body: new THREE.Object3D() }), []);
  useEffect(() => () => made.effect.dispose(), [made]);
  const still = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useFrame(({ camera }, delta) => {
    const u = made.effect.uniforms;
    camera.updateMatrixWorld();
    const now = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const jump = made.place.distanceTo(camera.position) > 12; // a cut to another camera, or a car put back on the road
    u.get('before')!.value.copy(made.last);
    u.get('nowInverse')!.value.copy(now).invert();
    u.get('open')!.value = still || jump || !made.primed ? 0 : Math.min(1, SHUTTER / Math.max(0.004, delta));
    made.last.copy(now);
    made.place.copy(camera.position);
    made.primed = true;
    for (let i = 0; i < CARS; i++) {
      const s = cars[i]?.current;
      const half = u.get('half_')!.value[i] as THREE.Vector3;
      if (!s) { half.set(0, 0, 0); continue; }
      made.body.position.set(s.x, s.y + 0.98, s.z);
      made.body.rotation.set(s.slopeRad, s.yaw + Math.PI, 0, 'YXZ');
      made.body.updateMatrix();
      (u.get('cars')!.value[i] as THREE.Matrix4).copy(made.body.matrix).invert();
      half.set(1.3, 0.95, 3.3); // room for the longest car in the garage
    }
  }, 0.6);
  return <primitive object={made.effect} dispose={null} />;
}
