# Automobile Dissection Status Audit (Step 0 Truth Pass)

Date: 2026-11-16
Commit: Step 0 Truth Pass & Shell Cleanup

## 1. Routes Status

| Route | Status | Notes & Capabilities |
|---|---|---|
| **`/` (Landing Page)** | `works` | Document-scrolling overview with 4 inspection levels, classified systems, and links to workbench and garage. Direction B typography and palette. (Camera scroll-drive path planned for Step 6). |
| **`/garage` (Fleet Directory)** | `works` | Directory table listing all 60 fleet vehicles with generation, year, powertrain, and data-only links. Spotlight banner for Porsche 911 GT3 RS workbench. Unaudited data notice. |
| **`/car/porsche-911-gt3-rs-992` (Workbench)** | `works` | Interactive 3D WebGL stage, orbit controls, Direction B lighting, slim bottom toolbar with L0–L3 stepper, explode slider, camera presets, section plane toggle, and collapsible parts tree/inspector. No UI overlaps with model at 1440x900 and 1280x720. |
| **`/car/[slug]` (Data-Only View)** | `works` | All 59 other registry vehicles render clean, data-only technical specification tables. No 3D canvas is rendered. Unknown slugs return HTTP 404 via Next.js `notFound()`. |
| **`/about` (Methodology & Status)** | `works` | Editorial statement of current project status, data confidence classification framework (`published`, `derived`, `estimated`), and 3D model attribution directory. |
| **`/coding-system` (ADS-2026 Scheme)** | `works` | Complete reference table for Chapters 10 through 80. Chapter 70 titled "Electrical Architecture & Onboard Electronics". Plainly describes coding as Cardissect's internal scheme. |

## 2. 3D Model & Mechanical Systems Status

| Feature | Status | Blunt Assessment |
|---|---|---|
| **Exterior Car Body (3D)** | `parked` | All procedural box bodies (33 boxes) and lofted spline sheets were parked into `src/_parked/generators/`. No licensed 3D model is loaded yet. Real model intake begins in Step 1 (stand-in CarConcept) and Step 3 (Porsche 911 GT3 RS). |
| **Mechanical Internals (Engine, Gearbox, Suspension)** | `stub` | The 3D stage currently renders crude unchamfered primitive blocks and cylinders (`PowertrainGenerator.tsx` and `ChassisSuspensionGenerator.tsx`). They remain placeholders until procedural CAD rebuild in Step 4. |
| **Dissection Level Stepper (L0–L3)** | `works` | Slim bottom bar toggles levels L0 (Exterior form), L1 (Structure), L2 (Explode), and L3 (Kinematics) in store. |
| **Constraint Explode Slider** | `works` | Eased displacement slider (0% to 100%) separates components along explosion vectors. |
| **Camera Preset Controls** | `works` | Five camera angle buttons (3/4, Front, Side, Top, Rear) transition the orbit camera. |
| **Parts Tree & Isolation Drawer** | `works` | Left collapsible 320px drawer with search and system filtering. Selecting a part highlights it; eye button isolates it. |
| **Component Inspector** | `works` | Right 340px panel opens when a part is selected, showing name, chapter code, material, mass, confidence tag, and source link. |
| **Section Plane Slicing (CAD Cut)** | `works` | Hardware WebGL local clipping planes slice through the model on toggle. |

## 3. Parked Features (No UI in Step 0)

| Feature | Status | Reason & Location |
|---|---|---|
| **Command Palette (Cmd+K / Ctrl+K)** | `parked` | Moved to `src/_parked/components/CommandPalette.tsx`. Preserved for Step 5 rebuild. |
| **Data Sheet Tab** | `parked` | Moved to `src/_parked/components/DataSheetTab.tsx`. Replaced by dedicated `/car/[slug]` data views. |
| **Simulation Timeline & Playback** | `parked` | Removed from default workbench toolbar. `LongitudinalModel.ts` preserved in `src/simulation/`. |
| **Engine Acoustic Synthesizer (Tone.js)** | `parked` | Removed from active UI mount. `EngineAcousticSynthesizer.ts` preserved in `src/simulation/`. |
| **Kinematic Closures HUD** | `parked` | Moved to `src/_parked/components/KinematicClosuresHUD.tsx`. |
| **Active Rear Wing & DRS Trigger** | `parked` | Dynamic wing telemetry animation triggers parked into `src/_parked/`. |
| **Vehicle Comparison Overlay (VS / Split View)** | `parked` | Moved to `src/_parked/components/CompareOverlayHUD.tsx`. |
| **Specialized HUD Panels (Aero, Thermal, Suspension, Powertrain, Avionics, Driver, Ergonomics)** | `parked` | 16 HUD components moved to `src/_parked/components/` to strip bundle weight. |
| **Secondary Simulation Modules (17 modules)** | `parked` | Moved to `src/_parked/simulation/`. |
| **Procedural Vehicle Renderer (Box Bodies)** | `parked` | Moved to `src/_parked/scene/ProceduralVehicleRenderer.tsx` and `UniversalLiveMechanism.tsx`. |
| **Material Testing & Screenshot Tools** | `parked` | `MaterialTestScene.tsx`, `ScreenshotExporter.ts`, and `permalink.ts` moved to `src/_parked/`. |
