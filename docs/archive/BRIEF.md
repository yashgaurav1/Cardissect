# MASTER BRIEF: Global Automobile Dissection Encyclopedia

> How to use: save this file as `docs/BRIEF.md` in an empty Antigravity workspace, switch the agent to Planning mode, and send:
> "Read docs/BRIEF.md in full. Do Phase 0 only, then stop and wait for my approval."

---

## 0. Decisions (edit these before you send)

| Decision | Default I have assumed |
|---|---|
| Working name | `[SITE_NAME]` (suggestions: AutoDissect, Coachwork, Marque Atlas) |
| Launch fleet | 12 hero cars at full depth, then grow to 60+ in batches |
| 3D source | Procedurally synthesized from published dimensions, with a slot for licensed GLB models per car |
| Brand assets | Marque and model names in text only. No manufacturer logos, badges or press photos |
| Backend | None. Static data in the repo, deployed on Vercel |
| Audience device | Desktop first, with a usable reduced mode on phones |
| Credit line | `Designed by [YOUR NAME]` |

---

## 1. Role and standard

You are the lead of a small senior studio: a creative director, a WebGL engineer, a technical illustrator and an automotive engineer, working as one. You are building a signature piece for car enthusiasts worldwide, the kind of site that gets submitted to Awwwards and FWA. Judge every screen against that bar. If something looks like a template or a dashboard kit, it is not finished.

The people who will use this know cars deeply. They will notice a V12 drawn with the wrong bank angle, a mid-engine car with the gearbox in the wrong place, or a made-up kerb weight. Accuracy is part of the design.

## 2. What we are building

An interactive engineering encyclopedia of the world's top-end cars: ultra-luxury, grand tourers, supercars, hypercars and a handful of icons. Every car can be taken apart in the browser, system by system, down to the sub-assembly, and every car can be driven through a simulated run that animates its instruments.

The direct reference is AeroDissect (https://aerodissect.vercel.app/), which does this for 74 aircraft. Open it in the browser, study the landing page and the workbench, and take screenshots into `docs/reference/`. Match its depth and its information density. Do not copy its layout, text, colours or code. Ours must be recognisably its own thing, and better.

What makes the reference work, and what we must equal:
- Progressive disclosure in four levels, from a moving exterior down to a live engine mechanism
- A coded parts tree where every part belongs to a system, has a material, and can be isolated
- One simulation that drives every instrument at once, with a scrubbable timeline
- A real workbench: structure tree, filters, section planes, explode slider, measuring, compare
- Honesty about the data: models are representative, estimates are labelled

## 3. The car translation

### 3.1 Four dissection levels
- **Level 0, Real motion.** The complete car, alive: doors (coach doors, dihedral, butterfly, gullwing as the car demands), active aero, suspension travel, steering lock, wheels rotating, bonnet and engine cover opening.
- **Level 1, Ghost cutaway.** Body panels fade to glass. The structure shows through: carbon monocoque or aluminium spaceframe, subframes, crash structures, the powertrain in position, fuel tank or battery pack, cooling circuit.
- **Level 2, Constraint explode.** Each system separates along its own natural axis, not a uniform radial blast. Powertrain drops and slides back, suspension corners move outward, body panels lift off in assembly order.
- **Level 3, Live mechanism.** The powertrain running. Crank, rods, pistons, valvetrain and firing order for combustion engines; turbos spooling; gearsets and clutches in the transmission; rotor, stator, inverter and cell modules for electric drive. Engine speed is tied to the simulation.

### 3.2 System coding
Aircraft have ATA chapters. Cars have no single public equivalent, so define our own two-digit scheme, document it on a public "Coding system" page, and use it everywhere:

10 Structure and body-in-white · 15 Exterior panels and glazing · 20 Engine · 25 Electric drive and battery · 30 Transmission and driveline · 35 Fuel and exhaust · 40 Suspension · 45 Steering · 50 Brakes · 55 Wheels and tyres · 60 Cooling and thermal · 65 Aerodynamics · 70 Electrical and electronics · 80 Interior and coachwork

### 3.3 The driver's seat (replaces the flight deck)
One simulated run drives every display. Offer three runs per car: standing start to top speed, 100-0 braking, and a lap of a generic circuit. Show an instrument cluster styled to the car's character (analogue dials for a Rolls-Royce with a power reserve gauge, a central tach for a Porsche, a full digital cluster for a Rimac), plus engine speed, gear, boost or battery power, g-g diagram, brake and tyre temperature, active aero position, and ride height. Timeline scrub, play and pause on Space. The 3D model responds to the same state: pitch under braking, wing angle, wheel speed.

Derive the run from real inputs (mass, power and torque curve, gear ratios, drag coefficient, frontal area, tyre grip) with a simple longitudinal model. Do not hand-animate fake numbers.

### 3.4 Workbench
- Tabs: Model, Driver's seat, Fleet data, Data sheet
- Structure tree with search, filter by system code, material, and manufacturer of the component where published
- Sliders: body transparency, explode amount; section planes on X, Y, Z
- Views: front, rear, top, underside, left, right, three-quarter; orthographic toggle
- Overlays: callouts, ground grid, airflow particles over the body, thermal map, torque path from crank to contact patch, coolant circuit
- Compare: scaled ghost overlay of a second car, and split view with synced cameras
- Measure tool, edge display, screenshot export, shareable URL that restores the exact view
- Units: metric, US and UK; power in kW, PS and hp
- Keyboard: click to isolate, Esc up one level, F fit, 1-7 views, O ortho, M measure, E edges, Space play, brackets hide panels, Cmd/Ctrl+K command palette

### 3.5 Landing page
A scroll-driven film that sells the workbench: hero car that reacts to scroll, the four levels demonstrated live, the system plates (hover rotates, click opens), the driver's seat, the fleet grid with filters, capabilities, and a closing call to enter the garage. All imagery is rendered live from the models. No stock photos.

### 3.6 Fleet
Phase 1 hero cars, chosen to cover every layout and powertrain type:
Rolls-Royce Phantom VIII · Rolls-Royce Spectre · Bentley Continental GT Speed · Mercedes-Maybach S 680 · Bugatti Chiron Super Sport · Koenigsegg Jesko · Pagani Utopia · Rimac Nevera · Ferrari SF90 Stradale · Lamborghini Revuelto · McLaren 750S · Porsche 911 GT3 RS (992)

Later batches (propose the final list in Phase 0): Bugatti Tourbillon, Ferrari F80, LaFerrari, 296 GTB, 12Cilindri, Purosangue; McLaren W1, P1, Artura, F1; Porsche 918 Spyder, Carrera GT, Taycan Turbo GT; Mercedes-AMG One, SL, G-Class; Aston Martin Valkyrie, Vanquish, DBX707; Lamborghini Temerario, Urus, Aventador, Miura; Koenigsegg Gemera, Regera; Pagani Huayra, Zonda; Gordon Murray T.50; Maserati MC20; Bentley Flying Spur, Bentayga; Rolls-Royce Cullinan, Ghost; Lexus LFA; Ford GT; Chevrolet Corvette ZR1; Lotus Evija; Pininfarina Battista; Ferrari F40; Bugatti Veyron; Mercedes 300 SL.

Categories: Ultra-luxury, Grand tourer, Supercar, Hypercar, Luxury SUV, Electric, Icon.

## 4. Data rules

- One typed record per car, validated by a Zod schema: identity, production years, layout, structure type, dimensions, masses, powertrain (every published variant), gear ratios, suspension type per axle, brakes, wheels and tyres, aero figures, performance, materials, and the parts tree.
- Every numeric field carries a `source` (URL) and a `confidence`: `published`, `derived` or `estimated`. The UI marks derived and estimated values visibly.
- Use manufacturer press material and technical specifications first, then homologation documents and reputable road tests. Never invent a figure to fill a cell. If a number cannot be found, leave it null and show a dash.
- Write a validation script that fails the build on a missing source, an impossible value (for example power-to-weight outside sane bounds), or a parts tree with an uncoded part.

## 5. 3D strategy

Manufacturer CAD is not available and most downloadable car models are not licensed for this. So:

1. **Mechanical systems are procedural.** Build parametric generators for engines (cylinder count, bank angle, bore, stroke, firing order), transmissions, monocoques and spaceframes, double-wishbone and multi-link suspension, brakes, wheels, battery packs and motors. These are driven by each car's data record, so a new car is mostly a new data file.
2. **Bodies are lofted surfaces** built from per-car section curves and key dimensions (length, width, height, wheelbase, tracks, overhangs, roofline). Aim for a clean, accurate-in-proportion design-study look, like a studio clay rendered in paint. It must read as that specific car in silhouette.
3. **Every car has an optional `model.glb` slot.** If a licensed model is dropped in with a parts manifest mapping mesh names to system codes, the viewer uses it in place of the procedural body.
4. Spend Phase 2 getting ONE car to a standard you would put in a portfolio before generating any others. If the procedural body does not look good enough, stop and tell me, with screenshots and options.

Rendering quality: physically based car paint (clearcoat, metallic flake, orange-peel normal), real glass with transmission, carbon weave with anisotropy, brushed and polished metals, a studio HDRI light rig with soft contact shadows and a reflective floor, restrained post-processing (tone mapping, subtle bloom, ambient occlusion, no heavy vignette or chromatic aberration).

## 6. Design direction

The feeling is a coachbuilder's atelier crossed with an engineering metrology lab. Quiet, expensive, exact.

- Near-black warm ground, ivory text, one accent metal (propose two palettes in Phase 0 and let me pick). Paint colour on the car is the only saturated colour on screen.
- Large display serif with italic emphasis words for headings; a neutral grotesque for UI; a mono for telemetry labels in small uppercase. Use open-licence fonts (for example Instrument Serif or Fraunces, Geist or Inter, Geist Mono or JetBrains Mono).
- Numbered sections, hairline rules, generous margins, tabular numerals, real typographic detail (true quotes, proper units, thin spaces in numbers).
- Motion is slow, weighted and purposeful, like a soft-close door. Nothing bounces. Respect `prefers-reduced-motion`.
- Optional sound, off by default: a low mechanical bed and engine note tied to simulated rpm.

### Reference sites (open each in the browser, screenshot, and note what to borrow)
Engineering depth and structure: https://aerodissect.vercel.app/
Marque sites for tone, pacing and restraint: https://www.rolls-roycemotorcars.com · https://www.bugatti.com · https://www.pagani.com · https://www.koenigsegg.com · https://www.rimac-automobili.com · https://www.porsche.com · https://www.lamborghini.com · https://www.ferrari.com · https://www.mclaren.com · https://www.bentleymotors.com · https://www.astonmartin.com · https://www.gordonmurrayautomotive.com · https://singervehicledesign.com
Award-level web craft: https://landonorris.com (Awwwards Site of the Year 2025) · the Maserati MC20 model page by MediaMonks · https://www.awwwards.com/websites/automotive/ · https://www.awwwards.com/websites/luxury/ · https://www.awwwards.com/websites/3d/
WebGL technique: https://threejs.org/examples/#webgl_materials_car · https://rendercodeninja.github.io/automotive-configurator/

Write `docs/design-audit.md` with one paragraph per reference: what it does well, what we take, what we avoid.

## 7. Stack and repositories

Use the current stable release of each. Before adopting any repo, confirm it exists, is maintained, and check its licence; record this in `docs/dependencies.md`. Study the example repos for technique, do not copy code or assets from them.

**Core**
- vercel/next.js (App Router, TypeScript strict)
- mrdoob/three.js
- pmndrs/react-three-fiber
- pmndrs/drei
- pmndrs/react-postprocessing
- pmndrs/zustand
- tailwindlabs/tailwindcss
- shadcn-ui/ui (as a starting point only, restyle everything)
- colinhacks/zod

**3D quality and performance**
- gkjohnson/three-mesh-bvh (fast picking, section caps, measuring)
- gkjohnson/three-bvh-csg (cutaways)
- gkjohnson/three-gpu-pathtracer (optional high-quality still export)
- FarazzShaikh/THREE-CustomShaderMaterial (car paint, thermal map)
- yomotsu/camera-controls (weighted camera moves)
- pmndrs/detect-gpu (quality tiers)
- pmndrs/maath (easing and math)
- pmndrs/gltfjsx, donmccurdy/glTF-Transform, zeux/meshoptimizer, BinomialLLC/basis_universal (pipeline for the optional GLB slot)
- KhronosGroup/glTF-Sample-Assets (material test scenes)

**Motion and interface**
- greensock/GSAP with ScrollTrigger
- darkroomengineering/lenis
- motiondivision/motion
- theatre-js/theatre (authoring camera sequences)
- pacocoursey/cmdk (command palette)
- TanStack/table and TanStack/virtual (fleet data)
- 47ng/nuqs (view state in the URL)
- pmndrs/leva (development tuning only, not shipped)
- Tonejs/Tone.js (optional engine sound synthesis)

**Study for technique**
- three.js `webgl_materials_car` example
- rendercodeninja/automotive-configurator
- pmndrs/racing-game
- the car and staging examples at https://r3f.docs.pmnd.rs/getting-started/examples

Architecture: one persistent canvas shared across routes, the simulation and selection state in zustand stores outside React render, generators in pure TypeScript with unit tests, heavy geometry generation in a web worker, per-car code and data split so the landing page stays light.

## 8. Quality bars

- 60 fps on a recent laptop with integrated graphics at the default tier; automatic step-down tiers below that
- Landing page interactive in under 2.5 s on fast 4G; first car visible in under 4 s
- Lighthouse 90+ for performance, accessibility and best practices on the landing page
- Full keyboard operation of the workbench, visible focus, AA contrast
- No layout shift, no console errors, no loading spinners without a designed loading state
- Mobile: landing page complete; workbench in a simplified single-panel mode

## 9. Legal and honesty

- Marque and model names are used descriptively. No logos, badges, wordmarks or manufacturer photography.
- Footer and About page state plainly: independent educational project, not affiliated with any manufacturer, models are representative and synthesized from published data, some figures are estimates.
- Every asset and font has a recorded licence.

## 10. Phases (stop for my approval after each)

**Phase 0, Plan.** Study the references in the browser. Deliver: design audit, two visual directions as static mock screens (landing hero and workbench), final fleet list, data schema, system coding table, architecture diagram, risks. Ask me anything unclear. Write no application code.

**Phase 1, Foundation.** Repo, design tokens, type system, canvas shell, studio lighting, materials library with a test scene, data schema and validator.

**Phase 2, One perfect car.** Porsche 911 GT3 RS end to end: all four levels, full parts tree, driver's seat, data sheet. This is the quality gate.

**Phase 3, Workbench.** Tree, filters, section, explode, measure, overlays, compare, shortcuts, URL state.

**Phase 4, Landing page.** The scroll film, system plates, fleet grid.

**Phase 5, Fleet.** Remaining hero cars, one at a time, each with a sourced data record. Then later batches.

**Phase 6, Polish and ship.** Performance tiers, accessibility pass, mobile mode, sound, SEO and social cards rendered from the models, deploy to Vercel.

## 11. How to work

- Produce a plan artifact and task list before each phase and keep them updated.
- After every meaningful change, open the site in the built-in browser, take screenshots at 1440 and 390 wide, look at them critically against the references, and fix what falls short before reporting. Attach the screenshots to your report.
- Keep `AGENTS.md` at the repo root short: stack, commands, folder map, the data rules in section 4 and the design rules in section 6. Put longer guidance in `.agents/rules/` files by topic.
- Small commits with clear messages. Tests for generators and the simulation model.
- When a requirement here conflicts with what is achievable at quality, say so and propose options. Do not quietly ship a weaker version.
- At the end of each phase report: what was built, what was verified and how, what is still rough, and what you need from me.
