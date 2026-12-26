# Finish plan: Car Dissect, from 100/101 to done

Written 2026-12-04 at master `f09cfaa`. This plan replaces the open parts of tasks 6–9. Those prompt files stay as references for detail; where this plan and an older prompt disagree, this plan wins.

## The objective (owner's words, condensed)

All 60 cars:
1. **Dissect into every part**: engine internals, electronics, everything.
2. **No lag.**
3. **White inspection background.**
4. **Everything clickable.**
5. **Crystal-clear outside and furnished inside views.**
6. **Sound.**
7. **Honest data.**

## Who does what

| Role | Does |
|---|---|
| Antigravity | Implements each phase on `master`, one item per commit, and stops at each gate with evidence. |
| Claude Code (reviewer) | At each gate, re-runs `verify` and `acceptance` on a production build, looks at the screenshots and reports pass or fail. A gate is passed only when the reviewer confirms it. |
| Owner | Signs off each gate, supplies private audio/model files, and answers the questions marked **Owner**. |

## Rules that apply to every phase

- **Licences.** Only CC0 or CC BY models and assets. No game rips and nothing paid, NC, ND or editorial. Never call a stand-in the real car.
- **Private assets.** Copyrighted files go only in the gitignored `/private-assets/`. They are never committed or deployed. Verify's leakage gate must stay green.
- **Protected paths.** Do not delete `src/_parked/` or `src/data/`.
- **Git.** Do not push or deploy. Do not touch `upgrade/next-16`. `wip/overrides` is merged only in Phase 3, after review.
- **Data.** No invented numbers. Every figure has a source URL and a confidence, or it is `null` and shows a dash.
- **Code.** Procedural geometry uses only lathe, extrude, tube and build-time CSG; no box or plain cylinder. Files stay at 400 lines or fewer, and the car page's first load stays at 240 kB or less.
- **Commits.** One item per commit, as a conventional commit. Run `npx tsx scripts/verify.ts` before each one.
- **"Pass" means measured.** A pass needs the objective check output and a screenshot the agent has opened and looked at. Template notes such as "looks good" count as a fail.
- **Acceptance runs.** Run `npx tsx scripts/verify.ts`, then `npm run start:verify` (serves `.next-verify`, the build verify just made, on port 3100). Plain `npx next start` serves `.next`, which can be weeks old: on 2026-12-20 that made two full runs test stale code. The fleet test reads the current source to choose parts, so never edit `src/vehicles/fleet/` while it runs. Set `ACCEPTANCE_DIR` to a temp folder outside `docs/` (Windows locks PNGs in `docs/qa`). Copy results into `docs/qa/` only at the gate.

## Status

| Gate | State | Evidence |
|---|---|---|
| G0 | Passed (reviewer re-ran 2026-12-20) | Walkthrough 101/101; 911 seat frames one seat (screenshot checked) |
| G1 | Draw calls and fps within budget on all 60 (2026-12-21); first-frame budget not yet enforced | Fleet 60/60. 911 max 131 draw calls in 4 of 4 runs (was 207–264: the first Body off blanked the canvas while system GLBs loaded, then remounted the lighting); Body off steady 51 draws. Other cars 20–31 draws, 59–60 fps. First frame 1.1–3.8 s: the 911 exceeds the 2.5 s budget |
| G2 | Code done; walkthrough 101/101 and fleet 60/60 on the 2026-12-21 build | 0 % of record parts undrawn on all 59 fleet cars (was up to 67 %). 911 piston and wheel framing pass 3 of 3 runs. Polish: the piston is framed small and right of centre, near the inspector (the camera centres on the full canvas, not the area left of the panel). New doors and aero not yet looked at in screenshots |
| Fixed 2026-12-20/21 | | Hidden meshes no longer catch clicks; ghost body passes clicks through; camera re-frames once the stand-in GLB loads (911 wheel was framed from the wrong side); wrong links (motor to gearbox, battery to gearbox, damper to cylinder head, aerofoil to battery and brake) |
| 2026-12-22 build | All automatic checks pass | `verify` 0 failures, 196 tests; walkthrough 101/101; fleet 60/60; `workbench-check` 17/17; `site-check` 7 pages at 2 sizes, 65 links. Fleet run was two at a time on one graphics card: 37–58 fps, first frame 1.5–4.2 s (21 cars over 2.5 s), so not comparable with the single runs above |
| G3 | Sheet captured (`docs/qa/cars-sheet.png`); waiting for the owner's look | No shards, floating wheels or clipping seen at sheet size. Bodies are shaped from dimensions, so cars of one type look alike |
| G4 | Sheet captured (same file); waiting for the owner's look | "Sit inside" works on all 60. One cabin design, fitted to each car's size, driver position and period |
| G5 | Not verified | Engine sound has not been listened to in a browser |
| G6 | Not started | 0 of 1,514 figures checked against their sources |
| G7–G8 | Partly done | See `DESIGN-PLAN.md` |

## Phase 0: close stabilisation (gate G0)

1. **Seat split.** `80-10-L-carbon-bucket-seat` maps to `InteriorSeatsColor1/2` and `InteriorSeatsFrame1/2`, and each of those meshes contains all four seats. Write `scripts/split-seats.ts` (gltf-transform):
   - Split the meshes into islands and group them by position into LF, RF, RL and RR.
   - Map the left seat id to the LF nodes only, and hide the two rear seats.
   - Regenerate `model.glb` and `model.low.glb`.
2. **Fleet smoke test.** Extend `scripts/acceptance.ts` with a `--fleet` mode covering all 60 slugs. For each car it should:
   - load the car and step through levels 0 to 4;
   - click 3 parts, and check that each is highlighted and framed (partBounds inside the frame, no occlusion);
   - record first-frame time, average FPS over 3 s at level 3, draw calls (`renderer.info.render.calls`) and triangle count;
   - write the results to `fleet-metrics.csv`.

**G0 passes when:**
- the 6-car walkthrough is 101/101;
- the fleet smoke test runs for all 60 cars, and failures are listed rather than hidden;
- verify is green.

## Phase 1: no lag (G1)

Budgets on the owner's machine, production build:

| Metric | Budget |
|---|---|
| First frame after navigation | ≤ 2.5 s |
| Level 3, idle | ≥ 55 FPS |
| Explode animation | ≥ 45 FPS |
| Draw calls per car | ≤ 150 |
| Triangles per car | ≤ 1.5 M |
| Main-thread long tasks while exploding | none > 100 ms |

Work:
- Profile the 5 worst cars from `fleet-metrics.csv`.
- Keep `frameloop="demand"`. Check that no `useFrame` loop invalidates every frame while idle.
- Merge static parts per material (BatchedMesh). Cache `getFleetModel` geometry per slug.
- Use `detect-gpu` tiers to choose DPR and shadow quality. Lazy-load the post-processing chunk.

**G1 passes when** `fleet-metrics.csv` shows all 60 cars within budget, or lists each exception with its reason.

## Phase 2: every part, dissected (G2)

Target: for every car, the record's `partsTree` is drawn.
- Unmatched entries ("Listed in the record") must be ≤ 10% per car.
- Every car shows these groups when the record supports them:

| Group | Parts |
|---|---|
| Engine internals | Block, heads, crank, rods, pistons (count = cylinders), cams, valvetrain, intake plenum, turbo/supercharger, exhaust manifolds |
| Electronics (system 75) | ECU, wiring harness trunk, 12 V battery, fuse/relay box, alternator or DC-DC, sensors (wheel speed, O2/lambda where ICE), headlamp/taillamp units |
| EV/hybrid | Pack modules, BMS, inverter, motor(s), on-board charger, HV cabling (orange) |
| Fluids and thermal | Radiators, intercoolers, fuel tank, lines |

Work:
1. Add `scripts/dissect-coverage.ts`, which prints per car: matched / drawn-but-unlinked / listed-only counts. Add a unit test that fails above 10% listed-only.
2. Add the missing generators to `src/vehicles/fleet/` (keep each file ≤ 400 lines; add `fleetElectronics.ts`). Add link rules in `fleetModel.ts`, each with a test in `fleetLinks.test.ts`.
3. Every drawn part must be clickable, with name, system code and function text (by geomKind, no filler).

**G2 passes when:**
- the coverage report shows ≤ 10% listed-only on all 60 cars;
- screenshots at level 3 for one car per architecture (flat-6, V8, V12, W16, I4/I6, EV, hybrid) show the groups above;
- clicking 5 random parts on 5 random cars inspects each one.

## Phase 3: crystal-clear outside (G3)

1. **Review and merge `wip/overrides`.** Only figures with a source are kept. Per-car dimensions (length, width, height, wheelbase, track, wheel sizes) drive the body.
2. **Body by category** (supercar wedge, GT fastback, saloon, SUV, hypercar), plus:
   - glass as a separate transparent part;
   - lights as separate emissive parts;
   - wheels inside the arches;
   - no shards or holes (check normals, and close the caps).
3. **Rendering.**
   - White studio: soft key, rim and fill lights; ACES or AgX tone mapping.
   - SMAA or MSAA on tier ≥ 2; a contact shadow, not a slab.
   - Paint is the only saturated colour.
4. Wherever a body is a stand-in, show the "Illustrative, not the real car" notice.

**G3 passes when** the outside view of all 60 cars is captured into a contact sheet (`docs/qa/outside-sheet.png`), and the reviewer finds no shards, floating wheels or clipping.

## Phase 4: furnished inside (G4)

- **Inside camera.** Use the driver's eye point, and allow orbit around the cabin.
- **Cabin parts, procedural.** Show these when the record supports them:
  - dashboard with instrument binnacle;
  - steering wheel and column;
  - seats (count from the record: 2, 2+2 or 4/5);
  - centre console, gear selector, pedals;
  - door cards, headliner, carpet;
  - screen(s) as dark glass panels.
- **Materials.** Use leather, Alcantara and carbon texture from CC0 sources (ambientCG, Poly Haven) only.
- **Licensed GLB interiors.** Use one only where the licence is CC BY, and show the credit in the UI.

**G4 passes when** an inside-view contact sheet of all 60 cars (`docs/qa/inside-sheet.png`) shows every cabin furnished, and the 911 seat selects one seat.

## Phase 5: sound (G5)

- **Synthesised engine for all 60 cars.** Build it from cylinder count, firing order, redline and aspiration in the record (`src/audio/synthEngine.ts` and `firingModels.ts`). Electric cars get a motor whine plus road and wind noise.
- **Private clips.** Clips the owner places in `private-assets/audio/<slug>/` override the synth locally, and are never in the build.
- **Wiring.** Sound is tied to the Moving level and the RPM slider. Muted by default, then Start sound; the setting persists.
- **Tests.** Unit tests for the firing intervals (V8 cross-plane vs flat-plane, flat-6, V12).

**G5 passes when:**
- the tests pass;
- a browser check on 5 cars (V8, flat-6, V12, I4 turbo, EV) shows the audio context running and the RPM changing the pitch, with console output as proof;
- the build output contains no private file.

## Phase 6: honest data (G6, in batches of 8 cars)

- **Quote-check.** For each of the 1514 numeric figures:
  - open its source;
  - record the exact quoted string and the date checked;
  - set the confidence, or set the figure to `null` if it cannot be found.
- **Script.** Add `scripts/quote-check-report.ts`, which reports checked / unchecked / nulled per car.
- `npm run validate:data` must be green after each batch.

**Each batch passes when** its 8 cars are 100% checked or nulled and the reviewer spot-checks 5 figures. **Owner:** confirm before nulling any headline figure (power, torque, 0–100, weight).

## Phase 7: polish (G7)

- **White studio** is the default. The dark toggle persists.
- **Mobile at 375 px:** the workbench is usable, dock sheets work, and there is no horizontal scroll.
- **Accessibility:**
  - every control has a label;
  - parts are selectable from the keyboard via the parts tree;
  - focus rings are visible;
  - reduced motion turns off the explode tween.
- **Clickable audit:** every button and link on every route responds (extend acceptance with a route crawler).

## Phase 8: final proof

- Full verify.
- Fleet acceptance at 60/60.
- Metrics table, contact sheets, coverage report and quote-check report.
- `docs/FINAL-REPORT.md` updated with what is still illustrative.
- The owner reviews before anything is pushed.

## Order and stop points

G0 → G1 → G2 → G3 → G4 → G5 → G6 (8 batches, which can interleave with G3–G5 when blocked) → G7 → G8.

At each gate the agent reports, in this order:
1. failures;
2. verify output;
3. acceptance and metrics;
4. screenshots;
5. what is still rough.

Then it waits for the owner. Do not start the next phase without the owner's go-ahead.
