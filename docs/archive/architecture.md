# Technical Architecture & Engineering Systems Design

This document details the architectural blueprint of the Automobile Dissection Encyclopedia, covering the unified WebGL runtime, reactive state pipelines, procedural synthesis workers, and the longitudinal vehicle physics simulation engine.

---

## 1. High-Level System Architecture Diagram

```mermaid
flowchart TD
    subgraph APP ["Next.js App Router (TypeScript Strict)"]
        LAYOUT["Persistent Root Layout (app/layout.tsx)"]
        PAGE_LANDING["Landing Route (/)<br/>Scroll Cinematic Film"]
        PAGE_WORKBENCH["Workbench Route (/workbench)<br/>4-Level Dissection Lab"]
        PAGE_FLEET["Fleet Route (/fleet)<br/>Engineering Data Grid"]
    end

    subgraph STATE ["Reactive State Architecture (Zustand Stores)"]
        STORE_VEHICLE["useVehicleStore<br/>Vehicle ID · Tree · Isolation · Explode · Section"]
        STORE_SIM["useSimulationStore<br/>Timeline t · Run Type · RPM · G-Force · Thermals"]
        STORE_UI["useUIStore / nuqs<br/>Overlays · Units · Views · URL Synchronization"]
    end

    subgraph WORKER ["Geometry Web Worker Pipeline (geometry.worker.ts)"]
        GEN_BODY["BodyLoftSynthesizer<br/>Bezier Section Lofts"]
        GEN_ENGINE["EngineSynthesizer<br/>Block, Crank, Rods, Pistons"]
        GEN_CHASSIS["ChassisSynthesizer<br/>Monocoque & Subframes"]
        GEN_SUSP["SuspensionSynthesizer<br/>Wishbones, Uprights, Coilovers"]
        BVH["three-mesh-bvh<br/>Spatial Tree Generation"]
    end

    subgraph 3D ["Shared Persistent 3D Canvas (WebGL 2.0 / R3F)"]
        CANVAS["Persistent R3F Canvas"]
        SCENE["Studio Staging & Lights<br/>Warm Key · Cold Rim · Floor Shadow Catcher"]
        CAR_ROOT["Vehicle Root Node (ADS-2026 Tree)"]
        GLB_SLOT["Optional model.glb Hybrid Slot"]
        POST["Post-Processing Pipeline<br/>ToneMapping · Bloom · SSAO · SMAA"]
    end

    subgraph SIM ["Deterministic Physics Simulation Engine"]
        RUNS["3 Run Modes<br/>0-Top Speed · 100-0 Brake · Circuit Lap"]
        LONG_PHYS["Longitudinal Model<br/>Engine Torque · Gear Ratios · Aero Drag · Tire Slip"]
        KINEMATICS["Kinematic Rigging<br/>Suspension Dive/Squat · Wheel Spin · DRS Blade Pitch"]
        AUDIO["Tone.js Procedural Acoustics<br/>Synthesized RPM Harmonics & Blow-Off"]
    end

    LAYOUT --> CANVAS
    PAGE_LANDING -.-> STORE_UI
    PAGE_WORKBENCH -.-> STORE_VEHICLE
    PAGE_WORKBENCH -.-> STORE_SIM

    STORE_VEHICLE --> CAR_ROOT
    STORE_SIM --> KINEMATICS
    STORE_SIM --> AUDIO
    LONG_PHYS --> STORE_SIM

    WORKER --> CAR_ROOT
    GLB_SLOT --> CAR_ROOT
    CAR_ROOT --> POST
    POST --> CANVAS
```

---

## 2. Persistent Canvas & Route Lifecycle
In traditional web applications, navigating between routes unmounts and remounts the WebGL context, causing noticeable black flashes, shader re-compilation freezes, and high garbage collection spikes.

* **Single Persistent Canvas Pattern:** The Three.js `<Canvas>` component is mounted once inside the root layout (`app/layout.tsx`) behind an unpinned fixed viewport layer (`pointer-events-none` for backdrop, with event proxying to 3D controls).
* **Cinematic Route Transitions:** When the user transitions from the editorial landing page (`/`) into the CAD workbench (`/workbench`), the 3D vehicle never unmounts. Instead, `camera-controls` executes a weighted camera dolly from the dramatic low-angle hero perspective to the calibrated metrology inspection orthographic view, while the UI panels fade in via CSS transforms.

---

## 3. Decoupled Reactive State Pipeline (Zustand Stores)
Three.js render loops run at 60–120 fps. React components must never re-render at frame rates. All high-frequency simulation, wheel rotation, and timeline scrubbing data bypasses React state entirely and lives inside optimized Zustand atomic stores.

### A. `useVehicleStore`
- `activeVehicleId`: Current vehicle record identifier (e.g., `'porsche-911-gt3-rs-992'`).
- `dissectionLevel`: `0` (Real motion), `1` (Ghost cutaway), `2` (Constraint explode), `3` (Live mechanism).
- `isolatedPartId`: `string | null` (Triggers non-selected mesh ghosting).
- `explodeAmount`: `0.0` to `1.0` (Drives natural-axis displacement vectors).
- `sectionPlanes`: `{ x: number, y: number, z: number, enabled: boolean }`.
- `activeSystemFilter`: System code filter array (`['10', '20', ...]`).

### B. `useSimulationStore`
- `runMode`: `'standing_start'` | `'braking_100_0'` | `'circuit_lap'`.
- `timelineT`: Normalized progress `0.0` to `1.0`.
- `isPlaying`: `boolean`.
- `playbackSpeed`: `1.0x` (with slow-motion 0.25x mode).
- `telemetry`:
  - `speedKMH`: Current longitudinal velocity.
  - `engineRPM`: Synchronized crank rotational speed.
  - `activeGear`: Current engaged transmission ratio.
  - `boostBar`: Turbocharger manifold absolute pressure (MAP).
  - `accelG`: Longitudinal acceleration/deceleration force.
  - `lateralG`: Cornering lateral force (during circuit lap).
  - `pitchDeg`: Body dive under braking / squat under launch.
  - `brakeDiscTempC`: Front/rear carbon-ceramic thermal gradient.
  - `tyreSurfaceTempC`: Surface contact patch friction heat.
  - `activeAeroWingDeg`: DRS flap angle-of-attack.

### C. `useUIStore` & URL State Synchronization (`nuqs`)
- Synchronizes workbench state directly into the browser URL:
  `?car=911-gt3-rs-992&level=2&system=20&part=20-20-C-crankshaft&explode=0.65&cam=12.4,5.2,8.1`
- Allows instant copying and sharing of exact CAD inspection views.

---

## 4. Parametric Procedural 3D Synthesis Pipeline
Because proprietary manufacturer CAD models cannot be bundled, the engine generates precision 3D geometries mathematically on the client using verified technical specifications:

1. **Lofted Bodywork Generator (`BodyLoftSynthesizer`):**
   - Synthesizes clean design-study surfaces using cubic Hermite splines and Bezier lofting across manufacturer-published cross-sections: wheelbase, front/rear track, front/rear overhangs, roofline apex, beltline, and ground clearance.
   - Renders with multi-layer PBR automotive paint: basecoat pigment, metallic aluminum flake specular highlights, and clearcoat gloss.
2. **Parametric Engine Synthesizer (`EngineSynthesizer`):**
   - Drives cylinder block geometry from cylinder count, bore, stroke, and bank angle:
     - Flat-6 (180° boxer)
     - V8 (90° cross-plane or flat-plane)
     - V10 (72° LFA or 68° Carrera GT)
     - V12 (60° AMG/Rolls or 65° Ferrari)
     - W16 (90°/15° Bugatti dual-VR8)
   - Generates rotating assembly: crankshaft with throws matched to verified firing order, connecting rods, wrist pins, and pistons with reciprocal motion linked to `timelineT`.
3. **Chassis & Suspension Synthesizer (`ChassisSynthesizer`, `SuspensionSynthesizer`):**
   - Carbon monocoque tub and front/rear subframes calculated to pick up wishbone pivot hardpoints.
   - Kinematic double-wishbone and multi-link geometry with ball-joint pivots that articulate accurately under simulated suspension travel.
4. **Web Worker Offloading (`geometry.worker.ts`):**
   - All parametric mesh generation, CSG slicing computations (`three-bvh-csg`), and BVH bounding tree construction (`three-mesh-bvh`) run on background Web Workers, transferring raw `Float32Array` buffers to the GPU without stalling the main UI thread.
5. **Hybrid `model.glb` Override Slot:**
   - Every car data folder includes an optional slot: `/public/models/[id]/model.glb`.
   - If a licensed GLB model and a JSON parts manifest mapping mesh node names to ADS-2026 codes are present, the viewer swaps out the procedural lofted shell while keeping the procedural mechanical powertrain underneath.

---

## 5. Longitudinal Vehicle Dynamics Simulation Engine

The telemetry is never hand-animated or fabricated; every needle and graph is integrated forward from physical vehicle parameters:

$$\Sigma F = F_{\text{traction}} - F_{\text{aero}} - F_{\text{rolling}} - F_{\text{grade}}$$

1. **Tractive Effort:**
   $$F_{\text{traction}} = \min\left(\frac{T_{\text{engine}}(\omega) \cdot r_{\text{gear}} \cdot r_{\text{final}} \cdot \eta}{R_{\text{wheel}}}, \mu_{\text{tyre}} \cdot F_{z,\text{drive}}\right)$$
   where $T_{\text{engine}}(\omega)$ interpolates the car's published torque curve, and $\mu_{\text{tyre}}$ reflects the verified semi-slick tyre compound grip coefficient (~1.4 to 1.6 for Cup 2 R).
2. **Aerodynamic Resistance & Downforce:**
   $$F_{\text{aero}} = \frac{1}{2} \rho C_d A v^2$$
   $$F_{\text{downforce}} = \frac{1}{2} \rho C_l A v^2$$
   Under DRS activation (e.g. 911 GT3 RS high-speed straight), $C_d$ drops from 0.48 to 0.39, while $C_l$ reduces downforce to unlock top speed.
3. **Suspension Squat & Dive Kinematics:**
   Dynamic longitudinal weight transfer $\Delta F_z$:
   $$\Delta F_z = \frac{m \cdot a \cdot h_{\text{CG}}}{L_{\text{wheelbase}}}$$
   Drives real-time 3D pitch of the vehicle bodywork on its springs during acceleration launch and emergency 100-0 km/h braking.

---

## 6. Web Audio Procedural Acoustic Synthesizer
- Built using **Tone.js** and the Web Audio API.
- Generates procedural engine audio in real time:
  - Base harmonic oscillators tied to cylinder firing frequency:
    $$f_{\text{firing}} = \frac{\text{RPM}}{60} \cdot \frac{N_{\text{cylinders}}}{2}$$
  - For a V12 at 9,000 rpm: $f_{\text{firing}} = 150 \times 6 = 900\text{ Hz}$ fundamental tone with rich odd and even harmonics.
  - Dual-spool turbo whistle with bandpass filtered noise tied to boost pressure.
  - Discrete mechanical transmission gear whine frequency tied to road speed and gear teeth count.
