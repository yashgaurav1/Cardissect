# Blender Production Pipeline

CarDissect uses **Blender 5.3.1** (Apple Silicon macOS native build) as a headless 3D production pipeline for authoring, inspecting, and exporting vehicle GLB assets.

## Environment & Binary

- **Blender Version:** `5.3.1` (build date `2026-12-08`)
- **Executable Path:** `/Applications/Blender.app/Contents/MacOS/Blender`
- **Source Directory:** `assets/blender/`
  - `assets/blender/scripts/` — deterministic Python `bpy`/`bmesh` builders
  - `assets/blender/vehicles/` — editable `.blend` source files
- **Export Directory:** `public/models/<slug>/model.glb`

## Coordinate & Export Convention

| Axis | Blender (`bpy`) | glTF 2.0 (`export_yup=True`) | CarDissect Physics (`stepVehicleDynamics`) |
|---|---|---|---|
| Front | `+Y` | `-Z` | `+Z` (compensated with `yaw + Math.PI`) |
| Rear | `-Y` | `+Z` | `-Z` |
| Up | `+Z` | `+Y` | `+Y` |
| Right | `+X` | `+X` | `+X` |

All vehicle meshes exported from Blender use `export_yup=True`, `export_format='GLB'`, and `export_apply=False` so parented wheel pivots (`WheelFrontL`, `WheelFrontR`, `WheelRearL`, `WheelRearR`) remain independently rotatable around their local axles.

## Benchmark Build: Bentley Continental GT Speed (4th-Gen, 2025 MY+)

- **Script:** `assets/blender/scripts/build_bentley_gt_speed.py`
- **Editable Source:** `assets/blender/vehicles/bentley-continental-gt-speed.blend`
- **Runtime Asset:** `public/models/bentley-continental-gt-speed/model.glb` (`767.9 KB`, versioned `?v=v3` via `src/data/vehicleAssetManifest.ts`)
- **Benchmark Renders:** `assets/blender/renders/bentley-continental-gt-speed/` (`01_front_34.png`, `02_rear_34.png`, `03_side.png`, `04_wheel_closeup.png`)
- **Provenance Classification:** `Tier B — Blender 5.3.1 educational approximation` (**not** official Bentley CAD or licensed factory geometry)

### Rebuild & Render Proof Command

```bash
/Applications/Blender.app/Contents/MacOS/Blender \
  --background \
  --python assets/blender/scripts/build_bentley_gt_speed.py -- --render
```

### Geometry & Hierarchy

- `BodyShell` — Subdivision-modeled (`subsurf=2`) lower grand-tourer body stopping cleanly at beltline (`z=0.96`), with recessed wheel-arch width pinch for zero body-through-rotor clipping.
- `Glasshouse` — dark smoked greenhouse glazing sunk into the beltline (`z=0.88`).
- `RoofCap` — painted roof crown seated flush on the greenhouse.
- `FrontGrilleFrame`, `FrontGrilleMesh`, `GrilleCenterBar`, `GrilleVane*` — upright Bentley matrix grille assembly with 10 proud vertical chrome vanes.
- `FrontSplitter`, `RearDiffuser`, `DiffuserStrake_*`, `SideSkirtL/R`, `SideChromeL/R`, `MirrorL/R`, `ExhaustL/R` — tucked lower aero and trim.
- `HeadlightBezelL/R`, `HeadlightLensL/R`, `HeadlightDRLL/R` — **4th-gen single oval headlamp with horizontal LED DRL brow** (runtime emissive control).
- `TaillightL/R` (+ bezels) — wide horizontal oval crimson LED rear lamps with dynamic brake emissive brightening (`0.65` running -> `3.2` braking).
- `WheelFrontL`, `WheelFrontR`, `WheelRearL`, `WheelRearR` — parented wheel groups containing hollow `_Tyre`, `_Rim` lip, dark inner `_Drum`, 10 exposed `_Spoke*` machined alloy meshes, `_Cap`, brushed CSiC `_Disc`, and red `_Caliper`.

### Runtime Integration

`src/components/drive/DriveVehicleMesh.tsx` routes `slug === 'bentley-continental-gt-speed'` to `BentleyBlenderDriveMesh`, which:
1. Loads `/models/bentley-continental-gt-speed/model.glb` via `useGLTF`.
2. Aligns forward orientation with `s.yaw + Math.PI` and projects suspension `pitchDeg`/`rollDeg` onto the inner body tilt group.
3. Steers and spins front wheel groups (`rotation.order = 'YXZ'`) and spins rear wheel groups from `vehicleDynamics`.
4. Drives headlight and brake-light emissive intensity from live vehicle state.
5. Renders a radial ground contact shadow plane at `y = 0.085` matching the Bentley's footprint (`2.65 m × 5.45 m`).
6. Mounts `<CockpitAssembly />` when the user switches to driver cockpit view.

## Material Mapping Notes

- `Material.use_nodes = True` logs a harmless deprecation warning in Blender 5.3.1; Principled BSDF inputs (`Coat Weight`, `Coat Roughness`, `Emission Color`, `Emission Strength`) export directly to glTF PBR extensions.
- Clearcoat paint (`BentleyPaintBRG`) exports as British Racing Green metallic with clearcoat weight `1.0` and coat roughness `0.025`.
