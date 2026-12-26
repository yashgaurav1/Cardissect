# Fleet growth, in batches

Status on 2026-11-17. Rewritten at takeover; the previous version described the 911 as "approved and active" and generators for cars that have no model.

## Where things stand

| Car | 3D | Why |
|---|---|---|
| Porsche 911 GT3 RS (992) | Stand-in body (CarConcept, CC BY 4.0) with procedural flat-six, PDK, suspension, brakes, cooling, frame | No licensed 992 model sourced. The stand-in is labelled everywhere it appears. |
| Rolls-Royce Phantom VIII | Data only | No model in `assets-src/rolls-royce-phantom-viii/`. Substitution rule: data-only view, no stand-in, no placeholder. |
| Bugatti Chiron Super Sport | Data only | No model in `assets-src/bugatti-chiron-super-sport/`. Same rule. |
| 57 others | Data only | No models. |

A car gets a 3D view only when a model with a CC0 or CC BY licence passes intake (Step 3 checklist in `docs/BRIEF-V2.md`) and its slug is added to `src/data/approvedModels.ts` via its manifest. Nothing else turns 3D on.

## What one car needs

1. The model and its licence text in `assets-src/<slug>/` (git-ignored).
2. `npx tsx scripts/assets/inspect.ts <slug>` and the Step 3 checklist, pass or fail per line.
3. `npx tsx scripts/assets/optimize.ts <slug>`, then `public/models/<slug>/manifest.json`: transform (measure `nativeLengthMM` per vertex; `scale = lengthMM / nativeLengthMM`), hardpoints measured in the running scene, roles (paint by material name where possible), parts mapped to parts-tree ids, hinges in the nodes' parent frame, `poseCorrections` if the raw pose is off.
4. A scene wrapper like `src/scene/Porsche911GT3RS.tsx` that composes generators for the car's layout.
5. `npm run verify` and `npm run shots -- <step>`.

## Generators each batch needs

The current generators cover a rear-engine flat-six with a dual-clutch transaxle (`Flat6Engine`, `Driveline`) and a generic double-wishbone / multi-link chassis (`Chassis`). Everything is anchored to manifest hardpoints, so the chassis generator carries over to any car.

| Batch | Cars | New generator work |
|---|---|---|
| 2 | Rolls-Royce Phantom VIII, Bugatti Chiron Super Sport | Front-engine V12 (60° vee, 8-speed automatic behind the engine, propshaft to a rear differential); mid W16 (two narrow-angle banks, four turbos, longitudinal 7-speed DCT, AWD front diff). Both reuse `engineKinematics` (crank-slider, firing order from the record). |
| 3 | Ferrari 296 GTB, McLaren 750S, McLaren Artura | Mid V6/V8 with flat-plane crank option; hybrid motor and battery volumes as simple lathe/extrusion forms. |
| 4 | Rimac Nevera, Porsche Taycan Turbo GT | Electric: battery pack, motors and inverters per axle; no crank-slider. |
| 5 | Heritage cars (F40, F1, Carrera GT, 959) | Tubular or monocoque frames; carburettor/turbo variants of the existing engines. |

Order within a batch follows model availability, not preference: a batch starts only when its models are in `assets-src/`.
