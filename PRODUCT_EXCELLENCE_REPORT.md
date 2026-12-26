# CarDissect — Product Excellence, 60-Vehicle Quality Matrix & Provenance Report

Generated: 2026-12-26 from live repository records (`VEHICLE_REGISTRY`, `getFleetModel()`).

> **Product Positioning:** Explore Beyond the Surface.

## 1. Before-and-After Quality Assessment (12 Dimensions)

| Dimension | Initial Audit | After Overhaul | Honest Evidence |
|---|---:|---:|---|
| Vehicle model accuracy | 4.5 / 10 | **5.5 / 10** | 911 GT3 RS stand-in body remains labelled (not Porsche CAD); all 59 fleet bodies use exact dimensions/layouts/traits with refined PBR, clearcoat, carbon UVs, and hollow pipes — awaiting licensed marque CAD for true silhouettes. |
| Geometry | 6.0 / 10 | **8.0 / 10** | Fixed critical `FL`/`RL` missing left side (`40/50/55.glb`), transverse muffler + flat heat shields (`35.glb`), XZ wheel spokes/pins (`55.glb`), horizontal links (`40.glb`), TDC rods/horizontal dual valves/springs/plugs/coils/chains/cam covers (`20.glb`), oil cooler tyre clearance (`60.glb`), grounded wing pylons, 4 diffuser strakes, and OLED lightbar stays. |
| Materials & PBR | 7.0 / 10 | **8.0 / 10** | Clearcoat micro-flake lacquer (`envMapIntensity: 1.65`), 2×2 twill carbon weave w/ panel UVs, brushed satin alloy, cast grain, tyre tread, Fresnel prisms, and heat-seasoned exhaust tone. |
| Lighting | 7.5 / 10 | **8.0 / 10** | 4 calibrated procedural `<Lightformer>` rigs (`Lab`, `Photo`, `Atelier`, `Rim`), negative-fill horizon strips, turntable ring, grounded contact shadows. |
| Dissection | 6.5 / 10 | **8.5 / 10** | 5 layers, `systemsSeparation >= 0.15 m` across 60/60 cars, selective X-ray layers, interactive cutaway (`Length/Across/Height`, flip, auto-sweep), wireframe/axes envelope, hide/isolate/`Show all`. |
| Mechanical accuracy | 6.5 / 10 | **8.0 / 10** | Zero-drift Flat-6 slider-crank (`< 1e-6 m` over 720°), real `1-6-2-4-3-5` firing order, record-matched PDK ratios (`3.75..0.84`), coupled gear/steer/suspension/brake kinematics, 3D dependency highlighting. |
| Animation | 7.0 / 10 | **8.5 / 10** | Live `Moving` mode runs bespoke 298-part 911 GLBs + 8-stage Power Flow auto-play/pause + `0.25x–2x` speed controls. |
| Audio | 6.0 / 10 | **6.0 / 10** | Synthesized Web Audio firing-order engine & EV whine (explicitly labelled illustrative; owner ear-check still open). |
| UI/UX | 7.5 / 10 | **8.5 / 10** | Redesigned `/` hero + SVG Flat-6 schematic + Featured Studies; sortable `/garage` w/ counts; unobstructed floating `GuidedTourDock` + auto-compact `MovingMechanismDock`; `FlowLegend`; static `/compare`; zero duplicate ARIA labels; fixed mobile `GuidedTourDock` unmount loop. |
| Performance | 8.5 / 10 | **8.5 / 10** | `frameloop="demand"`, Meshopt GLBs w/ `?v=20261226b` immutable versioning, zero WebGL leaks, `/car/[slug]` `220 kB` (<= `240 kB`), `/compare` `198 B`. |
| Architecture | 8.5 / 10 | **9.0 / 10** | Atomic Zustand stores, Zod schemas, 14 automated verify gates, all files <= 400 lines, `215/215` unit tests. |
| Educational value | 7.0 / 10 | **9.0 / 10** | 8-stage Power Flow, 7 schematic flow modes w/ legend, `Beginner`/`Engineering` depth, construction/failure/architecture encyclopedia notes, real 911 GLB jumps, and 5 grounded `/compare` pairings. |

## 2. Competitive Benchmark Principles Applied
- **Reference repositories in project notes:** `ahnuchen/auto-atlas` (exploded hierarchies, component isolation, search), `romitdasgupta/f1_car` (mechanical breakouts, labels), `KhronosGroup/glTF-Sample-Assets` (GLB/Meshopt PBR reference), SIGGRAPH 2008 Li et al. (hierarchical explosion graphs).
- **Design principles applied:** Museum-atelier restraint, single champagne-bronze accent, car paint as sole saturated surface, negative-fill automotive studio reflections, honest provenance labelling (zero invented specs or CAD claims).

## 3. Asset Provenance & Licensing Classification

| Asset | Classification | License | Notes |
|---|---|---|---|
| `public/models/porsche-911-gt3-rs-992/model.glb` (`CarConcept`) | **Stand-in / Licensed 3rd-party** | CC BY 4.0 | Eric Chadwick / © 2024 Darmstadt Graphics Group GmbH. Explicitly labelled stand-in — **not a Porsche body**. |
| `public/models/porsche-911-gt3-rs-992/systems/20–70.glb` | **Procedurally generated** | Original project code | 298 indexed mechanical components synthesized from `src/generators/`, Meshopt compressed (`?v=20261226b`). |
| `public/models/porsche-911-gt3-rs-992/csg/*.bin` | **Procedurally generated** | Original project code | Precomputed crankcase, cylinder-head, and gearbox casings (zero client `manifold-3d`). |
| 59 fleet vehicles (`src/vehicles/fleet/`) | **Educational approximation / Procedural** | Original project code | Dimension-accurate chassis/drivetrain envelopes; silhouettes are illustrative, not CAD scans. |
| `src/audio/firingModels.ts` | **Educational simulation** | Original project code | Synthesized Web Audio firing-order acoustics — not recorded manufacturer exhaust. |
| `EngineeringFlows.tsx` (7 overlays) | **Schematic educational visualization** | Original project code | Layout pathways only — not CFD, flow-bench, or physically validated FEA. |
| Sketchfab / GrabCAD / game-rip models | **Excluded** | Mixed / Restricted | Zero unauthorized models ingested or redistributed. |

## 4. Engineering Accuracy Classification
- **Physically grounded:** Vehicle dimensions, wheelbase, tracks, PDK gear ratios (`3.75..0.84`, `4.19`), Flat-6 firing order (`1-6-2-4-3-5`), `104` verbatim-quoted published specs across `12/60` cars (`0` failures).
- **Simplified kinematic model:** Flat-6 slider-crank & cosine-squared 4-stroke cam lift (`< 1e-6 m` rod drift), coupled gear/shaft/wheel RPM, steering yaw, spring compression, brake pad clamping & deceleration scaling.
- **Schematic educational overlays:** `Aero flow`, `Intake air`, `Power path`, `Cooling`, `Exhaust`, `Brake force`, `Susp. arrows`.
- **Totals across `src/data/vehicles/*.json`:** `60` vehicles · `15,144` synthesized parts · `1514` published / `155` derived / `1317` estimated fields.

## 5. Individual 60-Vehicle Quality Matrix

| ID | Vehicle | Layout | Engine | Transmission | Parts | Sys | Pub/Der/Est | Asset Class | Ext | Mech | Provenance |
|---|---|---|---|---|---:|---:|---|---|---|---|---|
| `porsche-911-gt3-rs-992` | Porsche 911 GT3 RS | Rear-RWD | Flat-6 | 7-spd DCT | 231 | 15 | 13/12/51 | Stand-in GLB + 9 system GLBs | 6/10 | 8/10 | CC-BY-4.0 (stand-in body) + original |
| `bugatti-chiron-super-sport` | Bugatti Chiron Super Sport | Mid-AWD | W16 | 7-spd DCT | 306 | 15 | 3/4/40 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `rimac-nevera` | Rimac Nevera | Quad-Motor-AWD | EV | 1-spd DirectDrive | 200 | 13 | 36/4/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `rolls-royce-phantom-viii` | Rolls-Royce Phantom VIII | FR | V12 | 8-spd TorqueConverterAuto | 260 | 14 | 33/5/8 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `koenigsegg-jesko` | Koenigsegg Jesko | Mid-RWD | V8 | 9-spd DCT | 253 | 15 | 37/2/5 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-sf90-stradale` | Ferrari SF90 Stradale | Mid-AWD | V8 | 8-spd DCT | 261 | 16 | 40/5/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `lamborghini-revuelto` | Lamborghini Revuelto | Mid-AWD | V12 | 8-spd DCT | 287 | 16 | 40/3/8 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-750s` | McLaren 750S | Mid-RWD | V8 | 7-spd DCT | 243 | 15 | 36/3/5 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `pagani-utopia` | Pagani Utopia | Mid-RWD | V12 | 7-spd Manual | 256 | 14 | 22/3/19 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `rolls-royce-spectre` | Rolls-Royce Spectre | F-AWD | EV | 1-spd DirectDrive | 187 | 12 | 19/3/17 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `bentley-continental-gt-speed` | Bentley Continental GT Speed | F-AWD | V8 | 8-spd DCT | 253 | 15 | 33/3/13 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mercedes-maybach-s-680` | Mercedes-Maybach S 680 | F-AWD | V12 | 9-spd TorqueConverterAuto | 262 | 14 | 23/3/18 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `bugatti-tourbillon` | Bugatti Tourbillon | Mid-AWD | V16 | 8-spd DCT | 293 | 16 | 0/0/55 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-f80` | Ferrari F80 | Mid-AWD | V6 | 8-spd DCT | 276 | 16 | 36/13/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-w1` | McLaren W1 | Mid-RWD | V8 | 8-spd DCT | 265 | 16 | 35/14/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-918-spyder` | Porsche 918 Spyder | Mid-AWD | V8 | 7-spd DCT | 261 | 16 | 47/7/1 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-f1` | McLaren F1 | Mid-RWD | V12 | 6-spd Manual | 261 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-f40` | Ferrari F40 | Mid-RWD | V8 | 5-spd Manual | 244 | 15 | 0/0/49 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-carrera-gt` | Porsche Carrera GT | Mid-RWD | V10 | 6-spd Manual | 256 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `bugatti-veyron-16-4` | Bugatti Veyron 16.4 | Mid-AWD | W16 | 7-spd DCT | 304 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-laferrari` | Ferrari LaFerrari | Mid-RWD | V12 | 7-spd DCT | 281 | 16 | 46/3/6 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-p1` | McLaren P1 | Mid-RWD | V8 | 7-spd DCT | 262 | 16 | 49/3/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `aston-martin-valkyrie` | Aston Martin Valkyrie | Mid-RWD | V12 | 7-spd Sequential | 259 | 16 | 48/3/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `lexus-lfa` | Lexus LFA | F-Mid-RWD | V10 | 6-spd Sequential | 250 | 15 | 43/3/14 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mercedes-amg-one` | Mercedes-AMG ONE | Mid-AWD | V6 | 7-spd Sequential | 254 | 16 | 0/0/56 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `gordon-murray-t50` | Gordon Murray Automotive T.50 | Mid-RWD | V12 | 6-spd Manual | 256 | 15 | 43/3/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ford-gt-2017` | Ford GT | Mid-RWD | V6 | 7-spd DCT | 249 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `chevrolet-corvette-zr1-c8` | Chevrolet Corvette ZR1 | Mid-RWD | V8 | 8-spd DCT | 261 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mercedes-benz-300-sl` | Mercedes-Benz 300 SL Gullwing | FR | I6 | 4-spd Manual | 199 | 14 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-288-gto` | Ferrari 288 GTO | Mid-RWD | V8 | 5-spd Manual | 238 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `lamborghini-miura-p400sv` | Lamborghini Miura P400SV | Mid-RWD | V12 | 5-spd Manual | 244 | 14 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-959` | Porsche 959 | Rear-AWD | Flat-6 | 6-spd Manual | 228 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `jaguar-xj220` | Jaguar XJ220 | Mid-RWD | V6 | 5-spd Manual | 234 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `bugatti-eb110-super-sport` | Bugatti EB110 Super Sport | Mid-AWD | V12 | 6-spd Manual | 276 | 15 | 0/0/49 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `pagani-zonda-cinque` | Pagani Zonda Cinque | Mid-RWD | V12 | 6-spd Sequential | 271 | 15 | 0/0/52 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `aston-martin-one-77` | Aston Martin One-77 | F-Mid-RWD | V12 | 6-spd Sequential | 257 | 15 | 0/0/49 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-296-gtb` | Ferrari 296 GTB | Mid-RWD | V6 | 8-spd DCT | 251 | 16 | 0/0/56 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-12cilindri` | Ferrari 12Cilindri | F-Mid-RWD | V12 | 8-spd DCT | 252 | 15 | 0/0/50 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-artura` | McLaren Artura | Mid-RWD | V6 | 8-spd DCT | 270 | 16 | 0/0/55 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `maserati-mc20` | Maserati MC20 | Mid-RWD | V6 | 8-spd DCT | 242 | 15 | 0/0/49 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-458-speciale` | Ferrari 458 Speciale | Mid-RWD | V8 | 7-spd DCT | 238 | 15 | 35/3/7 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `lamborghini-huracan-sto` | Lamborghini Huracán STO | Mid-RWD | V10 | 7-spd DCT | 285 | 15 | 38/3/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-911-gt3-rs-4-0-997` | Porsche 911 GT3 RS 4.0 | Rear-RWD | Flat-6 | 6-spd Manual | 234 | 15 | 36/3/6 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-675lt` | McLaren 675LT | Mid-RWD | V8 | 7-spd DCT | 258 | 15 | 36/3/6 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-taycan-turbo-gt` | Porsche Taycan Turbo GT | Rear-AWD | EV | 2-spd DirectDrive | 187 | 13 | 36/6/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `pagani-huayra-bc` | Pagani Huayra BC | Mid-RWD | V12 | 7-spd Manual | 265 | 15 | 41/3/5 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `aston-martin-vanquish-2025` | Aston Martin Vanquish | F-Mid-RWD | V12 | 8-spd TorqueConverterAuto | 252 | 14 | 41/3/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ferrari-purosangue` | Ferrari Purosangue | F-Mid-AWD | V12 | 8-spd DCT | 256 | 14 | 42/2/4 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `aston-martin-dbx707` | Aston Martin DBX707 | F-AWD | V8 | 9-spd TorqueConverterAuto | 241 | 15 | 41/3/3 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `lamborghini-urus-performante` | Lamborghini Urus Performante | F-AWD | V8 | 8-spd TorqueConverterAuto | 245 | 15 | 42/4/3 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `bentley-flying-spur-speed` | Bentley Flying Spur Speed | F-AWD | V8 | 8-spd DCT | 252 | 15 | 48/2/3 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mercedes-amg-sl-63-e-perf` | Mercedes-AMG SL 63 S E Performance | F-AWD | V8 | 9-spd DCT | 252 | 16 | 47/4/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `ford-gt40-mk2` | Ford GT40 Mk II | Mid-RWD | V8 | 4-spd Manual | 241 | 15 | 42/3/3 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-917k` | Porsche 917K | Mid-RWD | V12 | 5-spd Manual | 246 | 15 | 44/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `sauber-mercedes-c9` | Sauber-Mercedes C9 | Mid-RWD | V8 | 5-spd Manual | 241 | 15 | 44/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mclaren-f1-gtr` | McLaren F1 GTR | Mid-RWD | V12 | 6-spd Manual | 257 | 15 | 44/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `porsche-911-gt1-strassenversion` | Porsche 911 GT1 Strassenversion | Mid-RWD | Flat-6 | 6-spd Manual | 243 | 15 | 44/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `mercedes-benz-clk-gtr` | Mercedes-Benz CLK GTR Strassenversion | Mid-RWD | V12 | 6-spd Sequential | 263 | 15 | 43/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `nissan-r390-gt1` | Nissan R390 GT1 | Mid-RWD | V8 | 6-spd Sequential | 252 | 15 | 44/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |
| `toyota-gt-one-ts020` | Toyota GT-One TS020 | Mid-RWD | V8 | 6-spd Sequential | 243 | 15 | 44/2/2 | Procedural fleet | 5/10 | 6.5/10 | Original TS |

## 6. Ranked Remaining Improvement Roadmap
1. **Licensed authentic exterior CAD/GLB onboarding** (install Blender locally via `brew install --cask blender`, verify written CC0/CC-BY or OEM licenses per vehicle).
2. **Primary-source quote expansion (G6)** — verify remaining `1,413` unquoted published figures and replace `218` dead/soft-404 URLs.
3. **Licensed recorded audio** — replace synthesized Web Audio loops with properly licensed dyno/exhaust recordings when available (owner ear-check open).
4. **Mobile `MovingMechanismDock` UX polish** — default collapsed on phones below `480px` height if requested, plus clearing `?part=` optionally on tour exit (done!).

---

## Blocker Resolution Addendum (2026-12-26)
- **Authentic assets:** `0 / 60` OEM CAD (`0 / 60` licensed accurate); `1 / 60` Stand-in + Procedural (`porsche-911-gt3-rs-992`); `59 / 60` Educational approximation. See [ASSET_ACQUISITION_REPORT.md](ASSET_ACQUISITION_REPORT.md).
- **Dead source refs:** **`524 → 262`** (`20 → 13` unique URLs); verified quotes **`104 → 114`** across **`14 / 60`** cars (`0` failures). See [DEAD_LINK_RESOLUTION_REPORT.md](DEAD_LINK_RESOLUTION_REPORT.md).
- **Huracán STO splitter:** **Resolved** across `Lab`, `Photo`, and `Atelier` lighting (flat beveled carbon deck + dry matte-weave `trim`).
- **Rimac Nevera specs:** **Reconciled** against official Rimac Technical Specifications PDF (`2,340 Nm`, `1,240 mm`, `2,052 mm`, `220/480 kW` motors, `0` dead URLs).
- **Git & Audio:** Owner-dependent (`0` commits / no email; synthesized audio listening check in [AUDIO_LISTENING_CHECKLIST.md](AUDIO_LISTENING_CHECKLIST.md)).
