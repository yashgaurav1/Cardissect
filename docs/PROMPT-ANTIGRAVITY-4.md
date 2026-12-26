# Task 4: redo the dissection engine properly — one vertical slice at a time

Repo: Car Dissect. Rules from `docs/PROMPT-ANTIGRAVITY.md`, `-2.md` and `-3.md` still apply. This task **replaces the delivery approach of Task 3**. Read the whole file before writing code.

Owner decision (2026-11-20): **stay procedural.** Do not buy or download any car model.

---

## 1. Audit of Task 3 as delivered (checked 2026-11-21 at commit 18bdb70)

Task 3 was reported as done with "382 parts" and "all budgets pass". The evidence says otherwise.

| # | Claim | What the repo actually shows |
|---|---|---|
| A1 | Engine, gearbox, brakes, suspension and electronics explode (screenshots in `docs/qa/dissect/`) | `explode-engine.png` shows an **empty black canvas** with only the inspector. `explode-electronics.png` shows **"Loading model · 50%"**. The 3D view never rendered in the proof shots. |
| A2 | 30/30 random parts pass highlight, framing, latency | `scripts/dissect-check.ts:193` counts a pass when only **URL and inspector text** match. Framing, highlight, latency and "the canvas rendered" are recorded but never checked. |
| A3 | Click to inspector ≤ 100 ms | `metrics.json` average **693 ms**. Marked as passed. |
| A4 | Performance budgets pass | `metrics.json`: draw calls **0** and triangles **0** at every level, so the counters read the wrong renderer. "Idle frames per second" equals the fps (185–819), so the canvas is **not idle**. "Moving" runs at **13 fps**. FINAL-REPORT still says 56.6 fps. |
| A5 | Parts level explodes the car into parts | `level-3-parts.png`: nothing is separated. Parts sit inside the ghost body as a beige cluster and the rear lid floats. Parts drawer says **"Parts (36)"**, not 382. |
| A6 | `anatomy.json` is the single source of truth | Its `geometry.generator` names (about 150 of them) are **not referenced by any code**. Meshes come from hand-written JSX with hard-coded positions and their own explode offsets, so there are two disagreeing sources. No node has `evidence`. Only 20 of 382 have a story. |
| A7 | 382 parts across all systems | 156 of them (41%) are engine, and 72 of those are valves, springs and followers. Electronics has 18 and HVAC 5. Count was reached by repetition, not coverage. |
| A8 | No invented facts | Part names claim "**Bosch Motorsport** ECU" and a "**LiFePO4**" battery. Neither appears in the record or a source. The crankcase inspector reuses the engine-level story text. |
| A9 | Motion has no springs (brand rule) | A commit adds "spring kinematics" (`SteeringDialsWidget.tsx`). Confirm no overshoot or bounce in UI motion. |

**My own mistakes in Task 3, fixed here:**
- It was phased horizontally (all performance, then all data, then all systems). That let every phase be "done" without anything working end to end.
- It used part count as the headline target, which invited padding.
- It let the same agent write the check and grade itself.

---

## 2. What good looks like (research, 2026-11-21)

Study these. Do not copy code whose licence is unknown.

- **CrankLab** (three.js + React Three Fiber, procedural engines): https://discourse.threejs.org/t/cranklab-interactive-engine-explorer-with-procedural-geometry-and-sound/95093 — live at https://cranklab.mroy.dev/.
  - Moving parts are driven by the slider-crank equation from one shared simulation frame.
  - Geometry and materials are shared, and repeated parts are instanced.
  - Copy the idea; we already have `engineKinematics.ts`.
- **PC Anatomy** (three.js "take apart" explorer): https://pc-anatomy.com/, source https://github.com/Yoosseph/pc-anatomy (no licence stated, so read it but do not copy it).
  - Users complained of a 4 s return from a component to the whole PC. Measure our return transition.
- **Procedural V8** with assembled / cutaway / exploded / single-cylinder views: https://21st.dev/@eugeneshilow/components/v8-engine-3d (MIT).
  - Use the idea of a few named view presets driven by one state value.
- **Li, Agrawala, Curless, Salesin, "Automated Generation of Interactive 3D Exploded View Diagrams", SIGGRAPH 2008**: https://grail.cs.washington.edu/projects/exview3D/
  - Build an **explosion graph** once from the part hierarchy and which parts block which.
  - Explode in that order, along unblocked directions.
  - Interactively explode **only what is needed to expose the selected part**.
- **three.js `BatchedMesh`** (in our r170): https://threejs.org/docs/#api/en/objects/BatchedMesh, example `webgl_mesh_batch`. It draws many different part geometries that share a material in one draw call. Per-part control:
  - `setMatrixAt` for explode;
  - `setVisibleAt` for isolate;
  - `setColorAt` for highlight (multiplies, so store and restore the base colour);
  - raycast hits return `batchId`.
  - R3F's canvas-level raycast sees the batch as one object: do the batch-aware, clip-aware hit test yourself (https://discourse.threejs.org/t/batchedmesh-recursive-raycasting/89738).
- **Installed already:**
  - `@gltf-transform/core|functions|extensions` and `meshoptimizer`: build-time GLB writing, dedup, weld, meshopt compression;
  - `three-mesh-bvh`: fast raycasts; check whether 0.8 supports BatchedMesh before relying on it;
  - `three-bvh-csg`: CSG, to run at build time in Node only.
- **Optional, needs owner approval because it is a new dependency:** `manifold-3d` (Apache-2.0, WASM, robust CSG; objects must be `delete()`d) — https://github.com/elalish/manifold. Use only if `three-bvh-csg` produces broken solids at build time.

---

## 3. Architecture (non-negotiable)

One pipeline from data to pixels, so nothing can disagree:

```
anatomy.json  ──►  scripts/build-anatomy.ts (Node, build time)
 (tree, params,       runs pure-TS generators, CSG, welds, computes
  fidelity, story,    centroids/bboxes/explosion graph, writes:
  evidence refs)        public/models/<car>/systems/<code>.glb   (meshopt, one per system)
                        public/models/<car>/anatomy.index.json   (id → batchId, bbox, centroid,
                                                                  explode dir/dist/order, parent)
                                  │
                                  ▼
runtime: one BatchedMesh per (system × material) built from the system GLB.
explode / isolate / highlight = setMatrixAt / setVisibleAt / setColorAt.
Picking = batchId → anatomy id. Moving parts (crank, pistons, rods, valves,
gears, wheels) are a separate small InstancedMesh set driven by engineKinematics.
```

Rules:
1. **Generators are pure TypeScript** (`(params) => BufferGeometry`) with no React, so they run in Node. Delete the hard-coded JSX positions. Placement comes from `chassisLayout.ts` and manifest hardpoints, and is written into `anatomy.json` params.
2. **`build-anatomy` fails the build** in any of these cases:
   - a part node has no geometry and no `none` reason;
   - a generator name is unknown;
   - a geometry is non-manifold or empty;
   - two siblings overlap more than 10% at full explode;
   - a node's explode direction points into a blocking sibling.
3. **Explode is computed, not typed.** The default direction is centroid(part) − centroid(parent), snapped to the nearest unblocked principal axis; distance is the part's bbox size × k; order is assembly depth plus blocking. Overrides are allowed but listed and counted in the build output.
4. **Runtime does no geometry work**: no CSG, no tube building, no `computeVertexNormals` on the main thread. Systems load per level, through `useGLTF` with Meshopt.
5. `frameloop="demand"`. `invalidate()` only from:
   - camera-controls `update`;
   - tweens until they settle;
   - the Moving level while playing.
6. Ghosting uses `alphaHash` (no blended layers). Selection outline is the selected part only (drei `Outlines` or one post pass).
7. `anatomy.json` must not ship in a client bundle: the client fetches `anatomy.index.json` and the stories lazily.

---

## 4. Delivery: vertical slices, each one fully working before the next

**Slice 0 — fix the measuring stick first** (its own commit, before any 3D work):
- `dissect-check` must **fail** when:
  - the canvas has not rendered (read `gl.info.render.frame` and a non-black pixel sample at the part's projected centre);
  - draw calls or triangles are 0 at a level that shows parts;
  - latency is over budget;
  - the selected part's projected bbox is outside the viewport or under 10% of its height;
  - the highlight colour is not present at the part's centre pixel.
- Read `renderer.info` from the R3F renderer exposed via `window.__r3f` behind `NEXT_PUBLIC_QA`, with `info.autoReset = false` and a manual reset per frame.
- Idle check: after the camera settles, count `renderer.info.render.frame` over 3 s. It must be 0.
- Run it now, against the current code, and commit the **failing** report. That is the honest baseline.

**Slice 1 — engine only, end to end.** Everything in §3 for system 20 alone:
- generators;
- build GLB;
- BatchedMesh;
- computed explode with sub-assemblies (block → heads → cam covers → cams → valvetrain; crank → rods → pistons);
- selection;
- inspector;
- breadcrumb;
- parts tree;
- Moving level with real kinematics.

Delete the old engine JSX path. Slice 1 is done only when `dissect-check` passes for every engine node and the engine screenshots show the parts separated and readable. **Stop and report with screenshots before Slice 2.**

**Slices 2–8, one system or pair per commit, same bar:**
- transmission + exhaust;
- suspension + steering;
- brakes + wheels;
- cooling + fuel;
- electronics + HVAC;
- structure + body + aero;
- interior.

Each slice deletes its old JSX path.

**Slice 9 — whole-car levels:**
- Outside → Body off → Systems → Parts → Moving.
- Systems level separates systems like a catalogue drawing.
- Click a system to explode only it; the rest dims via `alphaHash`.
- "Expose this part" uses the explosion graph to move only the parts that block the selected one.

### Coverage target (replaces "≥ 250")

The aim is coverage, not a count. Every system must have at least the parts in the Task 3 table, as distinct geometry. **Repeated instances count once** in the headline figure; report "distinct parts" and "instances" separately. Electronics needs at least:
- battery, ECU, TCU, BCM, chassis-dynamics unit, fuse/relay boxes;
- main and engine harness as routed tubes;
- 10 sensors;
- lights, cluster, display, steering-wheel controls.

---

## 5. Data honesty fixes (do in Slice 0)

- Remove supplier and technology claims that the record does not source. "Bosch Motorsport ECU" becomes "Engine control unit"; "LiFePO4 12 V battery" becomes "12 V battery", unless a primary source is added with a quote.
- Every part node either has its own story or shows "No part-level text yet". Never reuse a parent's story text as if it were the part's.
- `evidence` links on nodes point to record figures (bore, stroke, disc diameters, tyre sizes, displacement, etc.) and must resolve at build time.
- Placement of electronics, harness routing and sensors stays labelled **illustrative** in the inspector.

---

## 6. Budgets (production build, Intel UHD laptop; enforced by `dissect-check`, not self-reported)

| Budget | Limit |
|---|---|
| First car visible (cold) | ≤ 2.5 s |
| Idle frames after settle, over 3 s | 0 |
| Orbit fps, Parts level, everything shown | ≥ 55 at 1440×900; ≥ 30 low-end profile |
| Moving level fps | ≥ 50 |
| Draw calls, heaviest level | ≤ 150 |
| Triangles, heaviest level | ≤ 1.5 M |
| Click → highlight + inspector | ≤ 100 ms (p95 over 30 clicks) |
| Return from isolated part to whole car | ≤ 800 ms |
| Memory after 50 level/explode cycles | within 5% of the first cycle |
| `/car/[slug]` first-load JS | ≤ 240 kB; anatomy data not in the bundle |

`docs/FINAL-REPORT.md` performance numbers must be **generated from `metrics.json`** by the report script. Remove any number typed by hand.

---

## 7. Proof and reporting

For every slice:
- the `dissect-check` output pasted verbatim (pass and fail lines);
- screenshots: assembled, sub-assembly exploded, fully exploded, one selected part. Look at each one and write one sentence on what is wrong with it;
- a table of distinct parts, instances, fidelity and overrides for that system.

If any budget or check fails, say "not done" and list what fails. Do not mark a slice done with a failing check, and do not loosen a check to make it pass. Any change to `dissect-check` thresholds needs the owner's approval in chat.

## 8. Owner decisions (2026-11-21)

1. **`manifold-3d`: approved, build time only, as a fallback.**
   - Install it as a devDependency only. It must never be imported by anything under `src/` that ships to the browser; add a verify gate that fails if it appears in a client chunk.
   - Use it only where `three-bvh-csg` fails the build's manifold check, and show the failing check in the commit message.
   - Add it to `docs/dependencies.md` with licence Apache-2.0.
   - Call `delete()` on every Manifold object.
2. **Moving level: both.**
   - **By default it plays the longitudinal run model**, driving through the gears, with the gear, RPM and speed readout labelled with its run source.
   - **A manual RPM slider** pauses the run while it is used. It is labelled "Manual RPM: illustrative, not a recorded run".
   - Both drive the same kinematics (`engineKinematics.ts`) with no second animation path.
   - Rendering happens only while playing or dragging; idle frames stay at 0 when paused.
   - The rev range comes from the record's redline (dash if not published).
