# CarDissect — Visual QA, Final Delivery & Execution Log (`docs/CARDISSECT_FINAL_DELIVERY.md`)

## Refinement Cycles Completed
1. **Cycle 1 (Structure & Navigation):** Fixed `SiteHeader.tsx` centered-title overlap at `1440×900` & `1366×768` and tablet spacing at `768×1024`; elevated `/` with `CarSilhouette` featured studies, `Drive & Race` showcase band, 3-citation Evidence grid, and 4-column footer.
2. **Cycle 2 (3D Craft & Environment):** Reconstructed Proving Circuit with daytime Preetham `<Sky>`, directional shadows, PRNG mineral asphalt (removing dot-grid lattice), broadleaf `icosahedronGeometry` trees, grandstand support columns, and ground contact shadows; added studio floor disc in `StudioLighting.tsx`.
3. **Cycle 3 (Cockpit, HUD & Crash Polish):** Built 3D `CockpitAssembly` + `640×240` TFT Instrument Cluster unobstructed above the animated GT3 RS steering wheel, hid occluding stand-in wipers/bolsters/tyres in cockpit mode, streamlined Motorsport HUD + live `FPS` & `DMG F/R/S %` display.

## How to Run
```bash
npm run dev          # Dev server on http://localhost:3000
npm run start:verify # Production static server on http://localhost:3100
npm run start:mp     # Authoritative 2-8p WebSocket server on ws://127.0.0.1:3101
npm run verify       # Full 14-gate build, schema, bundle, and test suite
```
