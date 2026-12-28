# Automotive Reconstruction Baseline

**Date:** 2026-12-28
**Branch / HEAD:** `main` at `3f1fe7b` (`origin/main`)
**Working Tree:** Clean at start of reconstruction
**Local Blender Binary:** `/Applications/Blender.app/Contents/MacOS/Blender` — **Blender `5.3.1`** (`build date: 2026-12-08`, hash `6dba84d904e6`, Apple Silicon macOS)

## Reconciled Source-of-Truth Findings

1. **Blender Status:** Stale documentation claiming Blender is not installed is superseded. Blender `5.3.1` is installed locally and executes headless Python (`bpy`/`bmesh`) glTF exports cleanly.
2. **Existing Bentley Integration (`3f1fe7b`):**
   - `assets/blender/scripts/build_bentley_gt_speed.py` -> `assets/blender/vehicles/bentley-continental-gt-speed.blend` -> `public/models/bentley-continental-gt-speed/model.glb` (`437.2 KB`, Y-up glTF 2.0).
   - Wired **only** into `src/components/drive/DriveVehicleMesh.tsx` (`BentleyBlenderDriveMesh`).
   - **Not** yet surfaced via a canonical asset manifest shared with `/garage` or `/car/[slug]`.
3. **Bentley Identity & Spec Discrepancy (Phase 1 Finding):**
   - `src/data/vehicles/bentley-continental-gt-speed.json` mixes `productionStart: 2024` with **4th-Generation Ultra Performance Hybrid** specs (`4.0L V8 Twin-Turbo + e-Motor`, `575 kW`, `1,000 Nm`, `3.2 s 0–100 km/h`, `25.9 kWh` battery, `2,459 kg` curb weight, `4,895 mm` length).
   - **2024 model-year brochure** covers the outgoing 3rd-gen `6.0L W12` (`485 kW`, `900 Nm`, `3.6 s`, twin round headlamps).
   - **2025/2026 4th-gen Continental GT Speed** uses the `4.0L V8 PHEV` (`575 kW`, `1,000 Nm`, `3.2 s`) and features Bentley's **new single oval headlamp with horizontal LED brow**, replacing the twin-round design.
   - **Decision:** Align the record, Blender geometry, and Garage metadata on the **4th-Generation Continental GT Speed (2025, Ultra Performance Hybrid)**.
4. **Garage vs Drive Mode Disconnect:**
   - `/garage` currently presents all 60 cars as `CarSilhouette` side profiles and conflates Drive Readiness with 3D model fidelity.
   - **Decision:** Introduce `src/data/vehicleAssetManifest.ts` as the single source of truth for `assetTier` (`A` / `B` / `C`), `modelPath`, `version` (cache-buster), `provenance`, and `wheelAnchors`, exposed separately from driving readiness across both Garage and Drive Mode.
5. **Known 3D Defects in `3f1fe7b` Bentley GLB:**
   - Wrong generation headlamp style (twin round lamps instead of 4th-gen single oval + horizontal eyebrow DRL).
   - Browser inspection reported dark domed wheel appearance, muted salmon taillight shading, faint front/rear glass contrast, and boxy lower aero slabs.
   - Missing Blender Cycles/EEVEE orthographic & clay benchmark render gate before browser integration.
