# CarDissect — Asset Acquisition & Licensing Report

Updated: 2026-12-26 (IST)

## Honest Fleet Classification (Current Verified Counts)
- **OEM-authentic CAD:** `0 / 60`
- **Licensed accurate multi-part models:** `0 / 60`
- **Stand-in + Procedural:** `1 / 60` (`porsche-911-gt3-rs-992` — Khronos `CarConcept` CC-BY-4.0 exterior + `9` procedural system GLBs, `298` indexed parts)
- **Educational approximation:** `59 / 60` (dimension-scaled lofted envelope + architecture-conditioned procedural assemblies)

## Local Tooling & Blender Onboarding Status
- **Blender:** **Installed — `Blender 5.3.1`** (`arm64`, build `2026-12-08`, SHA-256 verified from official `download.blender.org`) at `/Applications/Blender.app/Contents/MacOS/Blender`. GLB round-trip validated; see [docs/CAD_ASSET_PIPELINE.md](docs/CAD_ASSET_PIPELINE.md).
- **Installed pipeline tools:** Node.js `v22.24.0`, Python 3, `@gltf-transform/cli`, `@gltf-transform/core`, `meshoptimizer`, `scripts/blender/convert_to_glb.py`, `scripts/blender/generate_test_assembly.py`.
- **Repeatable workflow:** Documented in [docs/CAD_ASSET_PIPELINE.md](docs/CAD_ASSET_PIPELINE.md) and [ASSET_QUALITY_PIPELINE.md](ASSET_QUALITY_PIPELINE.md) (GLB/FBX/OBJ via headless Blender Python script → `meshopt` GLB 2.0; STEP/IGES requires CAD add-on or `occt-import-js`).

## 5 Priority Reference Vehicles — Candidate Evaluation

| Vehicle | Candidate / Source Evaluated | Format & Hierarchy | License & Provenance | Status & Blocker |
|---|---|---|---|---|
| **Porsche 911 GT3 RS (992)** | Khronos `CarConcept` (`public/models/porsche-911-gt3-rs-992/model.glb`) + procedural `20–70.glb` | GLB (`119` shell nodes + `298` procedural system nodes) | `CC-BY-4.0` (stand-in shell, NOT a Porsche) | **Integrated as stand-in.** Community Sketchfab 992 GT3 RS uploads lack verified commercial/redistribution grants (many derive from game rips like CSR2/Forza). |
| **Porsche 911 GT3 RS (992)** | Sketchfab / Polyzon community uploads (e.g., 2019 991.2 *Just A Guy*) | GLB/GLTF (mostly exterior-only, wrong generation) | `CC-BY` (community-uploaded; OEM trade-dress/IP unverified) | **Rejected:** wrong generation (991.2 vs 992) and lacks separated internal Flat-6/PDK/suspension assemblies. |
| **Rimac Nevera** | Sketchfab community uploads (*amogusstrikesback2* C_Two, *bluspycrab*, *tangwang920*) | GLB (~31k tris, exterior-only or prototype) | `CC-BY` listed on Sketchfab; OEM rights/provenance unverified | **Blocked / Not ingested:** C_Two prototype differs from production Nevera; exterior-only meshes lack separated quad-motor/inverter/120 kWh pack internals; trademark/redistribution provenance unverified without written license. |
| **Bugatti Chiron Super Sport** | Sketchfab community uploads (*amogusstrikesback2*, *HINDU01*, *sohyalebret*) | GLB (standard Chiron, low/mid-poly exterior) | `CC-BY` listed on Sketchfab; OEM rights/provenance unverified | **Blocked / Not ingested:** standard Chiron silhouette differs from Super Sport longtail (+25 cm rear); single-shell/exterior-only without W16/Ricardo DCT/cooling hierarchy. |
| **Lamborghini Huracán STO** | Sketchfab community Huracán variants (LP 610-4 Evo, etc.) | GLB (exterior-only; non-STO trim) | `CC-BY` listed on Sketchfab; strict Automobili Lamborghini IP | **Blocked / Not ingested:** no clean `CC0`/`CC-BY` genuine STO model with separated mechanical internals found; unverified game-rip risk. |
| **Aston Martin Vanquish (2025)** | Sketchfab / OEM media portals | None found under `CC0` / `CC-BY` | Proprietary OEM media / restricted | **Blocked:** 2025 model year has no legitimately redistributable multi-part CAD or `CC-BY` GLB available publicly. |

## Why Zero New External Meshes Were Bundled
Per project rules (`ASSET_QUALITY_PIPELINE.md`, `verify.ts` Check 6):
1. Only `CC0`, `CC-BY` with verified authorship/provenance, or original authored assets may enter `public/models/`.
2. Community automotive uploads on Sketchfab/GrabCAD frequently repackage proprietary game meshes (Forza/CSR2/Assetto Corsa) under `CC-BY` tags without holding copyright.
3. None of the candidate exterior meshes contain separated, mechanically authentic engines, transaxles, suspensions, or EV battery packs required for true dissection.

## Path to Upgrade Asset Class Beyond `Educational approximation`
1. **Blender `5.3.1` is ready** (`/Applications/Blender.app/Contents/MacOS/Blender`) for FBX/OBJ/GLB headless optimization once authorized source assets exist.
2. **Acquire written licenses** (manufacturer media/engineering kit or licensed CAD vendors such as TurboSquid/Hum3D/CADNav commercial redistribution agreement, or direct OEM collaboration) for exterior bodies first, pairing them with dedicated procedural internal assemblies (`systems/20–70.glb`).
3. **Never label procedural proxies or community exterior rips as OEM CAD.**
