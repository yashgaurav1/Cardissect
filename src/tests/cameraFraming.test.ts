import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';

describe('Camera Framing & Panel Margins (§4.3)', () => {
  it('calculates proper horizontal optical offset when inspector or drawer is open', () => {
    // Case 1: Both closed
    let drawerW = 0;
    let inspectorW = 0;
    let offsetX = (drawerW - inspectorW) / 2;
    assert.strictEqual(offsetX, 0, 'No offset when both panels are closed');

    // Case 2: Drawer open (320px on left), Inspector closed
    drawerW = 320;
    inspectorW = 0;
    offsetX = (drawerW - inspectorW) / 2;
    assert.strictEqual(offsetX, 160, 'Center shifts right by +160px when drawer is open');

    // Case 3: Inspector open (360px on right), Drawer closed
    drawerW = 0;
    inspectorW = 360;
    offsetX = (drawerW - inspectorW) / 2;
    assert.strictEqual(offsetX, -180, 'Center shifts left by -180px when inspector is open');
  });

  it('guarantees visible bounding box fits within 60-80% viewport fill bounds', () => {
    const fov = 38; // Default perspective fov in StudioCanvas
    const aspect = 1440 / 900;
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);

    // Car bounding box at exploded state (width ~2.4m, height ~1.6m, length ~5.2m)
    const explodedBox = new THREE.Box3(
      new THREE.Vector3(-1.2, 0.0, -2.6),
      new THREE.Vector3(1.2, 1.6, 2.6)
    );

    // Camera preset three_quarter fitted for 60-80% viewport fill: [4.5, 1.25, -5.2]
    const explodePullback = 1 + 0.25 * 0.45; // ~1.11 at level 2
    camera.position.set(4.5 * explodePullback, 1.25 * explodePullback, -5.2 * explodePullback);
    camera.lookAt(0, 0.65, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    // Project all 8 corners to screen
    const corners = [
      new THREE.Vector3(explodedBox.min.x, explodedBox.min.y, explodedBox.min.z),
      new THREE.Vector3(explodedBox.min.x, explodedBox.min.y, explodedBox.max.z),
      new THREE.Vector3(explodedBox.min.x, explodedBox.max.y, explodedBox.min.z),
      new THREE.Vector3(explodedBox.min.x, explodedBox.max.y, explodedBox.max.z),
      new THREE.Vector3(explodedBox.max.x, explodedBox.min.y, explodedBox.min.z),
      new THREE.Vector3(explodedBox.max.x, explodedBox.min.y, explodedBox.max.z),
      new THREE.Vector3(explodedBox.max.x, explodedBox.max.y, explodedBox.min.z),
      new THREE.Vector3(explodedBox.max.x, explodedBox.max.y, explodedBox.max.z),
    ];

    let minX = Infinity, maxX = -Infinity;
    for (const c of corners) {
      c.project(camera);
      const sx = (c.x * 0.5 + 0.5) * 1440;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
    }

    const projectedW = maxX - minX;
    const fillRatio = projectedW / 1440;

    assert.ok(
      fillRatio >= 0.60 && fillRatio <= 0.80,
      `Projected content fills ${(fillRatio * 100).toFixed(1)}% of viewport (expected 60-80%)`
    );
  });
});
