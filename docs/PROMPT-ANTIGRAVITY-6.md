# Task 6: make Car Dissect work properly for every car

Repo: Car Dissect. Starting point: commit `825ad0c` (or later). Read this whole file before writing any code.

This task supersedes the unfinished parts of `docs/PROMPT-ANTIGRAVITY-5.md`. Its rules, and those of tasks 1–4, still apply unless this file changes them.

**What the owner wants, in their words:**
- every car, not only the 911, can be taken apart into every part: "all the modules, engine, all the electronics, everything";
- it must not lag;
- the inspection view has a white background so the parts are easy to see;
- everything is clickable and works.

---

## 0. What is already done (verified 2026-11-21)

Build on these. Do not replace or re-implement them.

| Done | Where | Notes |
|---|---|---|
| The 911 "mega block" was a loading bug, now fixed | `src/generators/batchedPartBases.ts` | `quantize()` moves each part's real size and position onto its glTF node, and the Batched* loaders dropped it, so every part rendered as a 2 m blob at the origin. **Any new BatchedMesh loader must call `restorePartBases`.** |
| Level tabs explode the car | `LEVEL_EXPLODE` in `src/stores/vehicleStore.ts` | Systems = 0.45, Parts = 1.0. There is an explode slider in the bar, and the camera pulls back when exploded (`CameraRig`). |
| White studio backdrop (default) with a Dark toggle | `uiStore.studioBackdrop`, `GlobalCanvas`, `globals.css` `[data-studio='white']` | Owner decision: this overrides the brand kit's dark ground **for the 3D workbench only**. |
| Garage, car records, about and part codes were unclickable | page roots now have `pointer-events-auto` | The root layout sets `pointer-events-none` for the canvas. **Every page root must opt back in** (add a verify gate, §4.12). |
| Every car opens in 3D with an illustrative dissection built from its record | `src/vehicles/fleet/` (types, context, powertrain, chassis, model, geometry, `FleetVehicle.tsx`) | 125–170 parts per car. Record parts are linked to geometry. Specifications are at `/car/<slug>/specs`. Covered by `src/tests/fleetModel.test.ts` for all 60 cars. |
| Esc back to Outside also closes the explode | `WorkbenchView.tsx` | |

`npm run verify` passes every gate at `5adfb55`: 151 tests, lint, typecheck, build, and `/car/[slug]` first load 171 kB.

**"Verify passes" does not mean "works".** Most of what follows is what verify does not catch.

---

## 1. Non-negotiable rules

1. **Evidence or it is not done.**
   - Every item ends with command output pasted verbatim and screenshots you have **opened and looked at**, each with one honest sentence on what is still wrong.
   - A check that fails means "not done", stated first.
   - Never mark something passed that the numbers contradict. Task 3–5 reports did that repeatedly: 1,080 fps, 0 draw calls, a blank canvas marked as passed.
2. **Never loosen a gate, threshold or pass rule** to make something pass. Changing one needs the owner's approval in chat.
3. **Honesty labels.**
   - Fleet geometry is "Illustrative layout from published dimensions; not a model of this car".
   - Positions of electronics, harnesses and sensors are illustrative.
   - No invented numbers, supplier names, materials or masses. "Not published" or a dash is a valid answer.
4. **Licences:** CC0 or CC BY only. Do not buy or download any car model (owner decision 2026-11-20).
5. **Design:** brand kit everywhere except the workbench viewport, which is white by default. One bronze accent under 5%, used only in the interface, never as a part colour. The car paint is the only saturated colour. No glows, no bouncy motion (eased, no overshoot).
6. **Repo hygiene:**
   - Do not push or deploy. Do not delete `src/_parked/` or `src/data/`.
   - One item per commit, with a message that says what changed and how it was verified.
   - Do not leave QA screenshots or metrics uncommitted at the end of an item.
7. **Judge speed only on the production build** (`npm run build && npm start`, or the verify build). The dev server runs React StrictMode and is much slower.

---

## 2. Order of work and stop points

| Phase | Content | Stop and report to the owner after |
|---|---|---|
| A | Make the measuring stick honest and cover all cars (§3) | Yes |
| B | Fix the verified bugs (§4) | Yes |
| C | Fleet performance (§5) | Yes |
| D | Dissection UX for every car (§6) | Yes |
| E | Fleet fidelity (§7), in batches by architecture | After each batch |
| F | Moving level (§8) | Yes |
| G | Data honesty across 60 records (§9) | After each batch of 8 cars |
| H | White studio polish, mobile, accessibility (§10) | Yes |
| I | Final proof and report (§11) | Final |

At each stop:
- paste the verify output, the `dissect-check` output and the per-car metrics table;
- show the screenshots;
- list what is still rough.

Then wait for the owner.

---

## 3. Phase A: the measuring stick (still broken from Task 5)

Verified failures that are still open:

1. **The fps figures are impossible.** `metrics.json` reports 1,063–1,081 fps on Intel UHD.
   - `gl.info.render.frame` counts render calls, not displayed frames, and headless Chromium may run without vsync or on SwiftShader.
   - Fix:
     - count frames in a `useFrame` callback timed with rAF timestamps;
     - run headed;
     - log `WEBGL_debug_renderer_info` and **fail if it is not the real GPU**;
     - **fail as "measurement invalid" if fps exceeds the display refresh rate + 5**.
   - Note: this in-app browser pane throttles rAF to about 5/s when in the background, so never measure there.
2. **Cold start fails:** median 4,238 ms against ≤ 2,500 ms. Profile it in production. Likely causes:
   - all 911 system GLBs loading at Outside;
   - the 318 KB `anatomy.json` statically imported by `WorkbenchView`, `PartsDrawer` and `partStories`;
   - the stand-in GLB size.

   Load systems per level, and fetch the 911 anatomy lazily.
3. **Parts 27/30.** The bonnet, mirror and cage main hoop fail framing and highlight, and `heightRatio` is `undefined`, so the framing measurement itself is broken for GLB parts.
4. **Explode screenshots are not isolated.** The engine and electronics shots were the same frame. Add the checks from Task 5:
   - (a) visible ids in an `explode-<system>` shot all belong to that system;
   - (b) any two explode shots differing perceptually by less than 5% fail;
   - (c) projected bounding boxes of a system's children overlap less than 20% at full explode.
5. **Budgets not measured at all yet:**
   - click latency p95;
   - return from isolated part to whole car ≤ 800 ms;
   - memory after 50 level/explode cycles within 5%;
   - low-end profile (4× CPU throttle) ≥ 30 fps;
   - first-load JS per route.
6. **`dissect-check` only tests the 911. Extend it to every architecture.** Run the full suite on:
   - `porsche-911-gt3-rs-992`;
   - `aston-martin-dbx707` (front V8, AWD, SUV);
   - `bugatti-chiron-super-sport` (W16, mid, AWD);
   - `ferrari-laferrari` (V12 hybrid, mid);
   - `rolls-royce-spectre` (electric, two motors);
   - `lamborghini-miura-p400sv` (transverse V12);
   - `porsche-918-spyder` (hybrid);
   - `mclaren-f1` (centre seat, V12).

   Add a quick smoke mode that loads **all 60** at Outside and Parts and fails on console errors, a blank canvas, NaN positions or more than 150 draw calls.

Output: `docs/qa/dissect/<slug>/` screenshots plus `metrics.json`, and a generated summary table in `docs/FINAL-REPORT.md`.

---

## 4. Phase B: verified bugs (each reproduced 2026-11-21 unless noted)

1. **Shared links lose the selected part and level** (911 and fleet). Opening `/car/<slug>?level=3&part=<id>` loads with no part selected, and the URL is rewritten to `?explode=1`. Causes in `WorkbenchView.tsx`:
   - The URL→store ingest effect runs once (ref-guarded), then the "sync active vehicle" effect's **cleanup calls `selectPart(null)`**. StrictMode's mount → cleanup → mount wipes the selection, and the guarded ingest never re-runs.
   - The store→URL effects run in the same commit with **stale** `dissectionLevel` and `selectedPartId` (0 and null) and write them back to the URL, erasing `level` and `part`.

   Fix:
   - make ingest idempotent and keyed to the slug;
   - skip URL writes until the store reflects the ingested values;
   - only clear the selection when the slug actually changes.

   Add a Playwright test that opens five deep links and checks the selection, level and inspector, in dev **and** production.
2. **Fleet draw calls are 189 at Parts** on the DBX707 (budget 150). Each fleet part is its own mesh. See §5.
3. **Hybrids have no electric parts.** 15 records have both `engine` and `electricDrive`:
   - Valkyrie, Continental GT Speed, Flying Spur Speed, Tourbillon, 296 GTB, F80, LaFerrari, SF90, Revuelto, Artura, P1, W1, AMG ONE, SL 63 E Performance, 918 Spyder.

   The fleet model treats a car as electric only when it has no engine. Add the hybrid system from the record (battery, motors and their positions, inverter, HV harness):
   - motor positions (front axle, P2 between engine and gearbox, rear axle) only where the record text or a cited source says so;
   - otherwise mark them "position illustrative".
4. **Engine orientation.**
   - The fleet model assumes every engine is longitudinal. The Lamborghini Miura P400 SV has a transverse V12.
   - Other records mention "transverse" for the gearbox (McLaren F1, Carrera GT, Pagani and others). Read each record, don't guess.
   - Many records say "transaxle" (gearbox at the rear axle in front-engined cars such as the Vanquish, 12Cilindri, One-77, Purosangue and Maybach S 680). The model currently bolts the gearbox straight behind every front engine.
   - Add per-car overrides (§7.1).
5. **Driver side.** Every fleet car is drawn left-hand drive with the column on the left. The McLaren F1 has a centre seat. Take this from overrides with a source, or label it "driver side illustrative".
6. **Wheel faces.** The rim spoke face sits on the same side (−X) for all four wheels, so on right-side wheels it faces inboard. Mirror it per side.
7. **System codes are inconsistent across records,** so explode grouping and colours are wrong for some parts. Examples found:
   - brakes coded 40, 50 and 65;
   - battery coded 25 and 80;
   - gearbox coded 30 and 45;
   - exhaust coded 25 and 35.

   Normalise every record's `partsTree` to ADS-2026 (`docs/coding-system.md`), and add a verify gate that fails on a part whose name or role contradicts its system code.
8. **Hotspots and callouts are hidden for fleet cars** (they showed the 911's "Centre radiator" on other cars, so they were turned off). Generate callouts from the anatomy (§6.5).
9. **911 isolation dims other parts to dark obsidian (#2C2A26)**, which looks heavy on white. Match the fleet behaviour: other parts become smooth transparent at about 12%, and the selected part is a lighter tone with a subtle emissive.
10. **The contact shadow under fleet cars is a hard grey slab on white.** It is baked once (`frames={1}`), sometimes before the car mounts. Re-bake after the model mounts and when the level changes, and soften the opacity for the white backdrop.
11. **Camera.**
    - Part focus is better but still close; the minimum framing radius is 0.3 m.
    - The explode pull-back is stepped at 0 / 0.5 / 1 to avoid re-aiming while dragging. Replace it with: fit the whole visible assembly's bounding box when the level changes; never move the camera while the slider is being dragged.
    - At the Systems level, clicking a part should frame its **system**, not the single part.
12. **Garage leftovers.**
    - The "Specifications only (0)" filter is now meaningless; remove it.
    - Add a verify gate: every page root under `src/app` renders `pointer-events-auto` (or the page is the workbench).
13. **`lab/model` route is 393 kB first load.** Either budget it or 404 it in production as before.

---

## 5. Phase C: performance for every car

Targets (production build, Intel UHD laptop, **per car** for the 8 cars in §3.6):

| Budget | Limit |
|---|---|
| First car visible, cold | ≤ 2.5 s |
| Idle frames after settle, over 3 s | 0 |
| Orbit fps at Parts, everything shown | ≥ 55 (≥ 30 low-end profile) |
| Moving level fps | ≥ 50 |
| Draw calls, heaviest level | ≤ 150 |
| Triangles | ≤ 1.5 M |
| Click → highlight + inspector, p95 | ≤ 100 ms |
| Level change → settled | ≤ 900 ms |
| Memory after 50 cycles | within 5% |

Work:

1. **Fleet BatchedMesh.**
   - Group fleet parts into one `BatchedMesh` per material (system tone × solid/dim), driving explode and motion through `setMatrixAt`, visibility through `setVisibleAt`, and picking through `batchId` (clip-aware hit test, see `docs/PROMPT-ANTIGRAVITY-4.md` §2).
   - Keep invisible proxies only where camera framing needs them.
   - Target ≤ 40 draw calls per fleet car.
2. **Geometry cost.**
   - Measure `buildShape` time for all parts of the heaviest car (W16) on the main thread.
   - If it exceeds 50 ms, cache geometry per (shape kind + params) and build in a Web Worker or idle callbacks.
   - Dispose everything on unmount, and prove memory is flat with the 50-cycle test.
3. **Tube segment counts.** Lower `TubeGeometry` segments for straight runs, and keep detail only on curves.
4. **911:**
   - Outside loads only the stand-in body;
   - systems stream in by level;
   - the anatomy is fetched lazily;
   - no CSG or tube generation on the main thread at runtime.

---

## 6. Phase D: dissection UX for every car (911 and fleet behave the same)

1. **Levels:** Outside → Body off → Systems → Parts → Moving. Each level animates in 600–800 ms, eased, with no overshoot, staggered 20–40 ms by assembly order. With reduced motion, cut with no stagger.
2. **Click a system to explode only that system.**
   - Clicking a part at the Systems level selects its system: that system goes to its Parts explode, the others stay at Systems and dim, and the camera fits the system.
   - The breadcrumb reads "Car › Engine". The parts list scrolls to the system.
3. **Expose this part.** In the inspector, add "Show this part": move only the parts that block the line of sight to it (simple explosion graph; Li, Agrawala et al., SIGGRAPH 2008).
4. **Isolate:** double-click a part or use the inspector button. Esc steps up one level of the tree: part → assembly → system → car.
5. **Callouts.**
   - At Systems: one label per system in the margin, with leader lines.
   - At Parts: labels for the selected system's assemblies.
   - At most 8 labels, never over the part they name, readable on white and on dark.
   - Generated from the anatomy for fleet cars.
6. **Inspector for fleet parts.** It currently shows "No part-level text yet" and "Illustrative mechanical geometry". Add:
   - **"What it does"**: general engineering function by part type (crankshaft, piston, damper, inverter and so on). Plain language, no numbers, no car-specific claims, labelled "General function". Write these once in `src/vehicles/fleet/partFunctions.ts` and unit-test that every fleet part kind has one.
   - **"Drawn from"**: the record figures that sized this part (for example a piston uses bore and stroke; a disc uses disc diameter and thickness; a tyre uses the tyre size string). Show value, unit, confidence and source link. Figures that used a typical value say so.
   - **Record data** when the part is linked to a record part (already shown).
   - **"Why it matters on this car"** only when a sourced story exists. Never generated.
7. **Parts list:** the same tree, search, system filter, counts of distinct parts and instances, selection kept in sync both ways, keyboard navigable.
8. **Hover:** a lighter tone on the hovered part and a pointer cursor. Hover must not re-render React per part; use material or instance colour.

---

## 7. Phase E: fleet fidelity (from blocks to recognisable components)

Today, engine blocks, gearboxes and control units are rounded boxes, the body is a generic clay envelope, and many parts are simple. Raise every part to clean technical-illustration quality, driven only by record figures or labelled typical values.

**Work in batches by architecture:**
1. V8 front-engine;
2. mid-engine V8/V12;
3. W16/V16;
4. flat-six and I6;
5. electric;
6. hybrids;
7. classics (pre-1990 cars: carburettors, manual gearboxes, drum or solid discs where the record says so).

Screenshots and stop after each batch.

### 7.1 Per-car overrides with sources

`src/vehicles/fleet/overrides/<id>.json` (zod schema) for layout facts the record fields cannot express:
- engine orientation (longitudinal or transverse);
- gearbox position (behind engine, rear transaxle, transverse);
- driver position (left, right, centre);
- hybrid motor positions;
- dry or wet sump;
- suspension type front and rear (double wishbone, pushrod, multilink, strut);
- seat count;
- wing or splitter present.

**Every override value has a `source` URL and an exact `quote`.** Without both, the field is not allowed and the default is labelled illustrative. Verify fails on an override without a quote.

### 7.2 Component upgrades (procedural, lathe, extrusion, tube, build-time CSG only; no box or plain-cylinder primitives)

- **Engine:**
  - block with visible bores per bank and cylinder count;
  - crankshaft with real throws and counterweights per firing order;
  - heads with cam towers;
  - intake runners or trumpets per cylinder;
  - throttle bodies;
  - turbo housings (compressor and turbine scroll) for turbo cars;
  - exhaust headers merging into collectors;
  - dry-sump tank where the override says so;
  - timing chain cover.
- **Transmission:**
  - bellhousing (lathe), ribbed casing and output flange;
  - transaxle placement from overrides;
  - differential housings with a ring gear;
  - CV joints and boots (bellows) on drive shafts.
- **Electric drive:** motor housings with cooling fins, inverter boxes with HV connectors, a battery pack with module rows and a busbar, and the charging port on the correct side if the record states it.
- **Wheels and brakes:**
  - spoke face per side;
  - centre-lock nut where the record text says centre-lock;
  - caliper sized by piston count from the record (`caliperPistons`);
  - ventilated disc vanes.
- **Body envelope:**
  - category-specific profiles (hypercar, GT, SUV, saloon, open roadster);
  - wheel arches cut so the tyres are visible;
  - a separate ghost glasshouse;
  - splitter and wing only when the record's `aerodynamics.activeElements` or an override says so.
  - Never imitate a real car's styling or badges. It stays a neutral envelope.
- **Chassis:**
  - structure follows `structureType`: carbon tub vs aluminium spaceframe vs steel;
  - pushrod or wishbone from overrides;
  - anti-roll bars with drop links;
  - subframes.
- **Electrics:**
  - harness branches to each control unit and light, as tubes with clips;
  - sensors (wheel speed ×4, crank, cam, lambda per bank) labelled illustrative.

**Each part must look like what it is at Parts level from the default camera.** The test is a screenshot a non-engineer can label. Write that sentence for each new component.

---

## 8. Phase F: Moving level

1. True slider-crank for rods: rod angle from the crank angle and real rod length, not "half the piston travel".
2. Valves lift from cam phase (simple lift curve) for at least the selected cylinder bank.
3. Gear pairs and differential turn at ratios from `transmission.gearRatios` and `finalDriveRatio` when published; otherwise label them illustrative.
4. Wheel speed comes from the run's speed and the tyre radius. Steering lock and suspension travel demos run from the dock.
5. Hybrids and EVs: the motor rotor turns at a speed derived from the reduction ratio when published.
6. The run panel and the manual RPM slider work for every car. The RPM range comes from the record redline, or a dash if it is not published.
7. Idle frames are 0 when paused, and fps is ≥ 50 while running (§5).

---

## 9. Phase G: data honesty across the fleet (from Task 5 B-4)

1. **0 of 2,990 figures** have `figureFound: true`. Every "published" label means only "the URL loads".
   - Add a verify gate that reports per car how many figures are quote-checked.
   - Until a figure has its quote, the UI shows **"Source linked, figure not yet checked"** instead of "published".
2. Work car by car, 8 per batch, starting with the 8 test cars.
   - Find the exact sentence on a primary source (manufacturer release, homologation, instrumented test).
   - Store `quote` and `figureFound: true`.
   - If not found, downgrade to estimated with a note, or set `null`.
3. Known suspect: the DBX707 body-in-white mass, 365 kg, labelled published against a model page and unchecked.
4. Expand thin parts trees (most cars have about 16 entries) towards the system list in Task 3:
   - masses `null` unless sourced;
   - no supplier names or materials without a source.
5. Normalise system codes (§4.7).

---

## 10. Phase H: white studio polish, mobile, accessibility

1. **Lighting for white.**
   - Re-tune the key, fill and rim lights and the environment so parts have form without harsh black faces.
   - Soft contact shadow; a subtle ground line, not a grey slab.
   - Check both backdrops.
2. **Workbench chrome.** The header, bars, breadcrumb and panels are dark boxes over a white viewport. Offer the owner a choice with two screenshots: dark chrome + white viewport (current) vs a full light workbench theme (light surfaces, dark ink, same bronze accent). Do not ship the light theme until the owner picks it.
3. **Contrast:** WCAG AA for all text on both backdrops. Callouts and labels inside the canvas use the `[data-studio]` tokens.
4. **Mobile (390 px):**
   - the fleet car fits above the sheet;
   - the level tabs scroll;
   - the parts tab and inspector work;
   - touch orbit works;
   - pinch does not zoom the page.
5. **Accessibility:**
   - parts are selectable from the parts list by keyboard;
   - the focus is visible;
   - the canvas has a description that says "illustrative layout" for fleet cars;
   - axe has no serious or critical issues on `/`, `/garage`, two workbenches and a specs page.
6. Update `docs/brand-kit-README.md` to record the owner's white-workbench exception.

---

## 11. Phase I: final proof and report

1. `npm run verify` passes: paste the full output.
2. `npm run dissect:check` passes on the 8 test cars on the real GPU: paste the output and the GPU renderer string.
3. The smoke check passes for all 60 cars.
4. Screenshot matrix in `docs/qa/dissect/<slug>/`, for each of the 8 cars:
   - Outside, Body off, Systems, Parts, Moving;
   - one selected part with the inspector;
   - one isolated part.

   Each screenshot gets one honest sentence in the report.
5. `docs/FINAL-REPORT.md` is **generated** from the metrics files and includes:
   - a per-car table: parts (distinct and instances), draw calls, fps, cold start, quote-checked figures;
   - what is illustrative;
   - what is still missing.

   No hand-typed numbers.
6. List everything you did not finish, in plain language.

---

## 12. Questions for the owner (ask once at the first stop point, then continue)

1. Workbench chrome: keep dark bars around the white viewport, or switch the whole workbench to a light theme (§10.2)?
2. For cars whose records do not say where the driver sits, should the default be left-hand drive (labelled) or right-hand drive for British marques?
3. Is `manifold-3d` approved for build-time CSG of fleet components too? It is already approved for the 911 as a fallback.
4. Add a GitHub remote so CI can run these checks?
