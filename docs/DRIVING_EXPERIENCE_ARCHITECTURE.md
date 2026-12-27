# CarDissect — Driving, Cockpit, AI Racing & Multiplayer Architecture

Updated: 2026-12-28 (IST)

## 1. Existing Repository Audit (Verified Baseline)
- **Framework:** Next.js `14.2.35` (App Router, strict TypeScript, static export / SSG `129` pages, `14`-gate `npm run verify`).
- **Active 3D Stack:** `three@0.170.0`, `@react-three/fiber@8.17.14`, `@react-three/drei@9.121.5`, `camera-controls@2.9.0`, `three-mesh-bvh@0.8.3`, `three-bvh-csg@0.0.16`, `zustand@5.0.3`, `nuqs@2.10.3`.
- **Bundle Budget Constraint (`verify.ts` Check 12):** `/car/[slug]` must remain `<= 240 kB` first-load JS (currently `229 kB`). Therefore, **Drive, AI Race, and Multiplayer UI/scene graphs live on dedicated lazy routes (`/drive/[slug]`, `/multiplayer`)** rather than bloating the dissection workbench bundle.
- **Existing Reusable Subsystems:**
  - `src/data/vehicleRegistry.ts`: `60` validated JSON records (`42` ICE, `15` Hybrid, `3` EV).
  - `src/simulation/LongitudinalModel.ts`: deterministic tractive force, aero drag/downforce, pitch kinematics, and standing-start physics.
  - `src/vehicles/porsche-911-gt3-rs-992/generators.tsx`: `CarConcept` CC-BY-4.0 stand-in body (`model.glb`) + `9` procedural system GLBs (`20–70.glb`, `298` indexed parts).
  - `src/vehicles/fleet/`: dimension-scaled lofted envelope + architecture-conditioned procedural assemblies for `59 / 60` fleet vehicles.
  - `src/scene/InsideView.tsx`: existing `Sit inside` wide-FOV (`64°`) driver camera & cabin skin cut.
  - `src/audio/`: `EngineAudio.ts`, `PowertrainSynthEngine` (`synthEngine.ts`), `SamplePowertrainEngine` (`sampleEngine.ts`), `AcousticPerspectiveManager` (`effects.ts`).

## 2. Physics Engine Evaluation & Selection
- **Evaluated Options:**
  1. **`@dimforge/rapier3d-compat` (`RaycastVehicleController`):** Mature Rust/WASM rigid-body solver, but introduces ~1.8 MB WASM initialization, static-export loader complexity, and cannot run identically inside lightweight Node.js CI/server checks without WASM runtime setup.
  2. **`cannon-es` (`RaycastVehicle`):** Pure JS rigid-body vehicle controller; lacks built-in modern TypeScript ergonomics and duplicates CarDissect's existing `LongitudinalModel` equations.
  3. **Pure TypeScript Fixed-Timestep (`120 Hz` accumulator) 4-Wheel Vehicle Dynamics Engine (`src/driving/vehicleDynamics.ts`):** Built directly on CarDissect's existing `LongitudinalModel` physics + analytical lateral cornering/slip-angle grip, dynamic longitudinal/lateral weight transfer, 4-corner suspension jounce/roll/pitch, speed-sensitive Ackermann steering, RWD/AWD/FWD/4-motor EV torque vectoring, ABS/TC, and track boundary collision response.
- **Selected Decision:** **Pure TypeScript Fixed-Timestep 4-Wheel Dynamics Engine (`1/120 s` sub-stepping)** — zero WASM bundle overhead, deterministic across browser and headless Node.js multiplayer server, and directly parameterized from `VEHICLE_REGISTRY` JSON records.

## 3. Connected Route & Experience Architecture
- **`/garage`:** Unified showroom with search, manufacturer/era/powertrain filters, sorting (name, year, power, 0–100 km/h, published evidence), readiness badges, and direct links to **Dissect**, **Specs**, **Drive / Cockpit**, and **Multiplayer**.
- **`/car/[slug]`:** Preserved engineering dissection workbench (`<= 240 kB`), enhanced with direct **Drive & Cockpit** launch link.
- **`/drive/[slug]`:** Dedicated driving, next-gen cockpit, and AI racing canvas (`Automotive Test Circuit` with road surface, kerbs, barriers, start/finish gantry, checkpoints, reset point, `5` cameras including animated steering-wheel cockpit, desktop/gamepad/touch inputs, and vehicle-specific audio).
- **`/multiplayer`:** Private room creation (`CAR-XXXXXX`, `2–8` players), room join, live lobby, host controls, WebSocket server-authoritative race sync, and remote vehicle interpolation.
