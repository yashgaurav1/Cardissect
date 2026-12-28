# CarDissect Product & Visual Reconstruction Audit

**Date:** 2026-12-28
**Reference Live Site:** `https://cardissect.vercel.app`
**Local Repo HEAD:** `067e38d` (plus uncommitted Blender Bentley pipeline)

## Executive Assessment

CarDissect has a strong engineering foundation — 60 documented vehicles, a 14-gate build verification suite, `120 Hz` longitudinal/lateral driving dynamics, a live `640×240` TFT driver cockpit instrument cluster, synthesized multi-bus Web Audio, and a working 2–8 player WebSocket multiplayer server.

However, the **core visual credibility problem** remains uneven 3D vehicle fidelity across the fleet:
- Only **1 vehicle** (`porsche-911-gt3-rs-992`) previously had a dedicated multi-part stand-in GLB with deep mechanical dissection assemblies.
- **59 vehicles** fell back to runtime-synthesized parametric envelopes (`fleetGeometry.ts`), which read as recognizable category silhouettes at a distance but break down under close-up driving/showroom inspection.

## Root Causes & Concrete Fixes

| Area | Root Cause | Action Taken | Status |
|---|---|---|---|
| **Bentley GT Speed Exterior** | Generic parametric hull lacked sculpted haunches, upright matrix grille, twin oval headlamps, and recessed glasshouse | Authored `bentley-continental-gt-speed.blend` in **Blender 5.3.1** and exported `model.glb` (`437.2 KB`, v2) with Subdivision body, hollow tyres/rims, 10 spokes, rotors, calipers, vertical chrome grille vanes, and discrete glass panes | Implemented & integrated |
| **Drive Mode Asset Routing** | `DriveVehicleMesh.tsx` only special-cased `porsche-911-gt3-rs-992` | Added `BentleyBlenderDriveMesh` with `+0.08 m` road grounding lift, dynamic brake/headlight emissives, contact shadow footprint matching, cockpit hide list (front grille/headlamps/glass hidden in Cockpit view), and `YXZ` wheel animation | Implemented & verified |
| **Provenance Honesty** | Risk of implying factory CAD when using procedural/Blender approximations | Retained explicit `Tier B — Blender educational approximation` classification across docs and manifests | Enforced |
| **Fleet Consistency (Remaining 58)** | Single-vehicle Blender build does not upgrade the remaining 58 parametric hulls | Next phase: replicate `assets/blender/scripts/` builder pattern for priority archetypes (mid-engine V10, hypercar, luxury sedan, SUV, EV) | Planned |
| **Environment & Track Scale** | Proving circuit relies on procedural PRNG asphalt, instanced broadleaf trees, and simple grandstands | 4 environment profiles (`proving-ground`, `racing-circuit`, `scenic-road`, `studio`) and instanced tyre smoke/dust particles active | Baseline complete |
| **Audio Realism** | Synthesized Web Audio lacks real recorded exhaust/intake layers | Honest `Synthesized Web Audio` label retained; real licensed sample bank remains a future owner-sourced asset | Open |

## Verification & Quality Gates

All changes must continue passing:
- `npm run verify` (`14/14` gates, including `/car/[slug]` First-Load JS `<= 240 kB`, zero raw `#hex` in UI components, zero forbidden copy, and zero `VEHICLE_REGISTRY` client leakage).
- Headless/interactive browser verification at `1920×1080` and `375×812` on `http://localhost:3100/drive/bentley-continental-gt-speed`.

## Next High-Impact Priorities

1. **Multi-archetype Blender pipeline:** Author `.blend` -> `.glb` scripts for the remaining priority vehicles (`lamborghini-huracan-sto`, `bugatti-chiron-super-sport`, `aston-martin-vanquish-2025`, `rimac-nevera`).
2. **Interior & cockpit pairing:** Export vehicle-specific steering wheels/dash silhouettes from Blender so cockpit views reflect each marque rather than sharing a common `CockpitAssembly`.
3. **Licensed PBR textures & HDRIs:** Integrate verified CC0 Poly Haven / ambientCG asphalt, concrete, and studio lighting maps to replace flat procedural noise.
4. **Live WebGL inspection:** Confirm zero clipping, accurate ground contact, and clear silhouette readability on desktop and mobile viewports after every GLB integration.
