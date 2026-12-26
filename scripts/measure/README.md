# Performance & Measurement Probes (`scripts/measure/`)

Automated diagnostic and metrology probes for Car Dissect. These scripts inspect WebGL geometry bounds, raycasting occlusion, render metrics, and route health without guesswork.

## Environment Variables

- `BASE_URL`: Target server URL (default: `http://localhost:3000`).
- `PLAYWRIGHT_CHANNEL`: Browser channel (e.g. `msedge`, `chrome`). Defaults to bundled Chromium.
- `HEADLESS`: `true` (default) or `false` to display the browser window during testing.

## Probe Inventory

### 1. `measure3.ts` (World Bounds & Wheel Extents)
Computes exact per-vertex world-space bounding boxes and centerpoints for the loaded vehicle model and wheel/brake components.
```bash
npx tsx scripts/measure/measure3.ts
```

### 2. `native.ts` (GLB Native Frame Coordinates)
Extracts local unscaled coordinates and parent relationships of authored GLB nodes (doors, hood, interior, seats) relative to the root node.
```bash
npx tsx scripts/measure/native.ts [node1,node2,...]
```

### 3. `ray.ts` (Raycast Occlusion & Penetration)
Casts a ray directly at an object's projected screen coordinates at a given dissection level (0, 1, 2, 3), listing all intersected meshes and material types in hit order.
```bash
npx tsx scripts/measure/ray.ts BodyDoorRColor1 0
```

### 4. `nodes.ts` (Authored GLB Node & Material Inspector)
Inspects the GLB binary buffer directly to list all named meshes, primitives, materials, and groups.
```bash
npx tsx scripts/measure/nodes.ts
```

### 5. `fps.ts` (FPS & Draw Call Metrology)
Measures frame rate over 2.5 second samples under progressive material isolation (baseline, no transmission, no clearcoat, idle rAF loop).
```bash
npx tsx scripts/measure/fps.ts
```

### 6. `interact.ts` (Interactive Regression Scenarios)
Verifies click picking, Escape reset, GPU geometry and texture memory retention across repeated level toggles, and hotkey switching.
```bash
npx tsx scripts/measure/interact.ts
```

### 7. `sweep.ts` (Full Fleet HTTP & Console Sweep)
Performs an automated sweep over all 60 `/car/[slug]` routes plus `/car/no-such-car`, validating 200/404 responses and asserting zero console errors.
```bash
npx tsx scripts/measure/sweep.ts
```
