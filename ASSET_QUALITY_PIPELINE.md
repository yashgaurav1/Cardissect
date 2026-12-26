# CarDissect — Asset Quality Pipeline & Reference Benchmark

Updated: 2026-12-26 after Phase 1 generator fixes (`scripts/build-anatomy.ts` rebuilt all 9 meshopt GLBs). Verify live bytes anytime with `npm run audit:assets`.

## 9-Stage Production Pipeline

```
1. Source Asset  →  2. Licensing Gate  →  3. Geometry Inspection  →  4. Component Hierarchy
→  5. Optimization (dedup/prune/weld/meshopt)  →  6. PBR Materials  →  7. GLB Export
→  8. App Integration (manifest + anatomy index + lazy loaders)  →  9. Browser QA & Perf Check
```

| Stage | Standard & Tooling in CarDissect | Automated / Manual Check |
|---|---|---|
| 1. **Source Asset** | Multi-part manufacturer-authorized CAD, STEP/IGES (`occt-import-js`), FBX/OBJ (Blender headless), CC0/CC-BY GLB (`CarConcept`, `KhronosGroup/glTF-Sample-Assets`), or authored parametric generators (`src/generators/`). | Zero auto-ingestion of unvetted web rips. |
| 2. **Licensing Gate** | Per-asset license recorded inside `manifest.json` / `VEHICLE_ASSET_INVENTORY.md`. Only `CC0`, `CC-BY` (with attribution), or original project assets enter `public/models/`. | Never redistribute Sketchfab/GrabCAD files lacking explicit redistribution rights. |
| 3. **Geometry Inspection** | `scripts/assets/inspect.ts` + `scripts/asset-audit.ts`: verify valid GLB headers, node count, mesh count, triangle density, textures, and bounding-box dimensions against published specs. | Budgets: `model.glb <= 12 MB`, `model.low.glb <= 5 MB`, `systems/*.glb <= 1 MB` each. |
| 4. **Component Hierarchy** | Every selectable node carries a 2-digit ADS-2026 code (`10`–`85`), side code (`C/L/R/FL/FR/RL/RR`), parent ID, centroid, bounding box, and explode axis/distance/order in `anatomy.index.json`. | `npm run validate:anatomy` (`verify.ts` Check 6c) + `src/tests/reference911Geometry.test.ts`. |
| 5. **Optimization** | `scripts/assets/optimize.ts` (`@gltf-transform` + `meshoptimizer`): `dedup()`, `prune()`, `weld()`, `reorder()`, `meshopt()`, plus `simplify(ratio: 0.35)` for `model.low.glb`. Precompute CSG casings via `scripts/precompute-csg.ts` so `manifold-3d` never ships to browsers. | Check 11b enforces zero `manifold-3d` client leakage. |
| 6. **Materials** | Assign semantic material roles (`paint`, `glass`, `carbon`, `trim`, `rubber`, `brakeDisc`, `caliper`, `interior`, `badge`) in `manifest.json`; procedural `Canvas2D` bump maps disposed cleanly on unmount. | Paint remains the sole saturated element. |
| 7. **Export** | Meshopt-compressed GLB 2.0 (`EXT_meshopt_compression`, `KHR_mesh_quantization`); node transforms restored at runtime via `restorePartBases`. | `scripts/asset-audit.ts` verifies extension flags. |
| 8. **Integration** | Register in `src/vehicles/dedicated.ts`, wire lazy `useGLTF.preload` on idle, wire shared `batchedSystemUtils.ts` (X-ray, hide/show, 3D dependency highlighting, wireframe, disposal), connect kinematic animation hooks. | `npm run verify` (all 14 gates) + unit tests. |
| 9. **Browser QA** | Verify `0` console errors, `0` failed requests, interactive picking, exploded separation, cutaway slicing, live Level 4 kinematics, and responsive layout via desktop + mobile browser inspection. | Screenshots inspected visually before recording completion. |

## CAD / Multi-Format Conversion Workflow (Blender + Open-Source Tooling)

**Current host status:** `blender` is **not** installed locally on macOS `arm64`, while Node.js `v22.24.0`, Python 3, `@gltf-transform/cli`, `@gltf-transform/core`, and `meshoptimizer` are installed and operational.

### Recommended Installation (when onboarding authentic CAD/FBX/OBJ assemblies)
```bash
brew install --cask blender
```

### Supported Format Conversion Paths

| Source Format | Conversion Tool | Hierarchy Preservation | Material Reconstruction |
|---|---|---|---|
| **STEP / IGES** (`.stp`, `.igs`) | `occt-import-js` (WASM) or Blender CAD Add-on → glTF 2.0 | Preserves solid body names and assembly tree; rename leaves to ADS-2026 IDs (`SS-XX-SIDE-name`). | Re-assign semantic roles (`paint`, `carbon`, `trim`, `glass`) via `manifest.json`; drop raw CAD display colors. |
| **FBX / OBJ** (`.fbx`, `.obj`) | Headless Blender Python script (`blender --background --python convert.py -- input.fbx out.glb`) | Keep empty parent transforms; apply scale (`bpy.ops.object.transform_apply(scale=True)`) and triangulate modifiers without merging meshes. | Bake Principled BSDF base/roughness/metallic/normal maps (`<= 2048px`); export with `export_yup=True`, `export_apply=True`, `export_draco_mesh_compression_enable=False` (compress downstream with `meshopt` so browsers share one decoder). |
| **GLB / glTF 2.0** | `scripts/assets/optimize.ts` (`@gltf-transform` + `meshoptimizer`) | Preserves exact node hierarchy and names; validates ADS-2026 mapping via `validate:anatomy`. | Keeps original PBR textures where present; maps material names to `MaterialLibrary` roles. |

### Minimal Headless Blender Export Template
```python
import bpy, sys
argv = sys.argv[sys.argv.index("--") + 1:]
src, dst = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
if src.lower().endswith(".fbx"):
    bpy.ops.import_scene.fbx(filepath=src)
elif src.lower().endswith(".obj"):
    bpy.ops.wm.obj_import(filepath=src)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.ops.export_scene.gltf(
    filepath=dst,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_lights=False,
    export_cameras=False,
)
```

### Progressive Loading & Compression Strategy
- **Hero exterior (`model.glb` / `model.low.glb`):** Meshopt-compressed with `KHR_mesh_quantization`; `QualityTier` selects `model.low.glb` (37% triangles) on constrained GPUs.
- **Mechanical systems (`systems/20.glb`–`70.glb`):** Idle-preloaded via `useGLTF.preload` while the user inspects `Outside` so switching to `Body off` opens without a blank frame; wrapped in an isolated `<Suspense>` boundary so lighting never remounts.
- **Batching:** Each system renders as a single `THREE.BatchedMesh` draw call (`20.glb` uses two batches: opaque moving internals + casings that turn translucent at Level 4). `restorePartBases` restores world metres after `quantize()`.

## Measured Asset Inventory — Reference Vehicle (`porsche-911-gt3-rs-992`)

| File | Size (post-Phase 1 rebuild) | Nodes | Role |
|---|---:|---:|---|
| `model.glb` | 5,090 KB | 119 | Exterior stand-in (`CarConcept`, CC-BY-4.0 — **not a Porsche**) |
| `model.low.glb` | 4,087 KB | 119 | Low-tier exterior stand-in (77,958 tris) |
| `systems/20.glb` | 619.6 KB | 156 | 4.0L Flat-6 (exact TDC rods/pistons/pins/rings, horizontal 24 valves/springs/plugs/coils, dual Z-offset valves, sprocket-aligned timing chains, Z-aligned cam covers) |
| `systems/30.glb` | 142.2 KB | 26 | 7-speed PDK dual-clutch transaxle, shafts, 7+R gear sets, PTV diff, halfshafts, CV joints |
| `systems/35.glb` | 59.2 KB | 12 | Titanium headers, horizontal cats & GPFs, transverse muffler, dual centre tailpipes, valves, flat heat shields |
| `systems/40.glb` | 208.3 KB | 31 | Symmetric FL/FR double-wishbone & RL/RR multi-link suspension, horizontal camber/track links, PASM dampers, ARBs, rear-axle steer |
| `systems/45.glb` | 45.5 KB | 8 | Steering rack, EPAS motor, tie rods, column, torque sensor, bellows |
| `systems/50.glb` | 130.9 KB | 28 | Symmetric FL/FR/RL/RR PCCB ceramic rotors (inboard of spokes), 6/4-piston monobloc calipers, pads, hydraulics, arched braided lines, Hall sensors |
| `systems/55.glb` | 137.7 KB | 16 | Symmetric FL/FR/RL/RR forged magnesium wheels (XZ spokes + XZ drive pins), Cup 2R tyres, flush centre-lock nuts |
| `systems/60.glb` | 285.1 KB | 12 | Central racing radiator, CFRP ducts, bumper-bay oil coolers clear of front tyres, twin fans, expansion tank, longitudinal roof fins, water pump |
| `systems/70.glb` | 134.6 KB | 9 | Composite fuel cell aligned to `frontAxleZ: -1.437`, pump, filler neck, sender, evap canister, underfloor lines, filter |
| `csg/*.bin` | 879 KB | 3 | Precomputed `crankcase.bin` (579 KB), `cylinderHead.bin` (140 KB), `gearboxCasing.bin` (160 KB) |

## External Asset Evaluation & Licensing Audit (Porsche 911 GT3 RS 992 Exterior)

| Candidate Source | Content | License | Verification & Decision |
|---|---|---|---|
| **Khronos `CarConcept`** | Multi-part concept car (`213k` tris, `14` PBR textures) | CC-BY-4.0 | **Integrated** as explicitly labelled stand-in exterior shell (`Stand-in model` badge in UI). |
| **Sketchfab community 992 GT3 RS listings** | Various user uploads (`VTX`, `patricars`, aggregators like `polyzon.org`) | Mixed / Unverified | **Not ingested.** Many community uploads derive from game rips (e.g., CSR2 / Forza) or carry trademarked Porsche bodywork without clear commercial/redistribution grants; none can be safely committed to `public/models/` without written provenance and license clearance. |
| **Khronos `GearboxAssy`** | Industrial helical/bevel gearbox CAD export | CC-BY-4.0 | **Rejected** for the 911: generic industrial unit does not match a 7-speed PDK transaxle; `30.glb` better represents the rear-engine transaxle layout. |
| **Khronos `ClearCoatCarPaint`** | Material test sphere (micro-flake clearcoat) | CC0-1.0 | **Used as PBR reference** for `fleetTextures.ts`. |
| **Khronos `ToyCar`** | Stylized toy model | CC0-1.0 | **Rejected**: unsuitable proportions for mechanical dissection. |
| **Porsche AG / GrabCAD CAD** | Official or third-party CAD models | Proprietary / Restricted | **Not used** — zero redistribution license. CarDissect never describes illustrative geometry as official Porsche CAD. |
