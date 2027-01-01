export interface RawAnchor {
  id: string;
  title: string;
  category?: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  selected?: boolean;
  featured?: boolean;
}

export interface ViewportBounds {
  width: number;
  height: number;
  drawerOpen?: boolean;
  drawerWidth?: number;
  inspectorOpen?: boolean;
  inspectorWidth?: number;
  topMargin?: number;
  bottomMargin?: number;
  sidePadding?: number;
  maxLabels?: number;
}

export interface PlacedLabel {
  id: string;
  title: string;
  side: 'left' | 'right';
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  leaderStartX: number;
  leaderStartY: number;
  selected?: boolean;
  featured?: boolean;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boxesIntersect(a: Box, b: Box): boolean {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

/**
 * Places callout labels in two non-overlapping margin columns (left and right of car silhouette).
 * Resolves vertical collisions with >= 28px separation and clamps strictly within visible viewport bounds.
 */
export function computeCalloutLayout(
  anchors: RawAnchor[],
  bounds: ViewportBounds
): PlacedLabel[] {
  const {
    width,
    height,
    drawerOpen = false,
    drawerWidth = 320,
    inspectorOpen = false,
    inspectorWidth = 360,
    topMargin = 70,
    bottomMargin = 80,
    sidePadding = 24,
    maxLabels = 8,
  } = bounds;

  // Viewport exclusion boundaries: reserve margin for bottom-left notice box on left column
  const leftBound = drawerOpen ? drawerWidth + sidePadding : sidePadding;
  const rightBound = inspectorOpen ? width - (inspectorWidth + sidePadding) : width - sidePadding;
  const topBound = topMargin;
  const bottomBound = height - bottomMargin;
  // Bottom-left notice box takes up to 520px width and bottom 150px height
  const leftColBottomBound = height - Math.max(bottomMargin, 170);

  // Filter valid, visible anchors on screen
  const validAnchors = anchors.filter(
    (a) => a.visible && a.screenX >= 0 && a.screenX <= width && a.screenY >= 0 && a.screenY <= height
  );

  if (validAnchors.length === 0) return [];

  // Limit to maxLabels
  const activeAnchors = validAnchors.slice(0, maxLabels);

  // Determine car center in screen space
  let minAx = Infinity;
  let maxAx = -Infinity;
  for (const a of activeAnchors) {
    if (a.screenX < minAx) minAx = a.screenX;
    if (a.screenX > maxAx) maxAx = a.screenX;
  }
  // With many labels, split at the middle anchor so neither column overflows.
  const xs = activeAnchors.map((a) => a.screenX).sort((p, q) => p - q);
  const carCenterX = xs.length > 8 ? xs[Math.ceil(xs.length / 2) - 1] : minAx < maxAx ? (minAx + maxAx) / 2 : (leftBound + rightBound) / 2;

  // Partition into two margin columns
  const leftItems: RawAnchor[] = [];
  const rightItems: RawAnchor[] = [];

  for (const a of activeAnchors) {
    if (a.screenX <= carCenterX) {
      leftItems.push(a);
    } else {
      rightItems.push(a);
    }
  }

  // If one side is empty and we have at least 2 items, balance them evenly
  if (leftItems.length === 0 && rightItems.length > 1) {
    leftItems.push(...rightItems.splice(0, Math.floor(rightItems.length / 2)));
  } else if (rightItems.length === 0 && leftItems.length > 1) {
    rightItems.push(...leftItems.splice(0, Math.floor(leftItems.length / 2)));
  }

  const labelHeight = 22;
  const minSpacing = 28; // Required >= 28px vertical spacing
  const availableWidth = Math.max(120, rightBound - leftBound);
  const colWidth = Math.min(240, Math.max(130, Math.floor(availableWidth * 0.22)));
  // Each label is as wide as its own words (13px text), so it hugs the margin and stays off the car.
  const widthOf = (title: string) => Math.min(colWidth, Math.ceil(title.length * 7.2) + 12);

  const placed: PlacedLabel[] = [];

  const layoutColumn = (items: RawAnchor[], side: 'left' | 'right') => {
    if (items.length === 0) return;

    const colBottomBound = side === 'left' ? leftColBottomBound : bottomBound;

    // Sort ascending by anchor screenY
    items.sort((a, b) => a.screenY - b.screenY);

    const n = items.length;
    const yPositions: number[] = new Array(n);

    // Initial desired Y centered around anchor Y
    for (let i = 0; i < n; i++) {
      yPositions[i] = items[i].screenY - labelHeight / 2;
    }

    // Downward forward pass
    yPositions[0] = Math.max(topBound, yPositions[0]);
    for (let i = 1; i < n; i++) {
      yPositions[i] = Math.max(yPositions[i], yPositions[i - 1] + minSpacing);
    }

    // Upward backward pass if bottom edge overflows colBottomBound
    if (yPositions[n - 1] + labelHeight > colBottomBound) {
      yPositions[n - 1] = colBottomBound - labelHeight;
      for (let i = n - 2; i >= 0; i--) {
        yPositions[i] = Math.min(yPositions[i], yPositions[i + 1] - minSpacing);
      }
    }

    // Final compression if total height span exceeds available vertical height
    const totalSpan = (n - 1) * minSpacing + labelHeight;
    const availableH = colBottomBound - topBound;
    if (totalSpan > availableH && n > 1) {
      const compressedSpacing = (availableH - labelHeight) / (n - 1);
      for (let i = 0; i < n; i++) {
        yPositions[i] = topBound + i * compressedSpacing;
      }
    } else if (yPositions[0] < topBound) {
      yPositions[0] = topBound;
      for (let i = 1; i < n; i++) {
        yPositions[i] = Math.max(yPositions[i], yPositions[i - 1] + minSpacing);
      }
    }

    for (let i = 0; i < n; i++) {
      const item = items[i];
      const y = Math.round(yPositions[i]);
      const w = widthOf(item.title);
      const colLeft = side === 'left' ? leftBound : rightBound - w;
      const leaderStartX = side === 'left' ? colLeft + w + 6 : colLeft - 6;
      placed.push({
        id: item.id,
        title: item.title,
        side,
        anchorX: Math.round(item.screenX),
        anchorY: Math.round(item.screenY),
        x: Math.round(colLeft),
        y,
        width: w,
        height: labelHeight,
        leaderStartX: Math.round(leaderStartX),
        leaderStartY: Math.round(y + labelHeight / 2),
        selected: item.selected,
        featured: item.featured,
      });
    }
  };

  layoutColumn(leftItems, 'left');
  layoutColumn(rightItems, 'right');

  return placed;
}
