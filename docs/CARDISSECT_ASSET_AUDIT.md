# CarDissect — Asset Audit (`docs/CARDISSECT_ASSET_AUDIT.md`)

| Asset | Source & Licence | Quality Assessment | Usage & Honest Classification |
|---|---|---|---|
| `porsche-911-gt3-rs-992/model.glb` | CarConcept © 2024 Darmstadt Graphics Group GmbH (CC BY 4.0) | Clean exterior/cockpit stand-in (4.97 MB; low LOD 3.99 MB) | `Stand-in + Procedural` exterior + 9 procedural GLB system assemblies |
| `src/vehicles/fleet/*` (59 cars) | Original CarDissect parametric procedural geometry | Dimensionally scaled from each record's wheelbase, tracks, height, and tyres | `Educational approximation` + `Illustrative cockpit` |
| `src/driving/trackMaterials.ts` & `trackScenery.ts` | Original CarDissect Three.js + `CanvasTexture` | `512×512` PRNG asphalt albedo/bump, FIA kerbs, guardrails, pit complex, grandstand, instanced broadleaf trees | Procedural Proving Circuit |
| `src/components/drive/CockpitAssembly.tsx` & `instrumentCluster.ts` | Original CarDissect Three.js + `640×240` TFT `CanvasTexture` | 3D steering wheel, Alcantara/carbon dash, live telemetry cluster | `Stand-in interior` / `Illustrative cockpit` |
| `src/audio/EngineAudio.ts` & `drivingFoley.ts` | Original CarDissect Web Audio API synthesis | Firing-order engine harmonics, cabin enclosure filter, kerb/grass/tyre/crash foley | `Synthesized Web Audio` (`0` bundled commercial recordings) |
