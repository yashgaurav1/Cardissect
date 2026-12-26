import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import stories from '../vehicles/porsche-911-gt3-rs-992/stories.json';

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function intersects(a: Rect, b: Rect): boolean {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

describe('Callout non-intersection with part projection (2.4)', () => {
  it('radiator callout label in margin column does not intersect projected bounding box of radiator', () => {
    const width = 1440;
    const height = 900;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(5.9, 1.45, -6.7);
    camera.lookAt(0, 0.5, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    // Radiator 3D bounds (from Chassis.tsx: width 0.7, height 0.42, depth 0.06 centered at [0, 0.42, fz - 0.42])
    // With front axle fz ~ 1.25, radZ is around 0.83 to 1.95 depending on layout. Let's test the conservative full front nose volume [X: -0.4 to +0.4, Y: 0.1 to 0.7, Z: 0.8 to 2.2].
    const radBox = new THREE.Box3(
      new THREE.Vector3(-0.4, 0.1, 0.8),
      new THREE.Vector3(0.4, 0.7, 2.2)
    );

    const corners = [
      new THREE.Vector3(radBox.min.x, radBox.min.y, radBox.min.z),
      new THREE.Vector3(radBox.min.x, radBox.min.y, radBox.max.z),
      new THREE.Vector3(radBox.min.x, radBox.max.y, radBox.min.z),
      new THREE.Vector3(radBox.min.x, radBox.max.y, radBox.max.z),
      new THREE.Vector3(radBox.max.x, radBox.min.y, radBox.min.z),
      new THREE.Vector3(radBox.max.x, radBox.min.y, radBox.max.z),
      new THREE.Vector3(radBox.max.x, radBox.max.y, radBox.min.z),
      new THREE.Vector3(radBox.max.x, radBox.max.y, radBox.max.z),
    ];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of corners) {
      c.project(camera);
      const sx = (c.x * 0.5 + 0.5) * width;
      const sy = (-c.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }

    const radScreenRect: Rect = { left: minX, right: maxX, top: minY, bottom: maxY };

    // Radiator anchor
    const radStory = stories.find((s: any) => s.partId === '60-10-C-central-racing-radiator');
    assert.ok(radStory, 'radiator story must exist');
    const anchor = new THREE.Vector3(...(radStory!.anchor as [number, number, number]));
    anchor.project(camera);
    const anchorSx = (anchor.x * 0.5 + 0.5) * width;
    const anchorSy = (-anchor.y * 0.5 + 0.5) * height;

    // Hotspot layout: 6px dot (radius 3) at anchorSx, anchorSy.
    // Leader line is 176px (md:w-44 = 11rem = 176px), plus 12px (left-3) and 12px (mr-3) margin.
    // Label text is "Centre radiator" (~110px width, ~24px height).
    const leaderOffset = 12 + 176 + 12; // 200px
    const labelWidth = 110;
    const labelHeight = 24;

    const labelRect: Rect = {
      left: anchorSx + leaderOffset,
      right: anchorSx + leaderOffset + labelWidth,
      top: anchorSy - labelHeight / 2,
      bottom: anchorSy + labelHeight / 2,
    };

    assert.strictEqual(
      intersects(radScreenRect, labelRect),
      false,
      `Label rect [${labelRect.left.toFixed(0)}, ${labelRect.right.toFixed(0)}] intersects part projection [${radScreenRect.left.toFixed(0)}, ${radScreenRect.right.toFixed(0)}]`
    );
  });
});
