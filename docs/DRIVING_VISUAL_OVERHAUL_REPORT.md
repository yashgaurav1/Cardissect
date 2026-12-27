# CarDissect — Driving Visual Overhaul Report

## 1. Original Visual Problems (from `docs/DRIVING_VISUAL_AUDIT.md`)
1. **Empty Dark-Void World & Flat Grey Ribbon Track:** `#141517` background/fog over a flat plane with untextured road strip and zero terrain, sky, buildings, or trackside furniture.
2. **No Vehicle Grounding or Contact Shadows:** Vehicles lacked ground contact shadows, directional cast shadows, and tyre-slip feedback.
3. **Cockpit Framing & Hint Overlap:** `Controls` hint box overlapped the lower steering wheel rim in `?cockpit=1` and camera sat slightly right of the steering column.
4. **Disconnected `/multiplayer` UI & Missing Vehicle Previews:** Raw `neutral-*` boxes without `SiteHeader`, `( — )` year fallback, and no visual silhouette previews.
5. **Static `/garage` Grid:** Lacked a showroom spotlight for the selected vehicle.

## 2. Design Decisions
- **Daytime Proving Circuit:** Replaced the dark void with a physically based Preetham `<Sky>`, warm directional sunlight + hemisphere sky/ground fill, atmospheric horizon fog, and `1600×1600 m` displaced rolling hills.
- **Procedural Track & Scenery (`0` external downloads):** Built `512×512` procedural `CanvasTexture` asphalt albedo + bump maps with dual rubbered racing grooves, white edge lines, red-and-white kerbs, Armco guardrails, start/finish timing gantry with live signal lights, pit complex with garages and pit wall, covered grandstand, `150/100/50` braking boards, and instanced perimeter trees, tyre stacks, and light posts.
- **Vehicle Grounding & Tyre Marks:** Added soft radial ground contact shadows (`makeContactShadowTexture`), directional `castShadow`/`receiveShadow`, and an instanced 240-slot tyre skid mark buffer for high-slip cornering/braking.
- **Cockpit & Quality Presets:** Centered `cockpitEye` (`[-0.40, 1.00, -0.42]`), set natural `58°` cockpit FOV, hid redundant `Controls` hint overlay in cockpit mode, and added `High / Balanced / Perf` quality presets in the driving controls.
- **Unified Museum UI:** Added a Showroom Spotlight to `/garage`, unified `/multiplayer` with `SiteHeader` and CarDissect `surface`/`ivory`/`titanium` tokens, fixed `year` mapping (`productionStart`), and added `CarSilhouette` previews on both entry and starting-grid lobby cards.

## 3. Files Changed
- `src/driving/trackMaterials.ts`
- `src/driving/trackScenery.ts` (new)
- `src/driving/vehicleConfig.ts`
- `src/components/drive/CircuitScenery.tsx` (new)
- `src/components/drive/CircuitCanvas.tsx`
- `src/components/drive/DriveVehicleMesh.tsx`
- `src/components/drive/DrivingHud.tsx`
- `src/components/drive/DriveClient.tsx`
- `src/components/drive/MultiplayerClient.tsx`
- `src/components/drive/MultiplayerLobby.tsx`
- `src/app/multiplayer/page.tsx`
- `src/components/GarageCatalogue.tsx`
- `docs/DRIVING_VISUAL_AUDIT.md` (new)
- `docs/DRIVING_VISUAL_OVERHAUL_REPORT.md` (new)

## 4. Assets & Licences
- **External Assets Added:** `0` new external downloads.
- **All Track/Scenery Textures & Geometry:** 100% original procedural Three.js `BufferGeometry` + `CanvasTexture` + `InstancedMesh` authored for CarDissect.
- **Porsche 911 GT3 RS Stand-in Body:** Existing CarConcept GLB (`public/models/porsche-911-gt3-rs-992/model.glb`, CC-BY 4.0).

## 5. Verification, Performance & Bundle Measurements
- **`npm run verify`:** **14/14 gates passed** (`0` TS errors, `0` ESLint warnings, `230/230` unit tests passed, `0` registry leakage in client chunks).
- **Bundle Budget:** `/car/[slug]` First-Load JS remained **`229 kB`** (within `240 kB` limit); `/garage` = `127 kB`; `/drive/[slug]` = `418 kB`; `/multiplayer` = `441 kB`.
- **Browser QA (`http://localhost:3100` + `ws://127.0.0.1:3101`):** `0` console errors and `0` failed requests across `/drive/porsche-911-gt3-rs-992`, `?cockpit=1`, `?mode=race`, `/garage`, `/multiplayer`, and mobile `375×812`.

## 6. Before & After Screenshots
- **Before (`1920×1080`):** `step_1055_shot_1_audit_1920_drive.png`, `step_1055_shot_2_audit_1920_cockpit.png`, `step_1055_shot_3_audit_1920_race.png`, `step_1059_shot_1_audit_1920_garage.png`, `step_1059_shot_3_audit_1920_mp_lobby.png`
- **After (`1920×1080` & `375×812`):** `step_1104_shot_1_after_1920_drive_clean_v2.png`, `step_1079_shot_2_after_1920_cockpit.png`, `step_1079_shot_3_after_1920_race.png`, `step_1083_shot_1_after_1920_garage.png`, `step_1083_shot_2_after_1920_mp_entry.png`, `step_1083_shot_3_after_1920_mp_lobby.png`, `step_1083_shot_4_after_375_drive.png`

## 7. Known Limitations
- Cockpit interior geometry on `porsche-911-gt3-rs-992` uses the CarConcept stand-in interior (`Stand-in interior`) and its static display bezel rather than a live-rendered 3D TFT cluster; live speed/RPM/gear are shown in the compact HUD readout.
- Non-911 fleet vehicles use procedural `Educational approximation` exteriors and `Illustrative cockpit` interiors.
