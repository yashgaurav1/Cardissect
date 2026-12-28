# CarDissect — Vehicle & Environment Asset Provenance (`docs/VEHICLE_ASSET_PROVENANCE.md`)

| Asset / System | Source / Author | Licence | Commercial Use | Modifications |
|---|---|---|---|---|
| `porsche-911-gt3-rs-992/model.glb` | CarConcept © 2024 Darmstadt Graphics Group GmbH | CC BY 4.0 | Yes (with attribution) | Material remapping (`MaterialLibrary`), licence plate hidden, cockpit interior toggled in `?cockpit=1` |
| 59 Fleet Vehicle Models (`src/vehicles/fleet/*`) | Original CarDissect procedural TypeScript synthesis | Project proprietary | Yes | Dimensionally scaled from `VEHICLE_REGISTRY`; assigned per-category PBR presets (`lacquer`, `grand-tourer`, `track-satin`, `classic-enamel`) |
| 3D Driver Cockpit & `640×240` TFT Cluster | Original CarDissect Three.js + `CanvasTexture` | Project proprietary | Yes | Live telemetry canvas driven by `stepVehicleDynamics()` |
| Proving Circuit, Terrain, Gantry, Pit, Grandstand, Trees | Original CarDissect Three.js + PRNG `CanvasTexture` | Project proprietary | Yes | Multi-profile lighting (`proving-ground`, `racing-circuit`, `scenic-road`, `studio`) |
| Dust, Tyre Smoke & Skid Marks | Original CarDissect `InstancedMesh` pools | Project proprietary | Yes | Driven by `surface`, `handbrake`, and lateral slip telemetry |
| Engine, Surface & Collision Audio | Original CarDissect Web Audio API synthesis | Project proprietary | Yes | Multi-bus graph with compressor limiter and cockpit enclosure filter |
