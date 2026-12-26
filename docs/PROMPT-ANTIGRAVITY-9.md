# Task 9: stop, stabilise, and make what exists actually work

**This task comes before everything else. Pause Tasks 6, 7 and 8 until it is finished and the owner has signed it off.**

The owner looked at the running site on 2026-11-21 (screenshots below) and said: "nothing is working as expected". They are right. The next step is not more features. It is making the features already built work properly, and proving it in front of the owner with screenshots.

---

## 1. What is wrong (from the owner's two screenshots and the repo)

### 1.1 The repo state

- **No commits since `c824769`, but 61 modified or new files (about 2,400 lines added)** across Tasks 6, 7 and 8 at once: audio, private assets, overrides, part functions, report scripts, verify changes and workbench changes.
- This breaks the rules "one item per commit" and "stop and report at each stop point".
- Nothing in that pile has been verified as a whole, and the owner cannot review it.

### 1.2 Screenshot 1: 911 GT3 RS, Systems level, rear-right wheel selected

1. **Almost the whole car disappears when a part is selected.**
   - Only two wheel and brake assemblies and a few tiny parts float on the left; the body, engine, chassis and everything else are gone.
   - Cause: `src/vehicles/porsche-911-gt3-rs-992/generators.tsx` line about 105: `isolatedSys = explode > 0 && selectedPartId ? selectedPartId.slice(0, 2) : null` hides every other system on selection.
   - Selecting must **never** hide the rest of the car. It dims them. Hiding happens only through an explicit "Isolate" action.
2. **The system labels are a pile-up.**
   - "Cooling" overlaps "Engine"; "Transmission and driveline", "Fuel", "Brakes" and "Suspension" are drawn on top of each other.
   - "Electrical and electronic…" is cut off by the inspector panel.
   - Leader lines point at empty space.
3. **The camera frames the wrong thing.** The content sits at the far left, two-thirds of the viewport is empty, and the labels hang in space on the right.
4. **The inspector text is filler.** "What it does (general function): *Mechanical or electrical component integrated into the automotive chassis assembly.*" is shown for a wheel and tyre. This generic fallback in `src/vehicles/fleet/partFunctions.ts` (about line 264) is exactly the "AI slop" the owner rejected. A test (`partFunctions.test.ts`) claims to ban it, but the UI still shows it, so the test does not cover the real lookup path.

### 1.3 Screenshot 2: Bentley Continental GT Speed, Outside

1. **The body looks like a toy blob, not a grand tourer.**
   - It reads as a tall hatchback: no long bonnet, no raked windscreen, no tapering glasshouse, no shoulder line.
   - The flat underside edge is visible.
2. **The wheels sit outside the body.** All four tyres stick out past the bodywork like add-ons. There are no wheel arches. On the right-hand side the rim shows its back.
3. **The shadow is a hard grey slab,** offset from the car, with a dark grey band at the front.
4. Overall it does not look "crystal clear" or "full furnished". It looks unfinished.

---

## 2. Rules for this task

1. **One thing in progress at a time.** Finish, verify, commit, then start the next. No parallel work on Tasks 6–8.
2. **Every fix ends with a screenshot taken at 1440×900 in the production build,** opened and described honestly in one sentence. No "should work".
3. **No new features** (sound, private assets, photos, new systems) until §5 passes and the owner signs off.
4. **Never loosen a test or gate.** If a test passes while the UI is wrong (like `partFunctions.test.ts`), the test is wrong: fix the test so it fails first, then fix the code.
5. All earlier rules still apply: honesty labels, licences, brand kit with the white workbench exception, no push, no deletion of `src/_parked/` or `src/data/`.

---

## 3. Step 1: triage the uncommitted pile (stop point)

1. Run `npm run verify` on the current working tree and paste the full output.
2. Sort the 61 changed files into groups, each a candidate commit:
   - (a) Task 6 fixes (deep links, measuring, codes);
   - (b) part functions;
   - (c) overrides;
   - (d) audio (Task 8);
   - (e) private assets (Task 8);
   - (f) report and QA scripts;
   - (g) anything else.
3. For each group:
   - if it is complete and verify passes with it, commit it alone with a clear message;
   - if it is incomplete or breaks something, move it to a branch `wip/<group>` (commit there) and **remove it from master's working tree**.
4. Master must end with a clean `git status` (except QA output you intend to commit) and verify passing.
5. **Stop and report:** what was committed to master, what went to `wip/` branches and why, and the verify output.

---

## 4. Step 2: fix the defects (one commit each, in this order)

### 4.1 Selection never hides the car

- Remove system hiding on selection in the 911 generators (`isolatedSys`) and anywhere else.
- Selected part: lighter tone plus subtle emissive. Every other part: smooth transparency at about 12–15%, so the whole car stays visible as context.
- "Isolate" (inspector button or double-click) is the only thing that hides other parts. Esc undoes it.
- Same behaviour for the 911 (BatchedMesh colours and opacity) and fleet cars.
- Proof: screenshots of the 911 and the Bentley at Systems with a wheel selected. The whole car is visible and the wheel stands out.

### 4.2 Labels that never overlap and never leave the screen

Rewrite the system and part callouts (`src/scene/Hotspots.tsx` and any new label component):
- Project each label's anchor (the system's or part's bounding-box centre) to screen space every time the camera settles.
- Place labels in **two margin columns** (left and right of the car's projected bounding box), sorted by anchor y, with at least 28 px vertical spacing (shift down to resolve collisions).
- The leader line goes from the label to the anchor point. Hide a label whose anchor is off-screen or whose system is hidden.
- Keep labels inside the visible viewport, which **excludes** the inspector panel and parts drawer widths.
- At most 8 labels. At Systems show system names; at Parts show the selected system's assemblies.
- Readable on white and dark backdrops.
- Add a unit test with 12 anchors clustered together: no two label boxes intersect, and all are within the viewport rectangle.
- Proof: screenshots at Systems and Parts for the 911, the Bentley and the Chiron. No overlaps, nothing cut off.

### 4.3 The camera frames what is shown

- On every level change, explode change (after the animation settles) and selection, fit the camera to the bounding box of **what is visible**:
  - the whole car at Outside and Body off;
  - the whole exploded assembly at Systems and Parts;
  - the selected part **plus its neighbours** when a part is selected.
- Account for the panels: the viewport is narrower when the inspector or drawer is open. Centre the content in the visible area.
- Never move the camera while the user is dragging the explode slider, or immediately after the user has orbited manually: respect a 2 s grace period.
- Proof: the same screenshots as §4.2, with content centred and filling 60–80% of the viewport.

### 4.4 Real part functions, no filler

- Delete the generic fallback sentence.
- Every part kind in the fleet model and the 911 anatomy gets a specific, plain-language function. Examples:
  - wheel and tyre: "Carries the car's weight and passes drive, braking and cornering forces to the road through the tyre's contact patch";
  - caliper: "Clamps the pads onto the disc when the brake pedal is pressed".
- No numbers, no car-specific claims. Labelled "General function".
- If a part kind truly has no entry, show **nothing** for that field (not a filler sentence) and fail a test.
- The test must call the **same lookup the inspector uses**, for **every part in all 60 cars and the 911 anatomy**, and fail on missing or generic text. Make it fail first and show the failing output, then fix.

### 4.5 A body that looks like the car's category, with the wheels inside it

Upgrade the fleet body (`src/vehicles/fleet/fleetGeometry.ts` `bodyEnvelope` plus `fleetChassis.ts` stations):

- **Proportions per category:**
  - GT and coupé: long bonnet, cowl at about 40–45% of length, raked windscreen (about 60° from vertical), roofline peaking over the front seats then falling to a fastback, short rear deck;
  - mid-engine: cab-forward, short nose, high rear deck;
  - SUV: tall, upright glass;
  - saloon: three-box;
  - roadster: no roof.

  Driven only by published length, width, height, wheelbase, overhangs and ground clearance.
- **Cross-section:** wider at the shoulders, a tumblehome (the glasshouse narrower than the body), a slightly curved side, and a closed underside slightly above ground clearance, never a visible flat slab edge from the default camera.
- **Wheel arches:** cut arches around each wheel (build-time CSG or lofted arch shapes), with the tyre's outer face roughly flush with the body side (track/2 + tyre width/2 ≈ body half-width at the axle). **No tyre may stick out past the body by more than 2 cm.** Add a test: for every car, the tyre outer x at each axle ≤ body half-width at that z + 0.02 m.
- **Glasshouse:** separate glass meshes (windscreen, sides, rear) with a glass material, so the cabin reads as a cabin.
- **Rims:** the spoke face is on the outside for both left and right wheels (mirror per side).
- **Lights:** recessed headlight and taillight shapes; neutral, no saturated colours.
- **Paint:** clearcoat `MeshPhysicalMaterial` and Poly Haven CC0 studio HDRI lighting (Task 7 §3), so the surface reads as a car body, not clay.
- Still labelled "Illustrative body from published dimensions". Never shaped from blueprints or photos of the real car in the public build.
- Proof: Outside screenshots for the Bentley, the DBX707 (SUV), the Chiron (mid-engine), the Spectre and the 911 (stand-in GLB, for comparison). Each sentence answers: "would a visitor recognise the category (GT, SUV, hypercar)?"

### 4.6 A soft shadow, not a slab

- Replace the baked contact shadow with drei `AccumulativeShadows` + `RandomizedLight` (baked on level change), or re-bake `ContactShadows` after the model mounts and when the level changes.
- Use a soft falloff, no dark band, and centre it under the car.
- Lighter on the white backdrop.
- Proof: Outside screenshots, white and dark.

### 4.7 Systems level separates cleanly

- At Systems, systems must not overlap each other. Recompute system offsets from each system's bounding box so neighbouring systems have at least 0.15 m clearance, and keep the overall exploded layout within an aspect ratio that fits the viewport (wider than tall).
- Add a test: for each car at Systems (explode 0.45), no two systems' bounding boxes intersect.

---

## 5. Step 3: the owner's acceptance walkthrough (stop point, sign-off)

Write `scripts/acceptance.ts` (Playwright, production build, 1440×900, real GPU). It performs the steps below and saves a screenshot for every step to `docs/qa/acceptance/<car>/NN-<step>.png`. Then write `docs/qa/acceptance/REPORT.md` with every screenshot embedded and, for each, **pass/fail plus one honest sentence**.

Cars: 911 GT3 RS, Bentley Continental GT Speed, Aston Martin DBX707, Bugatti Chiron Super Sport, Rolls-Royce Spectre, Ferrari LaFerrari.

For each car:

1. Open from the garage by clicking its row. The workbench loads with no console errors.
2. **Outside:** the whole car is in frame and centred; wheels are inside the arches; a soft shadow; label and credit visible.
3. **Body off:** the ghost body is visible, all systems are inside it, and nothing floats outside it.
4. **Systems:** every system is separated with no overlap; labels don't overlap and none is cut off; the camera fits all of it.
5. **Parts:** parts are separated and each is distinguishable; the camera fits all of it.
6. Click 5 parts in different systems (engine block or crankcase, a piston or motor, a wheel, a seat, an ECU). For each:
   - the whole car stays visible (dimmed);
   - the part is highlighted;
   - the camera frames it with context;
   - the inspector shows a **specific** function and record data;
   - the breadcrumb is correct.
7. **Isolate** one part, then Esc: back to the whole car.
8. **Moving:** the mechanism animates; sound is muted by default; turning it on plays sound, and turning it off stops it.
9. **Shared link:** copy the URL with a part selected, open it in a new context, and check the same part, level and inspector.
10. **Dark toggle:** repeat steps 2 and 4 on dark; everything is readable.

Also check: the garage, about, part codes and specs pages are clickable, and the home page loads.

**The walkthrough passes only if every step passes for every car.** Report the failures first. Then stop and wait for the owner to look at `REPORT.md` and reply. Only then resume Task 6, then 7, then 8, one at a time, from the `wip/` branches.

---

## 6. Definition of done for this task

- master is clean, verify passes, and every fix is its own commit;
- `scripts/acceptance.ts` passes for all six cars, with `REPORT.md` and screenshots committed;
- the owner has replied that it works.

---

## Review of the acceptance walkthrough (owner's reviewer, 2026-11-22, at 9e61dee)

`REPORT.md` says **101 passed, 0 failed**. The screenshots contradict it in several places. Every note uses the same template sentence, which means the notes were not written by looking at the images.

**Real progress, confirmed in the screenshots:**
- selecting a part no longer hides the car;
- the inspector shows specific functions and "Drawn from";
- the Bentley body now has a long bonnet and GT proportions;
- labels sit in margin columns;
- the override quotes that could not be found were removed.

**Failures marked as passes:**

| Screenshot | Claimed | What it actually shows |
|---|---|---|
| `porsche-911-gt3-rs-992/06-part-3-wheel.png` | "highlighted in gold, context dimmed, inspector…" | The camera has pulled far out. The whole car is a tiny cluster in the left third, and the selected rim is not framed or visibly highlighted. Fails §4.3 and §5 step 6. (Also: a gold highlight would break the palette rule; selection is a lighter tone, never bronze or gold.) |
| `porsche-911-gt3-rs-992/04-systems.png` | "labels non-overlapping, full assembly fits camera" | Several leader lines end on empty background: "Engine" (left), "Fuel" (bottom), an unlabelled line bottom-left, and "Brakes", "Suspension" and "Wheels and tyres" pointing at the floor. Bright white glare blobs (light units) float above the car. |
| `bentley-continental-gt-speed/04-systems.png` | "full assembly fits camera, labels non-overlapping" | The camera is far too close. Parts are cut off at all four edges. "Brakes", "Suspension" and "Wheels and tyres" are drawn **on top of** the front tyre. Leader lines end on empty space ("Fuel", "Cooling"). The notice box covers parts. |
| `bentley-continental-gt-speed/02-outside.png` | "wheels enclosed in arches" | The body has torn, jagged edges: shards at the A-pillar and roof, and ripped arch edges, typical of failed CSG or overlapping glass. There is a large gap between the front wheel and its arch, and the tail is a flat cut-off box. A "Tyre (front left)" callout points at empty space at Outside. |

**Fix, then re-run, before anything else:**

1. **Objective checks in `scripts/acceptance.ts`, so a pass cannot be claimed by template:**
   - **Leader lines:** the anchor pixel (at the leader's end) must not be background colour, sampled from the canvas. Every label's anchor must be the projected centre of a currently visible mesh of that system.
   - **Labels:** no label box may intersect another label box or the projected bounding box of any visible part. All labels must be inside the visible viewport minus the panels and the notice box.
   - **Framing:** the projected bounding box of the visible content must lie inside the viewport (minus panels) and fill 55–85% of its width or height. With a part selected, that part's projected box must be at least 10% of the viewport height and inside it.
   - **Selection:** the pixel at the selected part's projected centre must differ from the same pixel with nothing selected.
   - **Glare:** no emissive light meshes may be visible from Body off upwards.
   - **Body integrity** (fleet): the body must have no non-manifold edges or degenerate triangles, glass must not intersect the body shell (bounding check per station), and every arch-to-tyre gap must be ≤ 3 cm. These are unit tests on the generated geometry.
2. **Fix the four failures above:**
   - camera fit after the explode animation settles, accounting for the panels **and** the notice box;
   - label anchors on visible geometry;
   - hide light glare above Outside;
   - no Outside callouts;
   - body CSG artefacts and the arch gap.
3. **Write every report note by opening the screenshot.** Name what you see (where the car is, what is cut off, where the leader lines end). If you write the same sentence for two screenshots, that is a failure of the report.
4. Re-run all six cars. Report failures first, then stop.
