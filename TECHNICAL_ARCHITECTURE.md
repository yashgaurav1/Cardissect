# CarDissect — Technical Architecture

## Stack
- **Framework:** Next.js `14.2.35` (App Router, strict TypeScript, static export for all 60 `/car/[slug]` and `/car/[slug]/specs` pages)
- **3D Runtime:** Three.js `r170`, `@react-three/fiber` `v8`, `@react-three/drei` `v9`, `@react-three/postprocessing` `v2`, `camera-controls` `v2`, `three-mesh-bvh`, `three-bvh-csg`
- **State:** `zustand` atomic stores (`vehicleStore.ts`, `uiStore.ts`, `simulationStore.ts`), `nuqs` URL sync
- **Validation & Device Detection:** `zod` runtime schema checks, self-hosted `detect-gpu` benchmarks (`public/benchmarks/`)
- **Audio & Physics:** Web Audio synthesizer (`src/audio/synthEngine.ts`, `firingModels.ts`) + deterministic `LongitudinalModel` (`src/simulation/`)
- **Styling:** Tailwind CSS with custom museum tokens (Obsidian, Graphite, Ivory, Stone, Titanium)

## Rendering Architecture
- **Persistent Canvas (`GlobalCanvas.tsx` → `StudioCanvas.tsx`):** Single WebGL context with `frameloop="demand"` (sleeps completely when idle). `DemandRenderController` wakes the loop only on visual/camera/simulation state changes.
- **AgX Tone Mapping & Lighting (`StudioLighting.tsx`):** Procedural `<Environment>` built solely from `<Lightformer>` strips (zero remote HDR fetches). Grounded studio floor shadow is a single-draw-call procedural `CanvasTexture` computed from each vehicle's real length, width, wheelbase, and tracks (disposed cleanly on unmount).
- **Hero vs Fleet Pipelines:**
  - `porsche-911-gt3-rs-992`: dedicated module loading `model.glb` / `model.low.glb` (chosen by `detect-gpu` tier) + 9 lazy system GLBs (`20–70.glb`), merged into `BatchedMesh` with invisible picking proxies on `PICK_ONLY_LAYER`.
  - Other 59 vehicles: `src/vehicles/fleet/` generates deterministic, dimension-driven parts from each JSON record (`fleetBody.ts`, `bodyFace.ts`, `fleetAero.ts`, `fleetPowertrain.ts`, `fleetChassis.ts`, `fleetGeometry.ts`, `cabinGeometry.ts`, `fleetMaterials.ts`), batched into 4 `BatchedMesh` groups (`solid`, `dim`, `tyre`, `tyreDim`) plus separate body/glass/selected meshes.
- **Schematic Engineering Overlays (`src/scene/EngineeringFlows.tsx`):** Lazy animated streamlines (`Airflow`, `Power path`, `Cooling`, `Exhaust`) built from `CatmullRomCurve3` + `TubeGeometry` + `InstancedMesh` beads; renders `null` (0 draw calls) when disabled.

## Dissection & Data Flow
1. **ADS-2026 Hierarchy:** Every part carries a 2-digit system code (`10` Structure … `85` Climate), assembly group, side, explosion vectors (`sys` + `part`), and optional kinematic `motion` role (`crank`, `piston`, `rod`, `cam`, `wheel`).
2. **Visibility & Selection:** `vehicleStore` tracks `dissectionLevel` (`0–4`), `explodeAmount` (`0–1`), `selectedPartId`, `isolatedPartId`, `hiddenPartIds`, and `sectionPlanes`. Hidden parts are excluded from both rendering and raycast hit handling.
3. **Encyclopedia & Connected Navigation:** `src/data/componentEncyclopedia.ts` maps component families to dual `beginner` / `engineering` explanations and ADS-2026 cross-links, resolved dynamically against the active car's actual parts inside `PartInspector.tsx`.
4. **Bundle Hygiene:** Static JSON registry (`src/data/vehicles/*.json`) never leaks into client chunks (`verify.ts` Check 11); `/car/[slug]` stays at **`201 kB`** (≤ `240 kB`).

## Automated Quality Gates (`scripts/verify.ts`)
14 gates enforce: zero `_parked` imports, ≤400 lines per active `src/` file, palette/hex discipline, honest UI copy, no `BoxGeometry`/`CylinderGeometry` in `src/generators` or `src/scene`, GLB size budgets, offline quote verification, anatomy tree integrity, TypeScript, ESLint (`--max-warnings 0`), unit tests (`198/198`), `validate:data` (`60/60`), Next production build (`128/128` pages), font match, zero registry/`manifold-3d`/`private-assets` leakage, and `<= 240 kB` first-load JS.
