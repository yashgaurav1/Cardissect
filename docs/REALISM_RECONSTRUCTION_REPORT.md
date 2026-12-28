# CarDissect — Realism Reconstruction Report (`docs/REALISM_RECONSTRUCTION_REPORT.md`)

## 1. Completed Upgrades
- **60-Vehicle Asset Audit (`scripts/audit-fleet-assets.ts` → `docs/FLEET_3D_ASSET_AUDIT.md`):** Automated registry audit documenting dimensions, layouts, PBR finish presets, exterior basis (`1` Stand-in GLB + `59` parametric educational approximations), and readiness tiers for all `60` vehicles.
- **Category-Specific PBR Material Presets (`src/vehicles/fleet/fleetMaterials.ts`):** Added `PaintFinishPreset` (`lacquer`, `grand-tourer`, `track-satin`, `classic-enamel`) with tailored clearcoat, metallic flake bump, roughness, and `envMapIntensity`. Fixed fleet taillight material precedence in `src/components/drive/DriveVehicleMesh.tsx` so `tail-lamp` / `rear-lamp` meshes always receive red `materials.tail` instead of white `materials.lamp`.
- **4 Distinct Driving Environment Profiles (`src/driving/environmentProfiles.ts`, `src/components/drive/CircuitCanvas.tsx`, `src/components/drive/DrivingHud.tsx`, `src/components/drive/DriveClient.tsx`):** Implemented live switching between **Proving** (midday clear), **Circuit** (golden-hour sunlight & warm haze), **Scenic** (overcast alpine damp-sheen road), and **Studio** (obsidian softbox stage).
- **Physics-Driven Driving Effects (`src/components/drive/TrackParticles.tsx`, `src/components/drive/DriveVehicleMesh.tsx`):** Added instanced grass dust & tyre smoke particle pools driven by `surface`, `handbrake`, and lateral slip, plus subtle surface-dependent vertical suspension micro-bumps on `kerb` and `grass`.

## 2. Verification & Performance
- **`npm run verify`:** **14/14 gates passed** (`232/232` unit tests, `0` TS/ESLint errors, `/car/[slug]` First-Load JS = `229 kB <= 240 kB`, `0` registry leakage).
- **Browser QA (`1920×1080`, `1440×900`, `375×812`):** Measured **`High 60 fps`** across `Proving`, `Circuit`, `Scenic`, and `Studio` profiles on `bentley-continental-gt-speed`, `lamborghini-huracan-sto`, and `rimac-nevera` with `0` console errors and `0` horizontal overflow on mobile.
