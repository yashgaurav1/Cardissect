import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { isShown, visibleHits } from '../scene/visibleHits';

describe('visibleHits', () => {
  it('drops hits on hidden meshes and on meshes inside hidden groups', () => {
    const root = new THREE.Group();
    const shown = new THREE.Mesh();
    const hidden = new THREE.Mesh();
    hidden.visible = false;
    const proxyGroup = new THREE.Group();
    proxyGroup.visible = false;
    const proxy = new THREE.Mesh();
    proxyGroup.add(proxy);
    root.add(shown, hidden, proxyGroup);

    const hits = [hidden, proxy, shown].map((object, i) => ({ object, distance: i }));
    assert.deepStrictEqual(visibleHits(hits).map((h) => h.object), [shown]);
    assert.strictEqual(isShown(proxy), false);
    assert.strictEqual(isShown(shown), true);
  });

  it('lets clicks pass through ghost panels to a solid part behind, but keeps the ghost when it is alone', () => {
    const ghostMat = new THREE.MeshBasicMaterial();
    ghostMat.userData.passThrough = true;
    const ghost = new THREE.Mesh(undefined, ghostMat);
    const engine = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial());
    assert.deepStrictEqual(visibleHits([{ object: ghost }, { object: engine }]).map((h) => h.object), [engine]);
    assert.deepStrictEqual(visibleHits([{ object: ghost }]).map((h) => h.object), [ghost]);
  });
});
