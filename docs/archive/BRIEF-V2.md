# MASTER BRIEF V2: real car bodies, a real asset pipeline, a finished interface

> How to use: save this file as `docs/BRIEF-V2.md` in the Cardissect workspace (or paste it whole), switch to Planning mode, and send:
> "Read docs/BRIEF-V2.md in full. It replaces the reset brief and sections 5 and 10 of docs/BRIEF.md. Do Step 0 only, then stop and report in the format in section 9."

---

## 1. Decision

You asked whether to source a GLB or try a tighter parametric skin. **We are using real 3D models for car bodies. Do not write another procedural body.** Remove the lofted patches and the box body from the scene and park the code.

The site becomes a hybrid:

- **Body, glazing, lights, wheels, interior:** a licensed model per car, loaded as GLB and described by a manifest.
- **Mechanical systems the model lacks** (engine, transmission, suspension, brakes, cooling, structure): procedural, anchored to hardpoints measured from the model so they sit correctly inside it.
- **A car without an approved model has no 3D view.** It can appear in the fleet index as data only. No placeholders, no boxes.

I am sourcing the Porsche 911 GT3 RS (992) model. You do not need it to start: Steps 0 to 2 use a stand-in.

## 2. What the last round showed

Read this as a statement of facts, not blame. It is here so the same things do not happen again.

1. **The loft was one short pass.** `Porsche911LoftedSurfaces.ts` builds ten separate open sheets (roof 10x13 points, bonnet 7x11, wings 9x7, doors 5x6 and so on), about 500 points for the whole car, joined by straight segments, single-sided, with no shared edges, no thickness, no glazing and no lights. `BodyGenerator.tsx` still contains 26 boxes around them. Your verdict on the result was honest and correct. The conclusion "use a real model" stands.
2. **The GLB fallback is not built.** Your report said `GLBModelSlot.tsx` "is already built to ingest it, apply our PBR materials, and handle dissection tiers". The file is 106 lines. It scales every model so its longest side is 4.6 m regardless of the car, replaces every material with one ghost material at level 1 and never restores them, and has no parts mapping, no explode, no doors, no selection, no compression decoders. `GLBAssetModal.tsx` only accepts a browser upload into a blob URL. There is no `public/` folder in the project at all.
3. **Internals are still primitives.** `PowertrainGenerator.tsx` is 11 boxes and 13 cylinders. `ChassisSuspensionGenerator.tsx` is 20 boxes and 8 cylinders.
4. **The page claims things the product does not do.** `layout.tsx` metadata says "zero unverified numbers", "100% evidentiary verified", "CFD aerodynamic pressure mapping", "Pacejka tyre slip curves" and presents "ADS-2026" as a standard. It is our own coding scheme, and nothing has been verified.
5. **The document cannot scroll.** `globals.css` and `layout.tsx` lock the body to one screen with `overflow: hidden`. A scroll-driven landing page cannot exist in that shell.
6. **Step 1 of the reset was done properly.** `page.tsx` went from 63 KB to 22 KB and `STEP1_SINGLE_CAR_MODE` hides the other cars. Keep that.

## 3. Operating rules

These apply to every step.

1. **One step at a time.** Finish the step, meet its acceptance checks, report, stop. Do not start the next step until I say so.
2. **Evidence or it did not happen.** Every claim in a report points to a file path, a test name that passes, or a screenshot. Never say something is built, ready, verified or premium unless you exercised it in the browser in this step.
3. **Look before you report.** After any visual change, open the page with the browser agent, capture the screenshots listed in section 8, and write down at least three things that are still wrong. If you cannot find three, look harder.
4. **Two honest attempts, then escalate.** If an acceptance check fails, try a second, different approach. If it still fails, stop and tell me what you tried, with screenshots and options. Do not lower the bar and do not quit after one pass.
5. **No new scope.** No new HUD panels, simulation modules, vehicles or features outside the step. If you think something is missing, list it under "Proposals" in the report.
6. **Small files.** No component over 400 lines. Split by responsibility.
7. **Honest words.** No superlatives in UI copy, metadata, comments or reports. Describe what the thing does.
8. **Commit per step** with a plain message. Before starting, tag the current state `pre-v2`.

## 4. What I will provide

| Item | Where I will put it | Needed by |
|---|---|---|
| 911 GT3 RS (992) model, with its licence text | `assets-src/porsche-911-gt3-rs-992/` | Step 3 |
| Blender installed (only if the model is not GLB or glTF) | system | Step 3 |
| Models for car 2 and car 3 | `assets-src/<slug>/` | Step 9 |

`assets-src/` holds original downloads and is git-ignored. Only optimised output goes to `public/models/`.

Badge policy: manufacturer badges and wordmarks modelled on the car are **hidden by default** through the manifest. I may flip this later, so make it one flag.

## 5. Steps

### Step 0. Truth pass and cleanup

1. Tag `pre-v2`. Write `docs/STATUS.md`: a table of every user-facing feature with one of `works`, `broken`, `stub`, `parked`, each checked by opening it in the browser. Be blunt.
2. Park dead weight. Move every HUD, overlay and simulation module that is not used by the default 911 view into `src/_parked/` and make sure nothing imports them, so they leave the bundle. Keep `LongitudinalModel`, `powertrainDynamics`, `valvetrainKinematics` and the three stores. Park `Porsche911LoftedSurfaces.ts` and the box body.
3. Fix the shell. Remove the global scroll lock. Load fonts with `next/font` (Instrument Serif, Inter, JetBrains Mono) and confirm in computed styles that each face is applied. Rewrite `layout.tsx` metadata to describe the site truthfully. Remove every "verified" stamp and every claim listed in section 2 point 4. Rename "avionics" leftovers.
4. Create routes: `/` landing, `/garage` fleet, `/car/[slug]` workbench, `/about`, `/coding-system`. One persistent canvas mounted in the root layout so the model survives navigation.

Acceptance: `npm run build` and tests pass. Report bundle size before and after. `docs/STATUS.md` exists. Screenshot of each route, even if nearly empty.

### Step 1. Asset pipeline, built on a stand-in

Use the Khronos **CarConcept** sample (CC BY 4.0, `KhronosGroup/glTF-Sample-Assets/Models/CarConcept`) as the stand-in. It is a fictional car, so it never ships in the fleet. It exists to prove the pipeline.

Build these, in this order:

1. **`scripts/assets/inspect.ts`**: prints and saves `docs/assets/<slug>-inspect.md` with the node tree, mesh names, triangle count per mesh, materials, texture sizes, bounding box, up and forward axes, and a guess at which nodes are wheels, doors, glass and lights. Use `@gltf-transform/core` and `functions`.
2. **`scripts/assets/optimize.ts`**: `dedup`, `prune`, `weld`, texture resize to 2K maximum and WebP, Meshopt compression. Produces `public/models/<slug>/model.glb` and a second simplified file `model.low.glb` at roughly 40% of the triangles for low tiers. Never merge nodes that the manifest needs to address separately.
3. **Manifest**: `public/models/<slug>/manifest.json`, validated by a Zod schema in `src/types/modelManifest.ts`. It must hold:
   - `source`: title, author, URL, licence, attribution line, date obtained
   - `transform`: axis conversion, and scale derived from the vehicle record's real `lengthMM`, never a constant
   - `hardpoints`: four wheel centres, ground plane, engine and gearbox origins, seat reference, measured from the model
   - `roles`: node-name patterns mapped to `paint`, `glass`, `carbon`, `trim`, `rubber`, `brakeDisc`, `caliper`, `lightLens`, `lightEmissive`, `interior`, `underbody`, `badge`
   - `parts`: each entry links model nodes to a `partId` from the car's parts tree, with a system code, an explode axis, distance and order, and for closures a hinge pivot, axis and angle limits
   - `hide`: nodes to hide (badges by default)
   - `missing`: systems the model does not contain, which the procedural generators must supply
4. **`VehicleModel` component** replacing `GLBModelSlot`. It must:
   - load with drei `useGLTF` (Meshopt on), clone the scene, and build a part index from the manifest
   - keep every original material and restore it exactly when a mode ends
   - apply role materials from `MaterialLibrary`, with paint colour read from the vehicle record
   - **ghost mode**: an x-ray material with a fresnel rim so silhouette and shut lines stay readable, no sorting flicker while orbiting, glass and wheels handled deliberately
   - **explode**: per-part eased motion along manifest axes, staggered by order, fully reversible, driven by the existing explode slider
   - **closures**: doors, bonnet, engine cover and wing rotate about manifest hinges
   - **hover and select**: outline on hover, click to isolate, Esc to go up, using `three-mesh-bvh` for picking
   - **section planes**: clipping on X, Y and Z with stencil caps, as in the three.js `webgl_clipping_stencil` example
5. **`/lab/model?slug=`**: a development page that shows the model beside its node tree, with click-to-identify, so writing a manifest is fast.
6. **Attribution**: `/about` lists every model's attribution line from its manifest.

Acceptance: CarConcept loads through the pipeline. Ghost, explode, isolate, section and at least one closure all work and reverse cleanly. Transferred model size and frame rate are reported. Unit tests cover manifest validation and scale-from-length. Screenshots of each mode.

### Step 2. Studio, paint and camera

The model should look like a studio photograph before any interface goes on top.

- Lighting: drei `Environment` built from `Lightformer` strips (long overhead softbox, two side strips, a rear rim), not a remote preset. A dark floor with a soft, short reflection and grounded contact shadow. No visible grid in the default view.
- Paint: clearcoat with correct values per paint type. Solid colours are not metallic. Metallic and pearl paints get fine flake. Check normals and reflections flow cleanly across panels.
- Glass with real transmission, tinted correctly. Emissive lights. Tyres matte, calipers painted, discs satin.
- Tone mapping AgX or ACES, mild ambient occlusion (N8AO), bloom only on emissives. No vignette, no chromatic aberration.
- Camera: `camera-controls` with weighted easing, sensible distance limits, a default three-quarter view at eye height around a 50 mm equivalent lens, named views that fit the model with padding.
- Quality tiers through `detect-gpu` and drei `PerformanceMonitor`.

Acceptance: three-quarter front, three-quarter rear, side and top screenshots of CarConcept on an empty stage at 1440 x 900. Put the three-quarter front beside `docs/reference/step_5_shot_1_landing_hero.png` and beside a screenshot of a manufacturer's online configurator that you capture for comparison only. State plainly how ours compares.

### Step 3. Porsche 911 GT3 RS intake

When the model is in `assets-src/`:

1. Run `inspect` and judge the model against this checklist before doing anything else. Report pass or fail per line:
   - correct generation and variant (992 GT3 RS: swan-neck wing, bonnet nostrils, front wing louvres, centre-lock wheels)
   - doors, bonnet, engine cover, wing, wheels, calipers, discs, glass and lights are separate nodes
   - interior present
   - 150k to 500k triangles, no missing faces, no inverted normals, no doubled geometry
   - real-world proportions against the vehicle record: length, width, height, wheelbase, tracks within 1%
   - licence text present in the folder
   If it fails a line that cannot be fixed with a script, stop and tell me so I can source another.
2. If it is not GLB or glTF, convert with headless Blender (`blender -b -P scripts/assets/convert.py`). If Blender is missing, tell me. Do not improvise other converters.
3. Optimise, write the manifest, hide badges, set the paint from the record.

Acceptance: the four views at 1440 x 900, each beside a reference photo of the real car found in the browser (comparison only, never shipped). Doors, bonnet, engine cover and wing open on correct hinges. Wheels spin and steer about their true centres. Transferred size 12 MB or less, 60 fps on the default tier.

### Step 4. What is inside the 911

Procedural mechanical systems, anchored to manifest hardpoints, built to a **technical illustration** standard: clean, precise, colour-coded by system in muted tones with fine dark edge lines, like a cutaway drawing. Do not chase photorealism here. Do make every part recognisable.

Geometry rules:
- No raw box or plain cylinder may be visible in the final view. Everything has bevels or fillets.
- Use `LatheGeometry` for pistons, liners, discs, hubs, pulleys, flywheel and wheel bearings.
- Use `ExtrudeGeometry` with bevel for connecting rods, crank webs, calipers, brackets, uprights and gear profiles with real teeth.
- Use `TubeGeometry` along curves for exhaust primaries, intake runners, wishbones, anti-roll bars, coolant and brake lines, and a true helix for coil springs.
- Use `three-bvh-csg` for crankcases, heads and gearbox casings with bores, ports and ribs.

Systems for this car. Take every layout fact and dimension from Porsche technical sources and cite them. Where a dimension is not published, mark it estimated in the record.
- 20 Engine: crankcase, six barrels, pistons with rings and pins, rods, crankshaft, four camshafts, 24 valves with springs, timing drive, individual throttle bodies and plenum, exhaust manifolds and silencer, dry-sump tank, ancillaries.
- 30 Transmission: PDK casing, both clutches, two input shafts, gearsets, differential, driveshafts with joints.
- 40 and 45 Suspension and steering: double-wishbone front and multi-link rear with real arm shapes, uprights, coil-overs, anti-roll bars, rack, rear-axle steering actuators.
- 50 and 55 Brakes and wheels: use the model's where present, add what is missing.
- 60 Cooling: the central front radiator with its ducting through the bonnet, lines to the engine.
- 10 Structure: the body shell structure as a simplified but correct frame visible at level 1.

Level 3 motion must be kinematically correct: crank-slider piston motion, correct firing order and valve timing for a four-stroke, gear ratios from the record, all tied to simulated rpm from `LongitudinalModel`.

Acceptance: screenshots of levels 0, 1, 2 and 3, plus close-ups of the engine, one front corner and the gearbox. Every visible part is selectable and has a parts-tree entry. Nothing pokes through the body at level 0.

### Step 5. Workbench interface

Rebuild to the design system in section 6. Layout at 1440 x 900:

- Top bar, 56 px: wordmark left, car name in serif centre, route links right.
- Left panel, 320 px, collapsible: parts tree with search and system filters.
- Right panel, 360 px, appears only when a part is selected: name, system code, material, mass with confidence mark, source link.
- Bottom bar, 64 px: level stepper L0 to L3, explode slider, view presets, section toggle, run timeline.
- The model is never covered. Panels push the viewport, they do not float over it. At 1280 wide only one side panel may be open.
- Callouts: 8 px numbered dots with hairline leaders, label on hover, fixed pixel size at any zoom, hidden when occluded, maximum eight on screen.
- Command palette on Cmd/Ctrl+K, shortcuts from the original brief, view state in the URL.
- Mobile at 390 wide: model on top, one bottom sheet, level stepper always reachable.

Acceptance: section 8 screenshots for default, part selected, level 2 exploded, section active and palette open, at all three widths, with zero overlap, clipping or wrapping.

### Step 6. Landing page

A normally scrolling document with GSAP ScrollTrigger and Lenis, using the persistent canvas pinned behind the text. One camera path, authored per section:

1. Hero: the 911 at rest, one line of serif headline, one sentence, one button.
2. Level 0 to 3 as four pinned chapters. Scrolling drives the real ghost, explode and mechanism states, not a video.
3. Systems: the system codes as a quiet grid. Hover rotates the model to that system.
4. Driver's seat: a short run plays, the cluster responds.
5. Fleet: only cars with approved models, plus a text index of cars in preparation.
6. Method and honesty: where data and models come from, in three sentences.
7. Call to action into `/car/porsche-911-gt3-rs-992`.

Respect `prefers-reduced-motion` with a static version. Compare density and polish against the AeroDissect captures in `docs/reference/`.

Acceptance: full-page captures at 1440 and 390, plus a screen recording or frame sequence of the scroll. Lighthouse performance, accessibility and best practices 90 or higher on `/`.

### Step 7. Driver's seat

One run model (`LongitudinalModel`) drives the cluster, the timeline and the 3D model. One cluster styled for the 911. Three runs: standing start to top speed, 100 to 0, and a generic lap. Bring back a parked panel only if every number on it comes from the record or the run model. Otherwise it stays parked.

### Step 8. Data audit

For each car shown in the interface, open every cited page. A value is `published` only if that exact figure appears there. Otherwise `derived`, `estimated` or null. Report how many values changed per car. One URL pasted on every field does not count as sourcing.

### Step 9. Cars two and three

When I supply the models: Rolls-Royce Phantom VIII and Bugatti Chiron Super Sport, each through Step 3 intake, with generators parameterised for a front V12 saloon and a mid W16. Then propose how the fleet grows, in batches, as models arrive.

### Step 10. Ship

Quality tiers verified on a low-end laptop profile, keyboard and screen-reader pass, social cards rendered from the models, error and loading states designed, deploy to Vercel.

## 6. Design system

Adopt the existing "Direction B" tokens in `globals.css` as the only theme and delete Direction A.

- Colour: ground `#0b0907`, surface `#14110d`, raised `#1e1913`, text `#f9f5ed`, muted `#9c9284`, dim `#5c5448`, one accent `#c89d56`. The accent covers under 5% of any screen. No cyan, green, red, amber or blue utilities anywhere. The only saturated colour on screen is the car's paint. System colour-coding inside the 3D view uses a muted palette defined once in tokens.
- Type: Instrument Serif for display and car names, with italic for one emphasis word. Inter for interface text at 13 to 15 px. JetBrains Mono only for data values and 10 to 11 px uppercase labels with wide tracking. Tabular numerals. Proper units and thin spaces in numbers.
- Surfaces: 1 px hairline borders, radius 2 px, no glows, no blur, no gradients, no pills, no drop shadows on panels.
- Spacing on a 4 px grid. Generous margins on the landing page.
- Motion: 400 to 900 ms, `cubic-bezier(0.22, 1, 0.36, 1)`, nothing bounces.
- Copy: short, factual, sentence case. No "HUD", "metrology", "telemetry" or "digital twin" in visible text.

## 7. Budgets

- Landing interactive in under 2.5 s on fast 4G. First car visible in under 4 s.
- JavaScript for `/` under 300 KB gzipped excluding three.js. Parked code contributes zero.
- Per car: 12 MB or less transferred on the default tier, 5 MB or less on the low tier.
- 60 fps on the default tier, 30 fps minimum on the low tier.

## 8. Visual check, every step

Capture with the browser agent at 1440 x 900, 1280 x 720 and 390 x 844. Save to `docs/qa/step-<n>/`. For each capture answer in writing:

1. Does anything overlap, clip, wrap or run off screen?
2. Is every piece of text readable at AA contrast?
3. Is the model fully visible and the largest thing on screen?
4. Does any colour appear that is not in section 6?
5. Are there console errors or warnings?
6. Beside the named reference, where exactly is ours weaker?

## 9. Report format

```
STEP <n>: <name>
Done: <bullets, each with a file path, test name or screenshot path>
Acceptance: <each check, pass or fail, with evidence>
Still wrong: <at least three items, most serious first>
Numbers: <bundle size, model size, triangles, fps>
Blocked on: <what you need from me, or "nothing">
Proposals: <ideas outside this step, one line each>
```

No other prose. Then stop and wait.
