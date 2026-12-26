import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { clearDirection, isBlocked } from '../scene/clearSightline';

describe('clearSightline', () => {
  const scene = new THREE.Scene();
  // A wall at x = 1 between a camera on +X and a target at the origin.
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 1), new THREE.MeshBasicMaterial());
  wall.position.set(1, 0, 0);
  scene.add(wall);
  scene.updateMatrixWorld(true);
  const centre = new THREE.Vector3(0, 0, 0);

  it('detects an opaque mesh in the way, ignores see-through and hidden ones', () => {
    assert.strictEqual(isBlocked(scene, new THREE.Vector3(3, 0, 0), centre, 0.1), true);
    (wall.material as THREE.Material).transparent = true;
    assert.strictEqual(isBlocked(scene, new THREE.Vector3(3, 0, 0), centre, 0.1), false);
    (wall.material as THREE.Material).transparent = false;
    wall.visible = false;
    assert.strictEqual(isBlocked(scene, new THREE.Vector3(3, 0, 0), centre, 0.1), false);
    wall.visible = true;
  });

  it('moves the camera off a blocked direction', () => {
    const d = clearDirection(scene, centre, 0.1, 3, new THREE.Vector3(1, 0, 0));
    assert.ok(!isBlocked(scene, centre.clone().addScaledVector(d, 3), centre, 0.1));
    assert.ok(d.y > 0.3, 'expected a raised view');
  });
});
