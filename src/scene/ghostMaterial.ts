import * as THREE from 'three';

/** Shell and rim colours for a backdrop: an ivory rim vanishes on white, so there the rim darkens toward the paint. */
export function ghostColours(isWhite: boolean, paint = '#5A1C19'): [string, string] {
  if (!isWhite) return ['#8C867B', '#F2EDE4'];
  const c = new THREE.Color(paint);
  const light = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  if (light > 0.16) c.multiplyScalar(0.16 / light); // silver and white cars need a darker line
  c.lerp(new THREE.Color('#3a3733'), 0.3);
  const rim = `#${c.getHexString()}`;
  return [rim, rim];
}

/**
 * X-ray material with a fresnel rim, so silhouettes and shut lines stay readable
 * while the body is see-through. depthWrite is off to avoid sorting flicker.
 * Colours are the muted and text tokens from the design system.
 */
export function createFresnelGhostMaterial(opacity: number, color = '#8C867B', rim = '#F2EDE4'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uRimColor: { value: new THREE.Color(rim) },
      uOpacity: { value: Math.max(0.08, opacity) },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform vec3 uColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        #include <clipping_planes_fragment>
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndotv, 4.2);
        vec3 col = mix(uColor, uRimColor, fresnel);
        gl_FragColor = vec4(col, clamp(fresnel * uOpacity * 0.72 + uOpacity * 0.015, 0.0, 0.22));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide, // Single front-face pass to eliminate double-sided transparency overdraw
    clipping: true,
  });
}
