import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  computeCalloutLayout,
  boxesIntersect,
  type RawAnchor,
  type ViewportBounds,
  type Box,
} from '../scene/calloutLayout';

describe('Callout Layout & Non-Overlapping Margin Columns (§4.2)', () => {
  it('handles 12 clustered anchors: no two label boxes intersect and all stay inside viewport', () => {
    // 12 anchors clustered in a tiny 20x20px region near screen center
    const clusterX = 640;
    const clusterY = 400;
    const anchors: RawAnchor[] = Array.from({ length: 12 }, (_, i) => ({
      id: `part-cluster-${i}`,
      title: `Component ${i + 1}`,
      screenX: clusterX + (i % 3) * 5,
      screenY: clusterY + Math.floor(i / 3) * 5,
      visible: true,
    }));

    const bounds: ViewportBounds = {
      width: 1440,
      height: 900,
      drawerOpen: true,
      drawerWidth: 320,
      inspectorOpen: true,
      inspectorWidth: 360,
      topMargin: 70,
      bottomMargin: 80,
      sidePadding: 24,
      maxLabels: 12,
    };

    const leftBound = 320 + 24; // 344
    const rightBound = 1440 - (360 + 24); // 1056
    const topBound = 70;
    const bottomBound = 900 - 80; // 820

    const labels = computeCalloutLayout(anchors, bounds);

    assert.strictEqual(labels.length, 12, 'All 12 anchors must be placed');

    // 1. Verify all label boxes stay strictly within visible viewport bounds
    for (const label of labels) {
      assert.ok(
        label.x >= leftBound,
        `Label ${label.id} left (${label.x}) is outside left bound (${leftBound})`
      );
      assert.ok(
        label.x + label.width <= rightBound,
        `Label ${label.id} right (${label.x + label.width}) is outside right bound (${rightBound})`
      );
      assert.ok(
        label.y >= topBound,
        `Label ${label.id} top (${label.y}) is above top bound (${topBound})`
      );
      assert.ok(
        label.y + label.height <= bottomBound,
        `Label ${label.id} bottom (${label.y + label.height}) is below bottom bound (${bottomBound})`
      );
    }

    // 2. Verify no two label bounding boxes intersect
    for (let i = 0; i < labels.length; i++) {
      const boxA: Box = {
        left: labels[i].x,
        top: labels[i].y,
        right: labels[i].x + labels[i].width,
        bottom: labels[i].y + labels[i].height,
      };

      for (let j = i + 1; j < labels.length; j++) {
        const boxB: Box = {
          left: labels[j].x,
          top: labels[j].y,
          right: labels[j].x + labels[j].width,
          bottom: labels[j].y + labels[j].height,
        };

        const overlap = boxesIntersect(boxA, boxB);
        assert.strictEqual(
          overlap,
          false,
          `Label ${labels[i].id} intersects label ${labels[j].id}: BoxA=[${boxA.left},${boxA.top},${boxA.right},${boxA.bottom}] BoxB=[${boxB.left},${boxB.top},${boxB.right},${boxB.bottom}]`
        );
      }
    }

    // 3. Verify labels in the same column maintain vertical spacing >= 28px
    const leftCol = labels.filter((l) => l.side === 'left').sort((a, b) => a.y - b.y);
    const rightCol = labels.filter((l) => l.side === 'right').sort((a, b) => a.y - b.y);

    for (let i = 1; i < leftCol.length; i++) {
      const dy = leftCol[i].y - leftCol[i - 1].y;
      assert.ok(
        dy >= 28,
        `Left column labels ${leftCol[i - 1].id} and ${leftCol[i].id} have vertical spacing ${dy} < 28px`
      );
    }

    for (let i = 1; i < rightCol.length; i++) {
      const dy = rightCol[i].y - rightCol[i - 1].y;
      assert.ok(
        dy >= 28,
        `Right column labels ${rightCol[i - 1].id} and ${rightCol[i].id} have vertical spacing ${dy} < 28px`
      );
    }
  });

  it('hides anchors that are behind the camera or off-screen', () => {
    const anchors: RawAnchor[] = [
      { id: 'offscreen-left', title: 'Offscreen Left', screenX: -50, screenY: 400, visible: true },
      { id: 'offscreen-top', title: 'Offscreen Top', screenX: 500, screenY: -20, visible: true },
      { id: 'behind-camera', title: 'Behind Camera', screenX: 500, screenY: 400, visible: false },
      { id: 'visible-part', title: 'Engine Block', screenX: 500, screenY: 400, visible: true },
    ];

    const bounds: ViewportBounds = { width: 1440, height: 900 };
    const placed = computeCalloutLayout(anchors, bounds);

    assert.strictEqual(placed.length, 1);
    assert.strictEqual(placed[0].id, 'visible-part');
  });
});
