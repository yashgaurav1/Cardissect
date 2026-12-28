# CarDissect — Automotive Rendering Architecture (`docs/AUTOMOTIVE_RENDERING_ARCHITECTURE.md`)

## 1. Material Pipeline (`src/vehicles/fleet/fleetMaterials.ts`)
- **`PaintFinishPreset`:** Category-specific `MeshPhysicalMaterial` presets (`lacquer`, `grand-tourer`, `track-satin`, `classic-enamel`) with clearcoat, metallic flake bump, and calibrated `envMapIntensity`.
- **Supporting PBR Materials:** Smoked automotive glass (`clearcoat: 1.0`, `roughness: 0.05`), dry matte carbon (`roughness: 0.84`, `envMapIntensity: 0.14` to avoid specular blowout), brushed aluminium/titanium brightwork, and matte tyre rubber (`roughness: 0.92`).

## 2. Four Driving Environment Profiles (`src/driving/environmentProfiles.ts`)
- **`proving-ground`:** Midday clear Preetham sky, `2.25` sun intensity, crisp shadows, dry asphalt (`roughness: 0.82`).
- **`racing-circuit`:** Low-angle golden-hour sunlight (`2.65`), amber atmospheric haze, rich contrast.
- **`scenic-road`:** Overcast alpine mist, diffuse sky fill, damp-sheen asphalt (`roughness: 0.42`).
- **`studio`:** Dark obsidian stage, twin overhead softbox Lightformers, reflective tarmac (`roughness: 0.30`).

## 3. Physics-Driven Visual Effects
- **Wheel Rotation & Steering:** Exact `YXZ` Euler ordering (`y = steerAngleRad`, `x = wheelSpinRad`, `z = 0`).
- **Surface Micro-Suspension:** Subtle vertical kerb/grass bump proportional to `speedMS` and `distanceM`.
- **Instanced Pools:** `240` skid marks + `96` grass dust + `96` tyre smoke puffs (`0` per-frame allocations).
- **Adaptive Quality:** `High` (`2048px` shadows, DPR `[1, 1.75]`), `Balanced` (`1024px`, DPR `[1, 1.25]`), `Perf` (shadows off, DPR `[0.85, 1]`).
