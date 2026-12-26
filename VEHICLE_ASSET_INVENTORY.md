# CarDissect — Vehicle Asset Inventory

Audited on disk: 2026-12-26.

## 3D Model Assets (`public/models/`)

| Slot | Files | Size | Classification | Notes |
|---|---|---|---|---|
| `car-concept` | `model.glb`, `model.low.glb`, `manifest.json` | `5.0 MB` / `4.0 MB` / `8.7 KB` | Stand-in base shell | Within `12 MB` / `5 MB` budgets |
| `porsche-911-gt3-rs-992` | `model.glb`, `model.low.glb`, `manifest.json`, `anatomy.index.json` | `5.0 MB` / `4.0 MB` / `11 KB` / `170 KB` | Stand-in shell (explicitly labelled) | Paired with procedural system GLBs below |
| `porsche-911-gt3-rs-992/systems/` | `20.glb` (`521K`), `30.glb` (`142K`), `35.glb` (`60K`), `40.glb` (`151K`), `45.glb` (`45K`), `50.glb` (`100K`), `55.glb` (`75K`), `60.glb` (`286K`), `70.glb` (`135K`) | `1.5 MB` total | Procedural mechanical GLBs | Meshopt compressed, lazy loaded on dissection |
| `porsche-911-gt3-rs-992/csg/` | `crankcase.bin` (`579K`), `cylinderHead.bin` (`140K`), `gearboxCasing.bin` (`160K`) | `879 KB` total | Precomputed build-time CSG | Avoids shipping `manifold-3d` to browser |

## Procedural Fleet Coverage
- **59 vehicles** without dedicated GLB slots are synthesized deterministically by `src/vehicles/fleet/` from their published dimensions, layout, engine architecture, bore/stroke, tyres, brakes, and battery specifications.
- All 59 are explicitly marked *"Illustrative, not a model of the real car"* in the UI.
- Coverage check (`dissect-coverage`): `58/60` cars have `0%` listed-only parts; `porsche-911-gt3-rs-992` (`6%`) and `mclaren-f1` (`10%`) meet the `≤10%` target.

## Vehicle Data & Citation Assets
- `src/data/vehicles/*.json`: **60** structured vehicle records validated by Zod (`npm run validate:data`).
- `docs/sources/*.txt`: **12** cached live HTTP 200 official manufacturer source texts supporting **104** verbatim quotes (`verify:sources --static`, `0` failures).
- `public/benchmarks/`: **16** self-hosted `detect-gpu` benchmark JSONs (zero third-party runtime calls).
- `public/brand/` & `public/og/`: Brand monogram SVG + OpenGraph social cards.

## Audio Assets
- **Zero bundled licensed recordings** are committed to `public/`.
- All engine and EV audio is synthesized in real time via Web Audio (`src/audio/synthEngine.ts`, `src/audio/firingModels.ts`), honestly decoupled from manufacturer recordings.
- Local override slot: optional user-supplied audio placed inside gitignored `private-assets/audio/<slug>/` is never committed or deployed (Check 14 enforces zero leakage).

## Missing / Not Present on Disk
- No licensed CC0/CC BY photorealistic exterior GLB scans for the 59 fleet vehicles.
- No OBJ/FBX source models or external HDR environments (lighting uses procedural `<Lightformer>` strips).
