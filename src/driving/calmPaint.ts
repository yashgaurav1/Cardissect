import type * as THREE from 'three';

/** Share of the sky that car paint mirrors on the circuit. At full strength a blue sky turns red paint violet. */
const SKY_ON_PAINT = 0.55;

/**
 * Turns the sky's reflection down on paint only. three.js ignores a material's own reflection strength while it
 * uses the scene's surroundings, so the paint is handed the same picture as its own. Call once a frame.
 */
export function calmPaint(paint: THREE.MeshStandardMaterial, scene: THREE.Scene): void {
  if (paint.envMap !== scene.environment) {
    paint.envMap = scene.environment;
    paint.needsUpdate = true;
  }
  paint.envMapIntensity = scene.environmentIntensity * SKY_ON_PAINT;
}
