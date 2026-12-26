# Task 7: crystal-clear outside and inside views of every car, fully furnished

Repo: Car Dissect. Start from the latest commit. Run this **after or alongside** `docs/PROMPT-ANTIGRAVITY-6.md`: Task 6 fixes measurement, bugs and performance, and this task must not break any of its budgets. All rules from tasks 1–6 still apply unless changed here.

**What the owner wants, in their words:** "crystal clear outside and inside view of all the cars and design all in the full furnished way". Find every piece of information, data and imagery that can legally be used, and build it.

**Read this first: what is and is not possible, legally and honestly.**

- **Exterior.** A crystal-clear exterior of a *real* car (a recognisable Ferrari F40, not a generic shape) needs one of two things:
  - a 3D model of that car under a licence that allows web display;
  - drawings and dimensions precise enough to sculpt it, which manufacturers do not publish under an open licence.
- **What happens without that.** Where no such model exists, a car keeps an **improved illustrative body**, clearly labelled. Never pretend it is the real car.
- **Interior.** It can be *fully furnished* for every car with a procedural interior kit: seats, dash, wheel, pedals, console, door cards, carpets, displays and roll cage. It is driven by each car's record (seat count, driver position, category) and finished with CC0 materials. Like the illustrative body, it is labelled illustrative unless it comes from an approved model of that car.
- **Photographs** of the real cars can be shown in a gallery when their licence allows it, with credit. They are the honest way to show what each car really looks like.

---

## 0. Owner decisions needed before downloading anything

Ask these at the start. Do Phases A–B (research only) while waiting.

1. **Free CC BY models of real cars.** On 2026-11-20 the owner said "stay procedural, buy nothing". This task asks for real exteriors, which reopens the question. Proposal:
   - allow free CC0 or CC BY 4.0 models of real cars;
   - each must pass the provenance audit in §2.3;
   - each must be approved by the owner **one model at a time** before download;
   - logos and badges are removed;
   - each is labelled "3D model by <author>, CC BY 4.0. Independent model, not manufacturer data."

   **Never** paid, NC, ND, editorial or "royalty-free store" models, and never game rips.
2. **Photo licences.** Default: CC0, public domain and CC BY only. Should **CC BY-SA** photos from Wikimedia Commons also be allowed? Rules if yes:
   - shown unmodified;
   - credited with author, licence and source link;
   - no crops or edits, because ShareAlike would apply to modified versions.
3. **Sketchfab access.** Downloading via the Sketchfab API needs an account token. The owner provides it as an environment variable (`SKETCHFAB_TOKEN`) or downloads approved models themselves. Never put the token in code, logs or commits.

---

## 1. Rules for this task

1. **Licences.** Allowed:
   - models: CC0 or CC BY 4.0 (and CC BY-SA *only* if the owner approves);
   - textures, HDRIs and materials: CC0 (Poly Haven, ambientCG) or CC BY;
   - code: MIT, Apache-2.0, BSD or ISC.

   Record every asset in `docs/dependencies.md` and in an `ASSETS.md` per car (source URL, author, licence, date checked, changes made).
2. **Provenance.** A "CC BY" label on Sketchfab does not prove the uploader had the right to license it. Many real-car models are ripped from games (Forza, Gran Turismo, Assetto Corsa, Need for Speed, Project CARS). Reject any model that fails §2.3. When in doubt, reject it and say why.
3. **No brand badges.** Remove logos, badges, licence plates and trademarked emblems from models and textures (AGENTS rule). Marque and model names appear in typography only.
4. **Honesty labels everywhere.** Every 3D view states one of:
   - "Licensed model of this car (author, licence)";
   - "Stand-in body (CarConcept, CC BY 4.0)";
   - "Illustrative body from published dimensions".

   Interiors follow the same rule.
5. **No invented data.** Interior figures (seat count, driver side, display count, cage) come from the record or a cited source, or are labelled "typical".
6. **Performance budgets from Task 6 §5 still apply.** Pretty but slow is not done.
7. **Evidence:** every item needs command output plus screenshots you have looked at, each with one honest sentence on what is still wrong.
8. Do not push or deploy. Do not delete `src/_parked/` or `src/data/`. One item per commit.

---

## 2. Phase A: research every car (no downloads; output is a table)

Create `docs/research/car-assets.md` with one row per car (all 60).

### 2.1 3D model candidates (Sketchfab first)

- Use the **Sketchfab Data API v3** search (`https://api.sketchfab.com/v3/search?type=models&q=<make model>&downloadable=true`). Filter by licence (`cc0`, `by`) and record each result's `license`, `user`, `faceCount`, `vertexCount`, `publishedAt` and `downloadCount`. Docs: https://docs.sketchfab.com/data-api/v3/index.html
- Search terms per car: make + model + generation and common nicknames (e.g. "992 GT3 RS", "F40", "Chiron Super Sport").
- **Known candidate checked 2026-11-21, not approved:** "Porsche 911 GT3 RS" by musiss: https://sketchfab.com/3d-models/porsche-911-gt3-rs-73a595bff7d5498fa1891c4a78787d26
  - Licence field: CC Attribution 4.0. Downloadable (OBJ, FBX, glTF). About 369k triangles.
  - The description claims a cockpit. Tags: "vehicle", "porsche911". No game named.
  - **Run the full §2.3 audit before proposing it.**
- **Licence-field conflict example:** "Lotus 7" by britdawgmasterfunk: https://sketchfab.com/3d-models/lotus-7-cc0-fb54f03709894f31897b228391449cf5
  - The title says CC0 but the licence field says CC BY 4.0. **The licence field wins.**
  - It has a full interior, but at 2.9M triangles it is too heavy as-is, and it uses procedural Blender materials that need baking.
  - It is not in our fleet; it is a reference only.
- Also check:
  - Khronos glTF Sample Assets (https://github.com/KhronosGroup/glTF-Sample-Assets; per-asset licence in each folder's `metadata.json` and `.reuse`);
  - Smithsonian Open Access 3D (https://3d.si.edu, CC0 items);
  - Poly Pizza (https://poly.pizza, CC0 and CC BY low-poly; reference only);
  - BlendSwap (check each licence).

### 2.2 Columns per candidate

| Column | Content |
|---|---|
| car | registry id |
| url, author | |
| licence | exact field text |
| downloadable | yes/no |
| formats | |
| triangles | |
| interior | none / basic / furnished, judged from the renders |
| separable parts | doors, bonnet, wheels, interior as separate nodes? |
| provenance | pass / fail / unsure, with reasons |
| fixes needed | badges, plates, scale, pivot, materials |
| proposed | yes/no |

### 2.3 Provenance audit (all must pass)

- [ ] The uploader's other uploads are not a pattern of exact game-car rips (look for "Forza", "GT7", "Assetto", "NFS" or "ripped" in titles, comments or tags).
- [ ] The texture atlases and file names do not contain game naming (e.g. `_lod0`, `Forza`, `GT_`, `ac_`, `skin_`, `livery_`).
- [ ] The description or comments do not mention "extracted", "ported from" or "game model".
- [ ] A reverse-image check of the main render against game screenshots finds no match (do it, and note the result).
- [ ] The licence field, not the title, says CC0 or CC BY 4.0.
- [ ] No NC, ND or "editorial" note anywhere on the page.
- [ ] The uploader states it is their own work, or has a credible portfolio. Note what you found.

### 2.4 Photo candidates (Wikimedia Commons)

- Use the MediaWiki API (`https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=<make model>`, then `prop=imageinfo&iiprop=extmetadata|url`). Read `LicenseShortName`, `Artist`, `Credit` and `UsageTerms` for every file.
  - API docs: https://www.mediawiki.org/wiki/API:Imageinfo
  - Reuse guide: https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia
- For each car, find up to 6 photos: front three-quarter, rear three-quarter, side, **interior or dashboard**, engine bay, and a detail.
- Record title, author, licence, URL and whether it shows identifiable people or number plates (avoid those or blur plates **only if** the licence allows modification).
- Category names vary. The direct category `Porsche 911 GT3 RS (992)` returned 404 on 2026-11-21, so use search, not guessed category URLs.
- **Manufacturer press images** (newsroom.porsche.com, media.ferrari.com, etc.) are usually editorial-use-only. **Do not host them.** At most, link to the press page from the specifications page.

### 2.5 Interior facts per car (from the record and cited sources only)

Record these, each with a source and quote:
- seat count and layout (2, 2+2, 4, 5, 1+2 centre seat such as the McLaren F1);
- driver position;
- roll cage or clubsport package;
- number of screens;
- gear selector type (manual gate, paddles, column, rotary);
- steering wheel shape (round or yoke);
- trim materials the manufacturer publishes (carbon shell seats, Alcantara, leather).

If a fact isn't found, it is "typical for category", labelled.

**Stop and report** with the table, the counts (cars with an acceptable model candidate, cars with usable photos, cars with interior facts), and the list of models proposed for approval.

---

## 3. Phase B: rendering quality ("crystal clear") for every car

Everything here is procedural or CC0 and needs no owner approval.

1. **Studio lighting from CC0 HDRIs (Poly Haven, licence CC0: https://polyhaven.com/license):**
   - `monochrome_studio_02`: soft octabox and softboxes; the default for paint.
   - `ferndale_studio_03`: warm cove; an option for the white backdrop.
   - `cyclorama_hard_light`: crisp; use sparingly.

   Ship 1K–2K `.hdr` or prefiltered KTX2 versions, self-hosted (CSP allows no remote HDRs). Keep drei `Lightformer` strips for shaped highlights along the body.
2. **Car paint:**
   - `MeshPhysicalMaterial` with `clearcoat: 1`, `clearcoatRoughness` around 0.03–0.08, base `metalness` around 0.5–0.9 for metallic paints, and `roughness` around 0.25–0.4;
   - optional flake normal map (CC0 or procedural);
   - references: three.js `webgl_materials_car` (credits "Ferrari 458 Italia model by vicent091036"; **do not reuse that model**, its licence is not stated on the example) and `webgl_materials_physical_clearcoat`.
   - The paint stays the only saturated colour.
3. **Glass:** see-through windscreen and side glass with low roughness and an environment reflection. Use `MeshPhysicalMaterial` `transmission` only at the high tier (it is expensive); a thin, slightly reflective transparent material at other tiers.
4. **Tone mapping and colour:** `AgXToneMapping` or `NeutralToneMapping` (three r170) with correct sRGB output. Compare both in screenshots on white and dark backdrops, and pick one.
5. **Shadows and grounding:**
   - drei `AccumulativeShadows` + `RandomizedLight` for a soft studio shadow that bakes once per level change;
   - or `ContactShadows` re-baked after mount.
   - No grey slab (Task 6 §4.10).
6. **Ambient occlusion and antialiasing:**
   - N8AO (https://github.com/N8python/n8ao; check the licence) or the postprocessing SSAO at high tier only;
   - SMAA or MSAA;
   - must keep ≥ 55 fps at high tier and be off at low.
7. **Hero stills, path-traced, build time.** For each car:
   - render 3 stills (front three-quarter, rear three-quarter, interior from the driver's door) with `three-gpu-pathtracer` (https://github.com/gkjohnson/three-gpu-pathtracer, MIT) in a Playwright script;
   - save AVIF/WebP;
   - use them on the garage cards, the landing page and social cards.

   This gives "crystal clear" images without slowing the live viewer. Label them the same way as the 3D view.
8. **Textures:** KTX2/Basis (`@gltf-transform/functions` `toktx` or `textureCompress`), meshopt geometry, mip-mapped; anisotropy 4–8 at high tier.
9. **Resolution:** DPR up to 2 at high tier, 1.5 at medium, 1 at low; resolution follows `PerformanceMonitor`.

---

## 4. Phase C: the outside view, per car

For each car, in this order of preference:

1. **An approved licensed model of the car** (§0.1, §2.3).
   - Import pipeline (`scripts/import-model.ts`):
     - glTF in;
     - remove badges, plates and logo textures;
     - scale to the published length (and check the wheelbase within 2%);
     - Y up, nose to −Z, wheels on the ground;
     - split into named nodes: body, doors L/R, bonnet, boot or engine cover, glass, wheels ×4, discs ×4, calipers ×4, interior parts;
     - pivots for closures;
     - meshopt + KTX2;
     - two LODs (high ≤ 300k triangles, low ≤ 80k);
     - a manifest like the 911's (`public/models/<id>/manifest.json`) with transform, hinges, roles, materialRoles, parts → parts-tree ids, `standIn: false`, licence and attribution.
   - Update `src/data/approvedModels.ts`. The car's workbench then uses the GLB body with the fleet mechanical systems inside, as the 911 does.
2. **No acceptable model: an improved illustrative body** (upgrade `src/vehicles/fleet/fleetGeometry.ts` `bodyEnvelope`):
   - category profiles: hypercar, mid-engine coupé, front-engine GT, SUV, saloon, roadster, classic racer (curves fitted to published length, width, height, wheelbase, overhangs and ground clearance only);
   - real wheel arches cut around the tyres;
   - a separate glasshouse (windscreen, side and rear glass) with glass material;
   - shut lines as subtle grooves;
   - separate doors, bonnet and engine cover nodes so closures can open;
   - headlight and taillight units as recessed shapes with a neutral emissive at Outside only;
   - a splitter and wing only when the record's `aerodynamics.activeElements` or a cited override says so;
   - clearcoat paint and the §3 lighting.
   - **Never shaped from blueprints or photos of the real car** (copyright and design rights). It stays a neutral, well-made envelope with the label "Illustrative body from published dimensions".
3. **Photo gallery** (if photos were found in §2.4): a "Photos" tab beside the 3D view with the licensed photos and full credit lines under each. This is where users see the real car's styling.

Closures work on every car:
- doors (conventional, dihedral, butterfly, gullwing, scissor, from the record's door type or an override with a source; otherwise conventional, labelled);
- bonnet and engine cover;
- eased motion with no overshoot.

---

## 5. Phase D: the inside view, fully furnished, per car

Build `src/vehicles/fleet/interior/` as a procedural interior kit (lathe, extrusion, tube and build-time CSG; no box or cylinder primitives), parameterised by the §2.5 facts:

| Element | Detail |
|---|---|
| Seats | Bucket shells with side bolsters and harness slots for track cars; comfort seats with headrests for GT/SUV/saloon; 2, 2+2, 4, 5 or a central driver seat. Stitching via normal map (CC0). |
| Belts | 3-point belts, or 6-point harness for clubsport/track records. |
| Dashboard | Main moulding, instrument binnacle, centre stack, air vents (louvres), glovebox line, speaker grilles. |
| Displays | Instrument cluster and centre screen(s), sized by the record's screen count or "typical". Show the run's live speed and rpm on the cluster at the Moving level (existing `DriverClusterDock` data). |
| Steering wheel | Rim, spokes, centre pad (no logo), paddles if the gearbox is DCT or sequential, a yoke only if sourced. |
| Pedals | 2 or 3 pedals by gearbox type, footrest. |
| Gear selector | Gated manual shifter for manual records, PRND buttons or rotary for automatics, none if column. |
| Centre console | Cupholders, start button and selector, armrest. |
| Door cards | Pull strap (track) or handle and armrest (GT), speaker. |
| Floor | Carpet, or bare carbon floor for track records. |
| Roof | Headliner, sun visors, rear-view mirror. |
| Roll cage | Only where the record or an override says clubsport or cage. |
| Rear | Rear seats, bench or luggage shelf by seat layout. |

Materials (CC0 from ambientCG https://ambientcg.com and Poly Haven textures https://polyhaven.com/textures):
- leather, Alcantara or suede, carbon weave, brushed aluminium, rubber and plastic grain;
- the dark interior palette from the brand kit, **no saturated trims** (paint only).

Inside camera:
- an "Inside" camera preset (driver's eye point from seat position and height) and an "Open door" view;
- orbit is clamped inside the cabin;
- the field of view is around 60° inside;
- glass becomes nearly clear from inside.

Every interior part is selectable, appears in the parts tree (systems 80 Interior and 85 HVAC) and has an inspector entry, a "General function" line and the "Illustrative / typical" labels.

---

## 6. Phase E: design of the workbench and pages around the views

1. **Workbench views bar:** Outside · Inside · Body off · Systems · Parts · Moving, plus a Photos tab when photos exist. The current level tabs are extended, not duplicated.
2. **Attribution strip** under the viewport, always visible and readable on white and dark: model credit or "Illustrative body", photo credits when in the Photos tab, and "Specifications and sources".
3. **Garage cards** use the path-traced hero still (§3.7) with the same label as the 3D view.
4. **Landing page:** the 911 hero stays. Add a row of 3–6 hero stills from approved licensed models (if any), otherwise illustrative stills, labelled.
5. **Specifications page:** link to the 3D view, the Photos tab and the press page (link only).
6. **Design rules:** the brand kit outside the viewport; a white studio inside the viewport by default (owner decision), with the dark toggle kept. Typography: Instrument Serif / Inter / JetBrains Mono. No glows; motion eased with no overshoot.

---

## 7. Phase F: proof

1. `npm run verify` passes. Paste it.
2. `dissect-check` (Task 6) passes for the 8 test cars on the real GPU with the new materials and interiors, including fps, draw calls and cold start.
3. For each of the 8 test cars, screenshots of:
   - Outside (white), Outside (dark), Inside driver view, Inside open door;
   - Photos tab, Body off, Parts;
   - the path-traced hero.

   One honest sentence each.
4. A licence audit script (`npm run audit:assets`) that fails if any file in `public/models`, `public/photos` or `public/hdri` lacks an `ASSETS.md` entry with a URL, author, licence and date.
5. Generated report table: car, outside source (licensed / stand-in / illustrative), interior source, photo count, licences, fps, draw calls.

---

## 8. Reference list (checked 2026-11-21 unless marked "check")

**3D models and licences**
- Sketchfab Data API v3: https://docs.sketchfab.com/data-api/v3/index.html
- Sketchfab licences explained: https://help.sketchfab.com/hc/en-us/articles/201368629 (check)
- Candidate, not approved: Porsche 911 GT3 RS by musiss, CC BY 4.0: https://sketchfab.com/3d-models/porsche-911-gt3-rs-73a595bff7d5498fa1891c4a78787d26
- Licence-field example: Lotus 7 by britdawgmasterfunk, field CC BY 4.0: https://sketchfab.com/3d-models/lotus-7-cc0-fb54f03709894f31897b228391449cf5
- Khronos glTF Sample Assets (current stand-in CarConcept; per-asset licences): https://github.com/KhronosGroup/glTF-Sample-Assets
- Smithsonian 3D (CC0 items): https://3d.si.edu (check per item)
- Creative Commons licences: https://creativecommons.org/licenses/by/4.0/ and https://creativecommons.org/licenses/by-sa/4.0/

**Photos**
- Commons reuse guide: https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia
- Commons credit lines: https://commons.wikimedia.org/wiki/Commons:Credit_line
- MediaWiki imageinfo API (licence metadata): https://www.mediawiki.org/wiki/API:Imageinfo

**Lighting, materials, textures (CC0)**
- Poly Haven licence (all CC0): https://polyhaven.com/license
- Poly Haven studio HDRIs: https://polyhaven.com/hdris/studio (`monochrome_studio_02`, `ferndale_studio_03`, `cyclorama_hard_light`)
- Poly Haven textures: https://polyhaven.com/textures
- ambientCG (CC0 materials): https://ambientcg.com

**Rendering code (MIT unless noted)**
- three.js car paint example: https://threejs.org/examples/webgl_materials_car.html (technique reference only; model credited to vicent091036, licence not stated, do not reuse)
- three.js clearcoat: https://threejs.org/examples/webgl_materials_physical_clearcoat.html
- three.js transmission: https://threejs.org/examples/webgl_materials_physical_transmission.html
- drei (Environment, Lightformer, AccumulativeShadows, ContactShadows, PerformanceMonitor, CameraControls): https://github.com/pmndrs/drei
- react-postprocessing: https://github.com/pmndrs/react-postprocessing
- N8AO ambient occlusion: https://github.com/N8python/n8ao (check licence)
- three-gpu-pathtracer (hero stills): https://github.com/gkjohnson/three-gpu-pathtracer
- glTF Transform (meshopt, KTX2, simplify): https://gltf-transform.dev
- meshoptimizer: https://github.com/zeux/meshoptimizer

**Inspiration only (do not copy code or assets whose licence is unknown)**
- CrankLab, procedural engine explorer: https://discourse.threejs.org/t/cranklab-interactive-engine-explorer-with-procedural-geometry-and-sound/95093
- PC Anatomy, take-apart explorer: https://pc-anatomy.com (source https://github.com/Yoosseph/pc-anatomy, no licence stated)
- 4x4 Builder, R3F configurator: https://discourse.threejs.org/t/4x4-builder-off-road-vehicle-configurator/20428
- Li, Agrawala, Curless and Salesin, interactive exploded views (SIGGRAPH 2008): https://grail.cs.washington.edu/projects/exview3D/
- Blender NPR procedural car generator (parameter ideas for body profiles): https://blenderartists.org/t/procedural-npr-car-generator/1645186

---

## 9. Stop points

1. After Phase A: the research table and the models proposed for approval. **Wait for the owner to approve models one by one.**
2. After Phase B: lighting and paint on 3 cars, white and dark.
3. After the first two approved models are imported (or, if none are approved, after the improved illustrative body on 3 cars).
4. After the interior kit on the 8 test cars.
5. Final: everything in §7.

At every stop, report what is still rough, in plain language.
