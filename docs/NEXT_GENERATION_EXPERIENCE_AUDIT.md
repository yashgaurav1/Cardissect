# CarDissect — Next-Generation Experience Audit (`docs/NEXT_GENERATION_EXPERIENCE_AUDIT.md`)

**Baseline Commit:** `a405d33`  
**Reference Vehicle:** `porsche-911-gt3-rs-992`

---

## 1. Root-Cause Audit

### A. Cockpit & Instrument Cluster
- **Root Cause:** The `CarConcept` stand-in GLB (`public/models/porsche-911-gt3-rs-992/model.glb`) was built as an exterior-first concept shell with a low-detail cabin: large seat bolsters (`Interior*`), high windshield wipers (`Wiper*`), a static blank display bezel, and a small steering wheel tucked low. Moving `cockpitEye` inside that geometry either intersects the seat bolster or views an empty dashboard slab.
- **Required Architecture:** In `cockpit` camera mode, hide the stand-in GLB's occluding interior/wiper meshes while preserving its exterior hood/fenders/mirrors, and mount a dedicated **3D Driver Cockpit Assembly** (`CockpitAssembly.tsx`) with an Alcantara/carbon dashboard, animated GT3 RS steering wheel (`steerAngleRad`), and a live `20 Hz` `CanvasTexture` **Digital + Physical Instrument Cluster** (Speedometer `km/h`/`mph`, 9,000 RPM tachometer + shift lights, Gear `R/N/G1..G7`, Odometer + Trip A/B from actual simulated distance, modelled Coolant/Oil temp, `ABS`/`TC` flags, and Lap timer).

### B. Engine, Surface & Spatial Audio
- **Root Cause:** `EngineAudio.ts` uses a basic dual-oscillator synth without separate acoustic buses, throttle-load harmonic shaping, gear-shift transients, decel overrun, cockpit muffle filtering, kerb/grass surface textures, or crash impact audio.
- **Required Architecture:** Multi-bus Web Audio graph (`engineBus`, `exhaustBus`, `transmissionBus`, `tyreBus`, `environmentBus`, `collisionBus` routed through a `DynamicsCompressorNode` limiter) with layered firing-order harmonics + induction filter + exhaust overrun + gear-shift blips + cockpit low-pass enclosure filter + surface-aware tyre/kerb/grass/collision synthesis. (All procedural Web Audio, transparently labelled `Synthesized Web Audio`.)

### C. Collision Physics & Staged Damage
- **Root Cause:** `stepVehicleDynamics()` previously clamped lateral track offset and multiplied velocity by `0.82` with zero normal-impulse restitution, zero yaw impulse, zero car-to-car collision, and zero mechanical/visual damage consequences.
- **Required Architecture:** Surface-aware impulse solver (`vImpact`, restitution for Armco/tyre barriers, angular yaw torque, car-to-car momentum exchange) driving staged damage zones (`front`, `rear`, `left`, `right`, `suspension`) with real mechanical effects (steering alignment pull, engine power derate), proportional camera shake, impact audio, and a compact Damage Indicator UI.

---

## 2. Reference Architecture Study

| Reference | Key Principles Applied to CarDissect | Licence / Boundary |
|---|---|---|
| `pmndrs/racing-game` | R3F fixed-timestep loop separation, skid-mark ring buffers, camera lerping | MIT reference only; no external assets copied |
| `Rapier` / `cannon-es` Vehicle | Evaluated vs existing `120 Hz` bicycle + load-transfer solver; retained existing `120 Hz` TS solver to avoid dual-engine bloat & keep deterministic multiplayer sync | Apache/MIT docs studied |
| `Assetto Corsa Competizione` | GT3 cockpit eye ergonomics, shift-light RPM progression, surface-specific kerb/grass/tyre feedback, cockpit enclosure acoustics | Design benchmark only |
| `BeamNG.drive` | Impact-severity-driven staged damage consequences (alignment pull, power derate) adapted cleanly to rigid-body physics without claiming soft-body deformation | Design benchmark only |
| `Porsche 911 GT3 RS Configurator` | Dark studio presentation, 9,000 RPM tach scale, 12-o'clock steering wheel marker, restrained typography | Visual reference only |
| `Three.js Audio / Web Audio API` | Multi-bus `GainNode` routing, `BiquadFilterNode` cockpit occlusion, `DynamicsCompressorNode` anti-clipping | Standard Web API |
