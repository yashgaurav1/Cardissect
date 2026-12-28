# Porsche 911 GT3 RS (992) — Wheel & PCCB Brake Reconstruction Report

**Branch:** `rebuild/cinematic-showroom`
**Date:** 2026-12-28
**Blender Version:** `5.3.1` (`/Applications/Blender.app/Contents/MacOS/Blender`, Apple Silicon macOS)
**Builder Script:** `blender/scripts/build_992_wheels_brakes.py`
**Master Source:** `blender/sources/992_wheels_brakes.blend`
**Exterior Classification:** Temporary `CC BY 4.0` CarConcept stand-in (`public/models/porsche-911-gt3-rs-992/model.low.glb`) — **not** Porsche CAD.

## Exported Runtime Assets

| System | Path | Size | Version | Scope |
|---|---|---:|---|---|
| **50 · Braking System** | `public/models/porsche-911-gt3-rs-992/systems/50.glb` | `743.7 KB` | `20261228b` | 408/380 mm floating two-piece PCCB rotors (hat, 10 floating bobbins, 12×3 cross-drilled rows on both faces), 6-piston/4-piston bevelled monobloc Guards Red calipers (seated bridge bolts & bleed nipples), curved brake pads, braided stainless hoses, preserved master/booster/reservoir/ABS/hall-sensor nodes |
| **55 · Wheels & Tyres** | `public/models/porsche-911-gt3-rs-992/systems/55.glb` | `463.9 KB` | `20261228b` | 20"/21" forged magnesium center-lock wheels (stepped barrel lip, concave hub pocket, continuous organic **7-pair split-Y forged spokes**, valve stem), **12-flute anodized red center-lock nut**, **5 steel drive pins**, contoured Cup 2R tyres with **4 deep 3D circumferential tread grooves** |

## Wheelbase Compatibility Finding (`Outside` vs `Body off`–`Moving`)

Attempted replacing the stand-in `model.low.glb` wheels at `Outside` (`level 0`), and browser QA immediately caught a **`482 mm` physical wheelbase mismatch** between the temporary `CarConcept` stand-in body and the real Porsche 911 GT3 RS (992) mechanical anatomy:

- **CarConcept stand-in (`model.low.glb`):** `2,939 mm` wheelbase (`z = -1.469` to `+1.470`), `±1.025 m` track.
- **Real 911 GT3 RS (992) mechanicals (`50.glb`, `55.glb`, `40.glb`):** `2,457 mm` wheelbase (`z = -1.437` to `+1.020`), `±0.815 m` track.

**Engineering Decision:** Kept `model.low.glb`'s own fitted stand-in wheels visible **only** on `Outside` (`level 0`) so there is no empty rear wheel arch, and mounted our hero Blender `50.glb` & `55.glb` assemblies from **`Body off` (`level >= 1`) through `Moving`** where they align perfectly with the 911's suspension, Flat-6, and PDK. True unification on `Outside` requires replacing the CarConcept stand-in with a licensed `2,457 mm`-wheelbase 992 GT3 RS exterior body.

## Material & Selection Improvements

- **`src/generators/brakes/BatchedBrakes.tsx`:**
  - Porsche Guards Red (`#C41E18`) clearcoat calipers, Satin Forged Magnesium (`#B8B0A2`) rims, Anodized Red (`#A61E18`) center-lock nuts, Ceramic Graphite (`#5A5752`) rotors with `512×512` procedural concentric carbon-ceramic grain + 12×4 perforated dark cooling bores.
  - Tyre batch uses `renderOrder = 2` alongside sharpened fresnel ghost alpha (`src/scene/ghostMaterial.ts` capped at `0.22`) so tyres stay **solid jet-black** in `Body off`.
- **`src/generators/SelectedPart.tsx`:** Preserves every selected part's native material via `nativeLookForPart(partId)` and adds a subtle `BackSide` halo outline (instead of replacing meshes with flat bronze/tan).

## Fixed `50.08` Caliper Engineering Data Bug

- **`src/data/componentEncyclopedia.ts`:** Moved `/caliper/i` ahead of `/piston/i` so `Front Left 6-Piston Aluminum Monobloc Caliper (Red)` (`50.08`) displays brake-caliper principles and links to `Brake rotor`, `Brake pad`, and `Braided brake line` instead of Piston/Connecting rod/Crankshaft.
- **`src/data/encyclopediaDepth.ts`:** Added `/caliper|brake pad|brake line|braided.*line/i` ahead of `/piston|connecting rod|crankshaft/i` so `Construction & material`, `If it fails`, and `Across architectures` all describe PCCB braking hardware.

## Phase 2 — 6-Resolution Responsive Browser QA (`http://localhost:3100`)

All **12/12** route/viewport checks passed with **`0` console errors**, **`0` failed requests**, **`0` header overlaps**, and **`0px` horizontal overflow**:
- `/drive/porsche-911-gt3-rs-992?mode=race` @ `375×812`: **PASS** (`top-44` = `y=176..202px`, `21px` gap below wrapped top controls at `y=155px`, clear of touch buttons at `y=629px`).
- `/car/porsche-911-gt3-rs-992` @ `1920×1080`, `1440×900`, `1366×768`, `1024×768`, `768×1024`, `375×812`: **PASS**.
- `/` @ `1440×900`, `375×812`: **PASS**.
- `/garage` @ `1440×900`, `768×1024`: **PASS**.
- `Sit inside` cockpit @ `1440×900`: **PASS** (windshield wipers hidden).

## Remaining Limitations (Honest)

- Exterior body remains the `CC BY 4.0` CarConcept stand-in until a licensed 992 GT3 RS exterior is selected and approved.
- Cross-drilled PCCB bores use procedural `CanvasTexture` in Three.js rather than bakedCycles normal/AO maps.
- Wheel rim alignment against the CarConcept stand-in wheel arches is visually close but not factory-matched until the real 992 exterior arrives.
- Not pushed or deployed without explicit owner approval.
