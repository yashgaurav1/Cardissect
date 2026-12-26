# Task 3: a real dissection engine — every system, every part, fast

Repo: Car Dissect. Finish `docs/PROMPT-ANTIGRAVITY-2.md` first; its rules (and those of `docs/PROMPT-ANTIGRAVITY.md`) still apply. Then do this.

## Why the owner is unhappy (verified 2026-11-20)

1. **There is almost nothing to dissect.**
   - The 3D body is CarConcept, a concept-car shell. Only **15 of its parts** are separable: doors, bonnet, 4 wheels, 4 discs, seats, steering wheel, cage, floor.
   - It has no engine, no gearbox, no electronics, no fuel system, no wiring.
   - Everything inside is drawn in code by three generators: about 25 distinct selectable parts.
   - There is **no electrical or electronic system, no fuel system, no braking hydraulics, no HVAC**.
   - So "explode the car into every part" cannot work, however good the UI is.
2. **It lags everywhere.**
   - The canvas renders continuously at 60 fps even when nothing moves (no `frameloop` setting), which heats laptops and steals CPU from the UI.
   - Ghosting uses blended transparency over many layers (overdraw).
   - Repeated parts (24 valves, 12 springs, pistons, gears) are separate meshes, each with its own edge outline.
   - Systems mount and build geometry when a level changes.
   - Testing in `npm run dev` is far slower again: always judge speed on `npm run build && npm start`.
3. **Explode is cosmetic.** Explode moves whole groups a fixed distance. There is no assembly hierarchy (car → system → assembly → part), so you cannot open the engine into its parts, then the valvetrain into valves and springs.

The goal of this task is a **dissection engine**: a hierarchical anatomy of the 911 with **at least 250 selectable parts across every system**, exploding cleanly level by level, at a smooth frame rate on a laptop with integrated graphics.

---

## Rules specific to this task

- **Honest geometry.** Parts drawn in code are "illustrative": the shape and placement are approximate, laid out from the record and from typical engineering practice. The inspector must say so for every such part. Only figures with a verified quote (see Task 2) are shown as published. Placement of electronics, harness routing and similar is **illustrative unless a source shows it**; never claim exact locations.
- **No copyrighted models.** Do not download or reproduce models from games or stores. All new geometry is procedural or from CC0/CC BY sources with a manifest.
- **Performance is a gate, not a goal.** Budgets in Phase 1 are enforced by `shots`. A commit that breaks a budget is not done.
- One system per commit. After each system: verify, journey, shots, and screenshots of that system at every level, looked at and described.

---

## Phase 1: performance foundation (before adding any parts)

1. **Render on demand.** `<Canvas frameloop="demand">`. Call `invalidate()` on camera movement (camera-controls `update` event), store changes that affect the scene, explode/closure tweens (until settled), and while the run or L3 mechanism is animating. Idle CPU near zero; prove it with a 5 s performance trace while idle.
2. **Instancing.** `InstancedMesh` for every repeated part (valves, springs, followers, bolts, pistons, rods, gear teeth sets, wheel studs, harness clips). Selection per instance through `instanceId`.
3. **Merge static geometry** per sub-assembly where parts are not individually animated (keep per-part ids via a vertex attribute or a picking buffer), to cut draw calls.
4. **Ghosting without transparency overdraw.** Replace blended transparent ghost materials with dithered or alpha-hash transparency (`alphaHash: true`) or a single back-face-culled fresnel pass with depth pre-pass. One transparent layer at most.
5. **Edges cheaply.** Drop per-mesh drei `<Edges>`. Use one post-process outline (normal/depth edge detect) or precomputed `EdgesGeometry` merged per system, shown only at "Parts" level.
6. **Build geometry once.** All procedural geometry is generated at build time into compact binary (`.bin` or GLB with Meshopt) per car and system, loaded lazily per level. No CSG or tube generation on the main thread at runtime.
7. **LOD.** Three tiers per system (full parts / merged system / hidden). Distance and level decide which is shown.
8. **Budgets (enforced by `npm run shots`, production build, this laptop's Intel UHD):**
   - First view of the car (cold, localhost): ≤ 2.5 s. Workbench interactive: ≤ 3 s.
   - Idle: no frames rendered after the camera settles.
   - Orbiting at the "Parts" level with everything visible: ≥ 55 fps at 1440×900; ≥ 30 fps on the low-end profile (4× CPU throttle, low tier).
   - Draw calls ≤ 300 and triangles ≤ 1.5 M at the heaviest level (log both).
   - Click to highlight plus inspector open: ≤ 100 ms (measure with `performance.now` around the handler).
   - Memory flat after 50 level/explode cycles.
   - `/car/[slug]` first-load JS ≤ 240 kB; 3D assets fetched per level, not all up front.

Report before/after for every budget. Do not continue to Phase 2 until all pass.

## Phase 2: one anatomy model (single source of truth)

Create `src/vehicles/porsche-911-gt3-rs-992/anatomy.json` (with a zod schema in `src/types/anatomy.ts`): a tree **car → system → assembly → sub-assembly → part**. Each node has:

- `id`, `name` (plain), `systemCode`, `parentId`, `kind` (`system | assembly | part`);
- `geometry`: one of `{ source: "glb", nodeNames: [...] }`, `{ source: "generator", generator: "valve", params: {...} }`, `{ source: "none", reason: "..." }`;
- `placement`: derived from manifest hardpoints and parent frames (never absolute magic numbers);
- `explode`: `{ axis | "radial-from-parent", distance, order }`, computed by default from the part's centroid relative to its parent's centroid; override only where needed;
- `visibleFrom`: the level at which it appears;
- `story`: optional reference into `stories.json`;
- `evidence`: optional references to record figures (verified only);
- `fidelity`: `"stand-in" | "illustrative" | "sourced-shape"`.

**Everything reads from this tree:** the parts list (as a collapsible tree with search), the 3D scene, hotspots, the inspector, the breadcrumb, URL state (`?node=`), and the tests.

Validator (`npm run validate:anatomy`, part of verify): every rendered mesh or instance maps to a node; every node is reachable; every `none` geometry has a reason; no two sibling parts overlap by more than 20% at full explode (bounding-box check); counts per system are printed.

## Phase 3: build every system (target ≥ 250 selectable parts)

Technical-illustration fidelity: clean, recognisable, correctly proportioned, muted per-system tones, all procedural through the existing shape library (lathe, extrusion, tube, CSG at build time). Parameters come from the record where published (bore, stroke, cylinder count, disc sizes, tyre sizes, wheelbase, track) and are otherwise labelled illustrative.

| System (code) | Parts to model (minimum) |
|---|---|
| Body (15) | Split every separable GLB node: bonnet, doors, roof, rear deck, front/rear panels, pillars, glass, lights, mirrors, underside. Add an illustrative swan-neck rear wing with DRS actuator and splitter/diffuser, labelled illustrative because the stand-in body has none |
| Structure (10) | Body-in-white frame: A/B/C pillars, roof rails, sills, floor, firewall, front and rear crash structures, rear engine cradle, cage tubes |
| Engine (20) | Crankcase halves, cylinder heads ×2, cam covers ×2, camshafts ×4, valves ×24, springs ×24, followers ×24, pistons ×6 with rings and pins, rods ×6, crankshaft, flywheel, timing chains and sprockets, oil pump, dry-sump tank and scavenge pumps, intake plenum, throttle bodies, runners ×6, air filter box, injectors ×6, fuel rail, ignition coils ×6, spark plugs ×6, alternator, A/C compressor, starter, engine mounts |
| Exhaust (35) | Headers ×2, collectors, catalytic converters, silencer, tailpipes, heat shields |
| Transmission (30) | Gearbox case, dual clutch pack, input shafts ×2, output shaft, gear pairs ×7 plus reverse, shift actuators, differential, half shafts ×2, CV joints ×4, gearbox mounts |
| Suspension and steering (40, 45) | Per front corner: upper and lower wishbones, upright, hub, wheel bearing, coil-over, anti-roll bar and drop link. Rear: five links per side, upright, hub, coil-over, anti-roll bar, rear-axle-steer actuators. Steering column, rack, tie rods |
| Brakes (50) | Discs ×4, calipers ×4, pads ×8, brake lines, master cylinder, brake booster, ABS/ESC hydraulic unit, wheel-speed sensors ×4 |
| Wheels (55) | Use GLB wheels; add centre-lock nuts and hubs |
| Cooling (60) | Centre radiator, fans, hoses, expansion tank, oil coolers, front side intakes |
| Fuel (70) | Fuel tank, pump module, filler neck, lines to the fuel rail |
| Electrical and electronics (75) | 12 V battery, engine control unit, gearbox control unit, body control module, fuse and relay boxes, main wiring harness routed as tubes along the tunnel and sills, engine harness, sensors (crank, cam ×4, knock, lambda ×4, temperature), headlight and taillight units, instrument cluster, central display, steering-wheel controls. **All placements labelled illustrative** |
| Interior (80) | Seats, belts, dashboard, pedals, steering wheel, cage (from GLB where present) |
| HVAC (85) | A/C condenser, evaporator box, blower, ducts |

If a part code is new, add it to the coding system and the record's parts tree with a null mass and "Not published" (no invented numbers).

## Phase 4: dissection that feels like taking the car apart

Levels, in plain words:

1. **Outside** — the closed car.
2. **Body off** — body panels lift away along their own axes; glass goes see-through; the structure and systems show.
3. **Systems** — each system separates from the others like an exploded catalogue drawing (engine back, gearbox forward of it, suspension corners outward, electronics up, cooling forward), with system labels in the margin.
4. **Parts** — the selected system (or all of them) explodes into its individual parts, ordered by assembly depth (covers first, then heads, cams, valves; casing first, then gears).
5. **Moving** — the mechanism runs from the run model: crank, pistons, valves, gears, differential, half shafts, wheels; steering lock and suspension travel demos.

**Interactions:**
- A continuous explode slider within each level.
- **Click a system to explode just that system** while the rest dims (dithered, not blended).
- Click a part to select it: highlight, camera frames it (computed from its bounding box, not hard-coded), inspector opens, breadcrumb "Car › Engine › Valvetrain › Intake valve 3".
- Double-click isolates. Esc steps up one level of the tree.
- Parts list is the same tree with search and system filters; selecting in either place stays in sync.
- Motion: one eased move (600–800 ms, no overshoot), staggered by assembly order (20–40 ms per step). Reduced motion: cut, no stagger.
- Labels: margin callouts with leader lines; never more than 8 at once; never over the paint or the part.

## Phase 5: proof

- `npm run validate:anatomy` prints part counts per system; the total must be ≥ 250 selectable parts.
- New `npm run dissect:check` (Playwright, production build):
  - steps through all five levels and each system's "Parts" explode, saving screenshots to `docs/qa/dissect/`;
  - clicks 30 random parts from the tree and checks highlight, inspector, breadcrumb, camera framing (part's bounding box inside the viewport, at least 10% of its height) and URL;
  - checks no sibling overlap at full explode;
  - records fps, draw calls, triangles, idle frame count and click-to-inspector latency per level into `docs/qa/dissect/metrics.json`.
- In `docs/FINAL-REPORT.md` (numbers generated):
  - a table of systems × parts modelled × fidelity;
  - budget results;
  - the screenshots for each level and for the engine, gearbox, front corner, brakes and electronics exploded;
  - what is still illustrative or missing.
- Look at every screenshot you produce and write one honest sentence on what is wrong with it. If you cannot find anything, look again.

## Questions for the owner (ask, then continue with everything else)

1. ~~Licensed detailed model?~~ **Decided 2026-11-20: stay procedural.** No purchasable 992 GT3 RS model has an engine or electronics, and store licences (editorial / IP-restricted, or a duty to stop end users extracting the file) do not fit a web viewer. Do not buy or download any car model. Make the procedural parts good enough to stand on their own.
2. Should the illustrative rear wing be shown on the stand-in body (labelled), or only in the parts list?
3. Add a GitHub remote so CI runs.
