# Bentley Continental GT Speed — Model Quality Gate

**Vehicle:** Bentley Continental GT Speed — Generation 4 (2025 MY+, Ultra Performance Hybrid)
**Powertrain:** 4.0L V8 Twin-Turbo PHEV (`575 kW` / `1,000 Nm` / `0–100 km/h` in `3.2 s` / `25.9 kWh` battery)
**Source Script:** `assets/blender/scripts/build_bentley_gt_speed.py`
**Blender File:** `assets/blender/vehicles/bentley-continental-gt-speed.blend`
**Exported GLB:** `public/models/bentley-continental-gt-speed/model.glb` (`767.9 KB`, Y-up glTF 2.0, cache key `?v=v3`)
**Asset Tier:** **Tier B — Detailed vehicle-specific educational approximation** (NOT official Bentley CAD)

## Benchmark Render Proof Set (Blender 5.3.1 EEVEE)

Generated into `assets/blender/renders/bentley-continental-gt-speed/`:
- `01_front_34.png` — confirms 4th-gen single oval headlamps + horizontal LED DRL brow, upright matrix grille with 10 proud vertical chrome vanes, long sculpted bonnet, dark smoked greenhouse glazing, painted roof cap seated cleanly on the crown.
- `02_rear_34.png` — confirms wide horizontal oval crimson LED taillights, tucked carbon diffuser with strakes, twin oval chrome exhaust finishers, clean muscular rear haunch.
- `03_side.png` — confirms `4,895 mm` length / `2,851 mm` wheelbase grand-tourer silhouette, beltline chrome daylight opening trim, flush chrome door handle, crisp separation between lower body, dark smoked greenhouse, and painted roof cap.
- `04_wheel_closeup.png` — confirms hollow tyre & rim barrels, 10 exposed machined forged alloy spokes, recessed CSiC brake rotor, high-contrast red monobloc caliper, and zero body-through-rotor clipping.

## Iterative Correction Log (v1 → v5)

| Version | Root Defect Found | Concrete Fix Applied |
|---|---|---|
| v1 (`318 KB`) | Solid rim caps buried spokes; glass buried inside green roof; boxy protruding splitter/skirts | Initial baseline committed at `3f1fe7b` |
| v2 (`437 KB`) | Browser cached old GLB; wrong 3rd-gen twin-round lamps vs 4th-gen hybrid specs | Spec & identity aligned to **2025 MY+ 4th-gen Ultra Performance Hybrid** |
| v3 (`721 KB`) | First Blender EEVEE proof revealed side windows covered by body wall & body clipping through brake rotor | Added wheel-arch lower width pinch + separate dark `Glasshouse` & `RoofCap` |
| v4 (`766 KB`) | `RoofCap` hovered ~4 cm above greenhouse crown; `SideSkirt` floated slightly low | Seated `Glasshouse` deep into beltline (`z=0.88`), lowered `RoofCap` flush, tucked skirts |
| v5 (`768 KB`) | Current production export | Added `?v=v3` versioned URL via `src/data/vehicleAssetManifest.ts` |

## Honest Remaining Limitations

- Procedural station-loft coachwork does not replicate Class-A NURBS door cuts, sculpted bumper intake blades, or genuine interior cabin geometry.
- Remaining Tier A upgrade path requires a properly licensed multi-part automotive model or full manual subdivision sculpt against orthographic blueprints.
