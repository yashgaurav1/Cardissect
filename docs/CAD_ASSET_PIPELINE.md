# CarDissect — CAD & Multi-Format Asset Pipeline

Updated: 2026-12-26 (IST)

> **Honest caveat:** Blender enables modelling, format conversion, mesh cleanup, and GLB export. **It does not supply missing manufacturer CAD.** CarDissect retains explicit `Stand-in + Procedural` (`porsche-911-gt3-rs-992`) and `Educational approximation` (`59/60` fleet vehicles) classifications until licensed multi-part assets exist.

## 1. Installed Environment (Verified 2026-12-26)
- **Operating System:** macOS `26.6` (`arm64`, Apple Silicon, `368 GiB` free disk)
- **Blender:** **`Blender 5.3.1`** (build date `2026-12-08`, commit `6dba84d904e6`, Release, native Darwin `arm64`)
  - **Executable:** `/Applications/Blender.app/Contents/MacOS/Blender`
  - **Source:** Official `https://download.blender.org/release/Blender5.3/blender-5.3.1-macos-arm64.dmg` (no Homebrew, no third-party mirrors)
  - **SHA-256 verified:** `06033f8b57a87dc29cd93ad0046cb9b8aabfdcc7f03414bf31d652670da7288f` (exact match against official `blender-5.3.1.sha256`)
  - **Bundled glTF codecs:** Draco (`libbf_intern_draco_bridge.dylib`) and MeshOptimizer (`libbf_intern_meshopt_bridge.dylib`) available natively
- **Other pipeline tools:** Node.js `v22.24.0`, Python 3, `@gltf-transform/cli`, `@gltf-transform/core`, `meshoptimizer`, `scripts/assets/inspect.ts`, `scripts/assets/optimize.ts`, `scripts/asset-audit.ts`, `scripts/precompute-csg.ts`

## 2. Validated End-to-End GLB Round-Trip Test (2026-12-26)
1. **Generate synthetic ADS-2026 test assembly (`scripts/blender/generate_test_assembly.py`):**
   ```bash
   /Applications/Blender.app/Contents/MacOS/Blender --background \
     --python scripts/blender/generate_test_assembly.py -- <out>/raw-test-assembly.glb
   ```
   Result: exported `raw-test-assembly.glb` (`21,580 bytes`, `0.006 s`, `3` meshes, `504` verts, `324` faces).
2. **Import & re-export via repeatable converter (`scripts/blender/convert_to_glb.py`):**
   ```bash
   /Applications/Blender.app/Contents/MacOS/Blender --background \
     --python scripts/blender/convert_to_glb.py -- <out>/raw-test-assembly.glb <out>/converted-test-assembly.glb
   ```
   Result: exported `converted-test-assembly.glb` (`21,580 bytes`, `0.005 s`).
3. **Inspect with CarDissect `@gltf-transform/core` `NodeIO`:**
   - Verified all `4` ADS-2026 nodes preserved: `50-10-FL-test-rotor`, `50-20-FL-test-caliper`, `55-30-FL-test-hub`, `50-00-C-brake-test-assembly`
   - Verified all `3` PBR materials preserved: `CarDissect_CarbonCeramic`, `CarDissect_AnodizedMetal`, `CarDissect_ForgedAlloy`

*(Test GLB kept in conversation scratch directory, never bundled into `public/models/`.)*

## 3. Supported Formats & Repeatable Scripts
| Format | Status | Script / Tool |
|---|---|---|
| **GLB / glTF 2.0** | **Validated end-to-end** | `scripts/blender/convert_to_glb.py` → `scripts/assets/optimize.ts` |
| **FBX / OBJ** | **Supported via Blender 5.3.1** | `scripts/blender/convert_to_glb.py` (uses `import_scene.fbx` / `wm.obj_import`) |
| **STEP / IGES** | Requires add-on or `occt-import-js` | `convert_to_glb.py` exits clearly if add-on absent |

## 4. 8-Stage Asset Workflow
1. Verify license & written attribution **before** placing source files in `assets-src/`.
2. Import via `scripts/blender/convert_to_glb.py` (`--scale`, `--decimate` supported).
3. Enforce metric units (`1 unit = 1 m`), `+Y` up in glTF, forward `-Z`, dimensions matched to `src/data/vehicles/<slug>.json`.
4. Keep body panels, wheels, tyres, brakes, suspension, engine internals, transmission, and cooling cores separated — never merge into one shell.
5. Preserve **ADS-2026** naming (`SS-XX-SIDE-name`) and parent-child hierarchy.
6. Assign PBR semantic roles (`paint`, `glass`, `carbon`, `trim`, `rubber`, `brakeDisc`, `caliper`, `interior`), car paint sole saturated element, textures `<= 2048 px`.
7. Optimize with `scripts/assets/optimize.ts` (`dedup`, `prune`, `weld`, `reorder`, `meshopt`); bump `ANATOMY_VERSION` in `src/generators/anatomyVersion.ts` (1-year `immutable` cache headers).
8. Validate with `npm run validate:anatomy`, `npm run audit:assets`, `npm run verify` (all 14 gates), and desktop (`1440×900`) + mobile (`375×812`) screenshots.
