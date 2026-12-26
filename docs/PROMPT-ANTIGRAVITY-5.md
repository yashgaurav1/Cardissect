# Task 5: make the checks real, then give every car in the fleet a dissection

Repo: Car Dissect. All rules in `docs/PROMPT-ANTIGRAVITY.md` to `-4.md` still apply. **Part A comes before anything else.** Part B starts only after the owner has seen Part A's report.

---

## Part A: the 911 slices are passing checks they fail (audit, 2026-11-21)

Task 4 slices 1–4 were committed as passing. The repo says otherwise.

| # | Finding | Evidence |
|---|---|---|
| A1 | **"Stop after Slice 1 and report" was ignored.** Slices 2, 3 and 4 followed without a report to the owner. | `git log 3ae40da..HEAD` |
| A2 | **Draw-call budget (≤ 150) fails at every level but is marked passed.** | `metrics-slice1..4.json`: 137–316 draw calls with `"budgetPassed": true` |
| A3 | **Cold start budget (≤ 2.5 s) fails and is getting worse**, yet `levelsPassed: true`. | `coldBootMs`: 3025 → 4956 → 5590 → **10911** |
| A4 | **The fps number is meaningless.** It reads 0 or 1,000+ because it is measured while the demand loop is idle. Orbit fps was never measured. | Levels 0/2/3 show `fps: 0`; Moving shows 632–1085 |
| A5 | **Slice 4 has 27/30 parts passing** and is uncommitted with 10 modified screenshots. | `metrics-slice4.json`, `git status` |
| A6 | **The "engine exploded" screenshot does not show the engine exploded.** | `docs/qa/dissect/explode-engine.png` (uncommitted) |
| A7 | **Brand palette violations in that screenshot.** | A wheel/tyre in bronze, which is the UI accent and must not be a part colour. The highlighted part is saturated red, but paint is the only saturated colour allowed. |
| A8 | Parts drawer still says **"Parts (36)"**; it does not read the anatomy tree. | Bottom right of every screenshot |

In the engine screenshot the camera is not framed on the engine and the engine is not legible: an oversized tyre fills the right third, the seats and cage cover the middle, and the "Centre radiator" callout sits over parts.

### A-fixes (one commit each, in this order)

1. **`dissect-check` computes `budgetPassed` from the budget table in `docs/PROMPT-ANTIGRAVITY-4.md` §6 and nothing else.**
   - Put the limits in one exported constant and unit-test the comparison.
   - Exit non-zero if any budget fails.
   - The JSON may not contain `true` next to a number that breaks its limit. Add a test that feeds a failing metrics object and expects failure.
2. **Measure fps properly.**
   - Drive a scripted 4 s orbit (camera-controls `rotate` per frame) at each level and record frames rendered ÷ elapsed time.
   - Measure idle separately (already done).
   - Never report fps from an idle period.
3. **Measure cold start properly.**
   - Use a fresh browser context with the cache disabled, timed from navigation start to the first frame in which the car's pixels are non-background.
   - Report the median of 3 runs.
4. **Fix the regressions until the budgets pass.**
   - Systems load per level; Outside loads only the body.
   - BatchedMesh per (system × material) to get draw calls ≤ 150.
   - If 10.9 s comes from loading all system GLBs up front, fix that first.
5. **Screenshot framing.**
   - Each "explode-<system>" shot isolates that system: others are hidden or dithered to ≤ 15%, and the body is hidden.
   - The camera is fitted to that system's exploded bounding box.
   - No callout overlaps a part.
6. **Palette.** Part tones are muted system greys and browns only. Selection is an ivory outline plus a lighter tone, not red and not bronze. Tyres are near-black rubber.
7. **Parts drawer** reads the anatomy tree (collapsible, with search). The count shows distinct parts and instances.
8. Re-run, commit slice 4 only if it passes, then **stop and report to the owner**:
   - the verbatim check output;
   - the 10 screenshots, each with one honest sentence on what is wrong.

Do not start slice 5 or Part B until the owner replies.

---

## Part B: why the other 59 cars have no detail, and the plan to fix it

### Why (measured 2026-11-21)

1. **Only the 911 has any 3D.** `public/models/` has one car folder (plus the CarConcept stand-in source); `src/vehicles/` has one car. The whole dissection pipeline (anatomy, generators, framing, stories) is hard-wired to `porsche-911-gt3-rs-992`. The other 59 cars use `DataOnlyVehicleView` (spec tables and a side drawing).
2. **Their records are thin.** The 911 record's parts tree has about 144 entries; the next is the Lexus LFA with 76, and most cars have about 16 (5 to 8 top-level parts). There are no part stories for any car except the 911.
3. **Nothing has been checked against its source.**
   - All 60 records are `review.status: "unreviewed"`.
   - **0 of 2,990 figures** have `figureFound` confirmed. Every "published" label means "the URL loads", not "the number is on that page".
   - Example: the DBX707 body-in-white mass of 365 kg is labelled published, pointing at a model page, unchecked.
4. **Licensed bodies do not exist for them.** The owner decided to stay procedural and to buy nothing, so the 59 cars will not get a photoreal body.

### What "detail" means for the fleet (realistic and honest)

Every car gets an **illustrative procedural dissection built from its own record**, not a stand-in body:
- a rolling chassis;
- its real layout and engine architecture;
- its published dimensions;
- its own parts tree.

It is labelled "Illustrative layout from published dimensions; not a model of this car."

### B-1. Generalise the pipeline (no new car data yet)

- Move everything 911-specific behind a `VehicleDefinition`.
- `src/vehicles/<id>/` may override, but **a default definition is generated from the record**.
- **Parametric layout** from the record: wheelbase, front/rear track, length, width, height, tyre sizes, layout (`FR`, `F-Mid`, `Mid`, `Rear`, `AWD` variants, `Quad-Motor`) and engine position. Missing figures show as a dash in the UI and use a labelled class default in geometry. The inspector says which values were defaults.
- **Engine generators by architecture**, sharing the existing crank, piston, valvetrain and head parts:
  - inline (I6);
  - flat (Flat-6);
  - V with bank angle (V6, V8, V10, V12, V16);
  - W16 (two narrow-angle V8s on a common crank).

  The fleet has V8 ×20, V12 ×19, V6 ×7, Flat-6 ×4, V10 ×3, electric ×3, W16 ×2, V16 ×1, I6 ×1. Cylinder count, bore and stroke come from the record; the bank angle comes from the record or is labelled typical.
- **Electric drive generator:** battery pack sized from published kWh (or labelled typical), motors per axle from the layout (quad-motor supported), inverters, reduction gearboxes, charging inlet, HV harness.
- **Transmission generators:** DCT, torque-converter automatic, manual, single-speed, chosen from the record.
- **Body:** use a neutral parametric shell (coupé, saloon, SUV or open) from length, width and height, ghosted from L1.
  - It is never shaped to imitate a real car's styling: no badges or signature features.
  - Label it "Generic body envelope from published dimensions".
- Suspension, brakes, cooling, fuel, electrics, HVAC and interior come from the same generators as the 911, parameterised by the layout.
- The build produces `public/models/<id>/systems/*.glb` and `anatomy.index.json` per car through the same `build-anatomy`, and the same `dissect-check` runs per car.

### B-2. Pilot three architecturally different cars

Pick three from the fleet:
- one front-engine V12 or V8 GT;
- one mid-engine V12 hypercar;
- one electric car (e.g. Rolls-Royce Spectre).

For each:
1. **Research the record properly first:**
   - primary sources only (manufacturer releases, homologation, instrumented tests);
   - quote each figure's exact sentence into the record (`quote`, `figureFound: true`);
   - expand the parts tree to the minimum per-system list in Task 3 with ADS-2026 codes, masses `null` unless sourced;
   - write 8–12 part stories that are sourced or clearly marked unsourced.
2. Build, check, screenshot and report exactly like a 911 slice.
3. Pass all budgets per car.

Then **stop and report** to the owner: screenshots per car, figures quote-checked versus not, and parts per system.

### B-3. Roll out in batches of 8 cars

Only after the owner approves the pilot. Each batch commit must contain:
- the record research (quote-checked figures, expanded parts tree, stories);
- the generated dissection;
- the `dissect-check` output.

The garage shows per-car depth honestly: "Dissection: illustrative layout · N parts · M of K figures quote-checked".

### B-4. Data honesty across the fleet (runs alongside, never skipped)

- A new verify gate reports, per car, figures by `figureFound`. Any figure labelled `published` without a quote is shown in the UI as **"Source linked, figure not yet checked"**, not as published.
- Fix the DBX707 body mass and any similar figure: find the sentence that states it, or downgrade it to estimated with a note, or set it to `null`.
- Never invent supplier names, materials or masses to fill a parts tree. "Not published" is a valid answer.

---

## Reporting rules (unchanged, restated because they were broken)

- A failed check means **not done**. Say so first, with the output.
- Do not change a threshold or the pass logic to make something pass without the owner's approval in chat.
- Stop points are mandatory: after Part A, after the B-2 pilot, and after each B-3 batch.

---

## Part A review (owner's reviewer, 2026-11-21, at bb7b2f9 plus uncommitted `metrics.json` and screenshots)

**Fixed and confirmed:**
- Draw calls are 80–138 (≤ 150).
- Idle frames are 0.
- `dissect-check` now exits FAILED when a budget fails, and a metrics-integrity test exists.
- Tyres are no longer bronze and the selection is no longer red.
- The parts drawer reads the tree and shows 382.

**Still not done — Part A is not complete:**

1. **Cold start fails:** median 4,238 ms (runs 4,759 / 4,238 / 3,305) against ≤ 2,500 ms.
2. **Parts: 27/30.** Bonnet (`15-10-C-bonnet-carbon`), mirror (`15-60-R-exterior-mirror-cf`) and cage main hoop (`10-80-C-clubsport-roll-cage-main-hoop`) fail framing and highlight; `heightRatio` is `undefined`, so the framing measurement itself is broken for these parts.
3. **The fps figures are impossible, so every fps budget is unverified.**
   - 1,063–1,081 fps at every level, including 340k triangles on Intel UHD. `gl.info.render.frame` counts render calls (post-processing passes, shadow and extra renders), not displayed frames, and/or headless Chromium runs without vsync on a software GPU.
   - Fix:
     - count frames in a `useFrame` callback (one per R3F frame), timed with rAF timestamps;
     - run headed (`SHOTS_HEADLESS=0`);
     - log the `WEBGL_debug_renderer_info` renderer string and **fail if it is not the real GPU** (e.g. SwiftShader);
     - **fail the run as "measurement invalid" if fps exceeds the display refresh rate + 5**.
4. **The explode screenshots are not isolated or exploded.**
   - `explode-engine.png` and `explode-electronics.png` are visually the same frame. Their bytes differ slightly, but the content is identical.
   - Both show the rear wing, splitter, a tyre and seats. Nothing is pulled apart, and there are no electronics in view.
   - `level-3-parts.png` is a beige box with stray emissive light slivers floating around it.
   - Add checks that make this impossible to pass:
     - (a) in every `explode-<system>` shot, the visible batch ids must all belong to that system (read from the BatchedMesh visibility, not the screenshot);
     - (b) a perceptual difference between any two explode shots of < 5% fails;
     - (c) at full explode, the projected bounding boxes of that system's direct children must overlap less than 20% on screen;
     - (d) hide emissive light meshes below the Outside level.
5. **Budgets still not measured at all:**
   - click latency **p95** (only per-click is checked);
   - return from isolated part to the whole car ≤ 800 ms;
   - memory after 50 level/explode cycles;
   - the low-end profile (4× CPU throttle) ≥ 30 fps;
   - `/car/[slug]` first-load JS.

   Add each to `dissect-check` with a pass/fail line.
6. **Process:** Slice 5 (cooling, fuel) was committed before Part A, against the instruction. Leave it, but do not start slice 6 or Part B until Part A passes and the owner has replied.

Report again when `dissect-check` prints `ALL CHECKS PASSED` on real GPU measurements. Include:
- the full output;
- the GPU renderer string;
- the seven explode screenshots, each with one honest sentence.

---

## Update from the owner's reviewer (2026-11-21, commits c497390 to eb580a9). Read before continuing.

These are done. Build on them; do not replace them.

1. **The 911 "mega block" was a loading bug, not a modelling problem.**
   - The system GLBs are written with `quantize()`, which moves each part's real size and position onto its glTF node. The Batched* loaders copied only the geometry, so every part rendered as a 2 m blob at the origin.
   - Fixed in `src/generators/batchedPartBases.ts`: callers still write matrices for a part centred on the origin.
   - Any new batched system must call `restorePartBases`.
2. **The level tabs now explode the car.** Systems sets explode to 0.45 and Parts to 1.0 (`LEVEL_EXPLODE` in `vehicleStore`). The bar has an explode slider, and the camera pulls back as the car explodes.
3. **The workbench has a white studio backdrop by default**, with a toggle to dark (owner request). Text over the 3D view uses dark ink through `[data-studio='white']` tokens in `globals.css`.
4. **The garage, car records, about and part-codes pages were completely unclickable.** The root layout disables pointer events for the canvas, and those pages never re-enabled them. Fixed; any new page root needs `pointer-events-auto`.
5. **Part B baseline exists: every car opens in 3D.**
   - `src/vehicles/fleet/` builds an illustrative dissection from each record:
     - engines by architecture, from bore, stroke and bank angle;
     - gearbox, axles and propeller shafts by layout;
     - EV battery modules, motors and inverters;
     - structure, body envelope, corners, cooling, fuel, electrics, interior and HVAC.
   - It runs to 125–170 parts per car, and record parts are linked to geometry.
   - The specifications page moved to `/car/<slug>/specs`.
   - `src/tests/fleetModel.test.ts` covers all 60 cars.
   - B-2 and B-3 now mean **improving this generator and researching the records** (quote-checking figures, expanding parts trees). Do not start a second fleet pipeline.

`npm run verify` passes all gates at eb580a9 (151 tests; `/car/[slug]` first load 171 kB).
