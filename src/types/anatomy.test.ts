import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  AnatomyTreeSchema,
  AnatomyNode,
  flattenAnatomyTree,
  findAnatomyNode,
  getAnatomyPath,
  countSelectableParts,
} from './anatomy';

describe('Anatomy Tree Schema & Utilities', () => {
  const sampleTree: AnatomyNode = {
    id: 'car-porsche-911',
    name: 'Porsche 911 GT3 RS',
    systemCode: '00',
    parentId: null,
    kind: 'car',
    geometry: { source: 'none', reason: 'Root car container' },
    explode: { axis: [0, 0, 0], distance: 0, order: 0 },
    visibleFrom: 0,
    fidelity: 'sourced-shape',
    children: [
      {
        id: 'sys-20',
        name: 'Powertrain',
        systemCode: '20',
        parentId: 'car-porsche-911',
        kind: 'system',
        geometry: { source: 'none', reason: 'System group container' },
        explode: { axis: [0, 0, -1], distance: 0.5, order: 1 },
        visibleFrom: 1,
        fidelity: 'illustrative',
        children: [
          {
            id: 'asm-20-valvetrain',
            name: 'Valvetrain Assembly',
            systemCode: '20',
            parentId: 'sys-20',
            kind: 'assembly',
            geometry: { source: 'none', reason: 'Assembly container' },
            explode: { axis: [1, 0, 0], distance: 0.3, order: 2 },
            visibleFrom: 2,
            fidelity: 'illustrative',
            children: [
              {
                id: '20-30-C-intake-valve-1',
                name: 'Intake Valve 1',
                systemCode: '20',
                parentId: 'asm-20-valvetrain',
                kind: 'part',
                geometry: { source: 'generator', generator: 'valve', params: { headDia: 0.041 } },
                explode: { axis: [1, 0.5, 0], distance: 0.15, order: 3 },
                visibleFrom: 3,
                fidelity: 'illustrative',
              },
              {
                id: '20-30-C-exhaust-valve-1',
                name: 'Exhaust Valve 1',
                systemCode: '20',
                parentId: 'asm-20-valvetrain',
                kind: 'part',
                geometry: { source: 'generator', generator: 'valve', params: { headDia: 0.034 } },
                explode: { axis: [-1, 0.5, 0], distance: 0.15, order: 3 },
                visibleFrom: 3,
                fidelity: 'illustrative',
              },
            ],
          },
        ],
      },
    ],
  };

  test('validates valid anatomy tree successfully', () => {
    const parsed = AnatomyTreeSchema.safeParse(sampleTree);
    assert.strictEqual(parsed.success, true);
  });

  test('flattens tree and counts selectable parts correctly', () => {
    const flat = flattenAnatomyTree(sampleTree);
    assert.strictEqual(flat.length, 5);
    assert.strictEqual(countSelectableParts(sampleTree), 2);
  });

  test('finds node by id', () => {
    const node = findAnatomyNode(sampleTree, '20-30-C-intake-valve-1');
    assert.ok(node);
    assert.strictEqual(node?.name, 'Intake Valve 1');
  });

  test('computes hierarchical breadcrumb path from root to part', () => {
    const path = getAnatomyPath(sampleTree, '20-30-C-intake-valve-1');
    assert.strictEqual(path.length, 4);
    assert.strictEqual(path[0].name, 'Porsche 911 GT3 RS');
    assert.strictEqual(path[1].name, 'Powertrain');
    assert.strictEqual(path[2].name, 'Valvetrain Assembly');
    assert.strictEqual(path[3].name, 'Intake Valve 1');
  });

  test('rejects node with invalid system code', () => {
    const invalid = { ...sampleTree, systemCode: 'INVALID' };
    const parsed = AnatomyTreeSchema.safeParse(invalid);
    assert.strictEqual(parsed.success, false);
  });
});
