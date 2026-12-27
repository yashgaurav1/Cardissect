# CarDissect — Visual Experience Audit (`docs/DRIVING_VISUAL_AUDIT.md`)

**Inspected Routes:** `/garage`, `/drive/porsche-911-gt3-rs-992`, `/drive/porsche-911-gt3-rs-992?cockpit=1`, `/drive/porsche-911-gt3-rs-992?mode=race`, `/multiplayer`  
**Inspected Viewports:** `1920×1080`, `1440×900`, `1366×768`, `375×812`  
**Baseline Verdict:** Functional mechanics and `0` runtime/console errors, but visually unconvincing as a driving and showroom environment.

---

## 1. 20-Dimension Visual Audit

| # | Dimension | Baseline Assessment |
|---|---|---|
| 1 | **Overall visual hierarchy** | Functional HUD corners on desktop, but 3D world lacks focal depth, horizon, and environmental framing. |
| 2 | **Vehicle presentation** | 911 stand-in body has good paint/glass shaders, but floats slightly without a dedicated ground contact shadow; Huracán STO AI car reads as blocky low-detail silhouette from behind. |
| 3 | **Road and track quality** | Flat untextured dark grey ribbon with thin side kerbs; no dashed/edge lane markings, asphalt grain, skid/rubbered racing line, or runoff aprons. |
| 4 | **Environment design** | Empty flat ground plane (`1200×1200`) ending in a stark dark void; zero hills, terrain, trees, pit complex, grandstands, timing gantry, marshal posts, or trackside fencing. |
| 5 | **Lighting** | Flat uniform ambient/directional lighting against a `#141517` background; lacks daytime sky dome, warm directional sun, atmospheric haze, and crisp cast shadows. |
| 6 | **Materials** | Track asphalt and ground are flat single-color `MeshStandardMaterial`s with no procedural canvas normal/roughness/albedo maps. |
| 7 | **Shadows** | No dynamic directional shadow map or soft ground contact shadow plane beneath player/opponent vehicles. |
| 8 | **Reflections** | Environment lightformers are basic rectangles; sky/horizon reflections on bodywork lack a realistic daytime sky + circuit horizon. |
| 9 | **Background scenery** | None — pitch-black void above the horizon line (`#141517`). |
| 10 | **Camera perspective** | Chase camera (`6.2m` behind, `2.15m` up) is stable but static; cockpit camera is offset right of the steering wheel center (`-0.30` vs steering wheel X). |
| 11 | **Vehicle proportions** | 911 stand-in proportions are coherent; fleet AI opponent proportions match wheelbase/width but lack rear diffuser/wing detail at race distance. |
| 12 | **Cockpit presentation** | Looks forward cleanly over wipers/fenders, but sits slightly right-of-center (wheel tucked bottom-left), and the outside world is dark void. |
| 13 | **Dashboard** | Central screen in `model.glb` is completely blank/dark instead of displaying live RPM/gear/speed. |
| 14 | **HUD** | Clean museum typography, but bottom-left `Controls` hint box overlaps the steering wheel in cockpit view, and mobile (`375×812`) touch buttons cover the lower rear bumper. |
| 15 | **Typography** | Cormorant Garamond + Inter + JetBrains Mono is strong on `/garage`, understated in `/drive`, and missing `SiteHeader` on `/multiplayer`. |
| 16 | **Interface spacing** | Clean on `1920/1440/1366`; `/multiplayer` form feels sparse and generic at `1920×1080`. |
| 17 | **Transitions** | Instant route switches; no cockpit-adapted HUD reduction (speed/RPM/gear stays identical in cockpit vs chase). |
| 18 | **Loading states** | `<Suspense>` fallback missing inside `CircuitCanvas` while GLB loads. |
| 19 | **Responsive behaviour** | `0` horizontal overflow on `375×812` across all routes; search placeholder slightly truncates on `375px` `/garage`. |
| 20 | **Visual consistency across experiences** | `/garage` uses CarDissect `surface`/`ivory`/`titanium` museum tokens, whereas `/multiplayer` uses raw `neutral-*` Tailwind grays without `SiteHeader`. |

---

## 2. Five Most Damaging Visual Shortcomings

1. **Empty Dark-Void World & Flat Grey Ribbon Track**
   - **What is wrong:** `CircuitCanvas.tsx` and `trackMaterials.ts` render a pitch-black `#141517` background/fog over a flat `#3c3a35` ground plane with only a plain road strip, flat kerb strip, and low white barrier walls.
   - **Why it looks unconvincing:** Without a daytime sky dome, rolling terrain/hills, procedural asphalt texture + racing line + lane markings, runoff gravel/grass, Armco/tyre barriers, start/finish timing gantry, pit lane/buildings, grandstands, and trees, there is no sense of speed, scale, or motorsport place.
   - **What needs to change:** Build a complete daytime automotive proving circuit (`Sky` / procedural sky dome, sun light with cast shadows, multi-band terrain/hills, textured asphalt with procedural canvas albedo/roughness/bump maps, start/finish gantry, pit garages, grandstands, Armco + tyre barriers, catch fencing, marshal posts, brake markers, and instanced trees).
   - **Files involved:** `src/driving/trackModel.ts`, `src/driving/trackMaterials.ts`, `src/driving/trackScenery.ts` (new), `src/components/drive/CircuitCanvas.tsx`.

2. **No Vehicle Grounding, Contact Shadows, or Road Interaction**
   - **What is wrong:** Vehicles have no ground contact shadow beneath the chassis/wheels and leave no tyre/brake marks or subtle dust when sliding.
   - **Why it looks unconvincing:** Cars appear pasted onto the grey surface rather than physically resting on asphalt under sunlight.
   - **What needs to change:** Add a soft radial ground contact shadow mesh + directional `castShadow`/`receiveShadow` under each car, subtle wheel-slip tyre mark ribbon trail, and speed/slip-gated dust particles.
   - **Files involved:** `src/components/drive/DriveVehicleMesh.tsx`, `src/components/drive/CircuitCanvas.tsx`, `src/components/drive/TrackEffects.tsx` (new).

3. **Off-Center Cockpit Framing & Blank Instrument Screen**
   - **What is wrong:** In `?cockpit=1`, `cockpitEye` (`[-0.30, 1.06, -0.44]`) places the camera right of the steering column, the `Controls` overlay covers the wheel rim, and the center dashboard screen is unlit black.
   - **Why it looks unconvincing:** A real driver sits directly behind the steering wheel (`~-0.36` to `-0.39` X or aligned to `InteriorSteeringWheel` world X), sees live speed/RPM/gear on a glowing instrument cluster, and isn't obscured by keyboard hint text.
   - **What needs to change:** Align `cockpitEye` to the actual driver seat/steering axis, add a crisp live canvas/HTML instrument display synchronized to `VehicleDynamicState` (or unobtrusive cockpit-adapted HUD), and auto-hide redundant chase HUD panels in Cockpit mode.
   - **Files involved:** `src/driving/vehicleConfig.ts`, `src/components/drive/DriveVehicleMesh.tsx`, `src/components/drive/CircuitCanvas.tsx`, `src/components/drive/DrivingHud.tsx`.

4. **Generic SaaS Styling & Missing Vehicle Previews on `/multiplayer`**
   - **What is wrong:** `/multiplayer` omits `SiteHeader`, uses generic `neutral-900` rounded boxes instead of CarDissect `surface`/`ivory`/`titanium` atelier tokens, shows `( — )` in vehicle dropdowns (`year` unmapped from `productionStart`), and displays plain text rows instead of vehicle silhouettes/previews in the lobby.
   - **Why it looks unconvincing:** Feels disconnected from `/garage` and `/car/[slug]`; players cannot visually see the cars in their starting grid.
   - **What needs to change:** Unify `/multiplayer` with `SiteHeader` and museum tokens, fix `year: vehicle?.productionStart ?? vehicle?.year ?? null` in `buildDrivingConfig`, and render `CarSilhouette` previews + spec badges in the lobby and starting grid.
   - **Files involved:** `src/driving/vehicleConfig.ts`, `src/components/drive/MultiplayerClient.tsx`, `src/components/drive/MultiplayerLobby.tsx`, `src/app/multiplayer/page.tsx`.

5. **Static Showroom Presentation in `/garage`**
   - **What is wrong:** While `/garage` cards are clean, there is no highlighted/selected vehicle showcase header, powertrain category tabs, or instant visual spotlight when browsing the 60-car collection.
   - **Why it looks unconvincing:** Reads as a flat catalogue table/grid rather than a flagship automotive showroom.
   - **What needs to change:** Add a featured/selected vehicle spotlight bar in `GarageCatalogue.tsx` with silhouette, key specs (`kW`, `0–100`, layout, readiness), and one-click `Dissect` / `Sit Inside` / `Drive` / `Race` launch buttons, plus quick powertrain pills (`All`, `ICE`, `Hybrid`, `EV`).
   - **Files involved:** `src/components/GarageCatalogue.tsx`, `src/app/garage/page.tsx`.
