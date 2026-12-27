# CarDissect — Visual Reconstruction & Performance Overhaul Report

## 1. Defects Identified (`docs/VISUAL_RECONSTRUCTION_AUDIT.md`)
1. **Header Navigation Overlap (`SiteHeader.tsx`):** Centered `lg:absolute` vehicle title collided with right-hand nav links at `1440×900` and `1366×768` once `Drive` and `Multiplayer` links were added.
2. **Asphalt Lattice Pattern & Crude Scenery (`trackMaterials.ts`, `trackScenery.ts`, `CircuitScenery.tsx`):** Deterministic modulo lattice created a visible square dot grid on the asphalt; trees were single cones; grandstand roof lacked vertical support columns.
3. **Cockpit Camera Offset (`CircuitCanvas.tsx`, `vehicleConfig.ts`):** Right-handed `+X` left/right sign inverted `cockpitEye`, placing the camera on the passenger side, and `ez = -0.48` clipped the driver seat bolster.
4. **Developer-Style Drive HUD (`DrivingHud.tsx`):** Bulky `Controls` box sat over the lower-left cockpit view, and no live FPS readout was visible to verify 60 FPS performance.
5. **Vehicle Viewer Floor (`StudioLighting.tsx`):** `showReflectiveFloor` placeholder rendered `null` instead of a studio plinth/floor disc.

## 2. Changes Implemented
- **Header & Navigation (`src/components/SiteHeader.tsx`):** Replaced `lg:absolute` centering with flex-based centering (`hidden xl:flex flex-1 min-w-0 justify-center px-3`) and tightened nav spacing (`gap-1.5 xl:gap-2.5 text-[13px]`), eliminating all collisions at `1366×768`, `1440×900`, and `1920×1080`.
- **Vehicle Viewer Studio (`src/scene/StudioLighting.tsx`):** Implemented the studio floor disc (`circleGeometry` + `meshStandardMaterial`) for `showReflectiveFloor`.
- **Proving Circuit & Scenery (`src/driving/trackMaterials.ts`, `src/driving/trackScenery.ts`, `src/components/drive/CircuitScenery.tsx`):** Replaced the asphalt modulo lattice with PRNG multi-scale mineral aggregate noise, upgraded trees to instanced broadleaf `icosahedronGeometry` canopies, and added vertical steel support columns under the grandstand canopy.
- **Cockpit & Performance (`src/driving/vehicleConfig.ts`, `src/components/drive/CircuitCanvas.tsx`, `src/components/drive/DrivingHud.tsx`, `src/components/drive/DriveClient.tsx`):** Corrected driver-side `cockpitEye` (`[0.36, 1.09, -0.66]`) to clear the seat bolster, removed per-frame `new THREE.Vector3()` allocations in `DriveCameraController`, throttled HUD sync to `15 Hz` while keeping `120 Hz` physics intact, streamlined the Motorsport HUD, and added a live `FPS` readout.

## 3. Assets & Licences
- **New External Assets:** `0` external downloads.
- **Procedural Assets:** All track textures, terrain, buildings, and foliage are 100% original procedural Three.js / `CanvasTexture` assets authored for CarDissect.
- **Stand-in Body:** Existing CarConcept GLB (`public/models/porsche-911-gt3-rs-992/model.glb`, CC-BY 4.0).

## 4. Measured Performance & Verification
- **`npm run verify`:** **14/14 gates passed** (`230/230` unit tests, `0` TS errors, `0` ESLint warnings, `/car/[slug]` First-Load JS = `229 kB <= 240 kB`, `0` registry leakage).
- **Live Browser FPS (`1920×1080`, `High` preset):** **`60 fps`** measured in-engine while driving at `63 km/h` (`G1`, `7,446 rpm`), with `0` console errors and `0` failed network requests across `1920×1080`, `1440×900`, `1366×768`, and `375×812`.

## 5. Before & After Screenshots
- **Before:** `step_1112_shot_1_recon_before_viewer.png`, `step_1112_shot_2_recon_before_garage.png`, `step_1112_shot_3_recon_before_drive.png`, `step_1112_shot_4_recon_before_cockpit.png`, `step_1117_shot_1_recon_before_1366.png`
- **After:** `step_1125_shot_1_recon_after_viewer_1440.png`, `step_1125_shot_2_recon_after_garage_1440.png`, `step_1125_shot_3_recon_after_viewer_1366.png`, `step_1129_shot_1_recon_after_drive_1920.png`, `step_1129_shot_2_recon_after_cockpit_1920.png`, `step_1129_shot_3_recon_after_drive_375.png`

## 6. Remaining Limitations
- The `CarConcept` stand-in GLB has coplanar door-jamb shutline edges visible under close side grazing light and twin windscreen wipers fixed high on the lower windscreen.
- Replacing the stand-in GLB with an official/licensed Porsche 911 GT3 RS (992) CAD model remains gated on licensing.
