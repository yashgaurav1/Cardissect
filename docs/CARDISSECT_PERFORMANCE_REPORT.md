# CarDissect — Performance Report (`docs/CARDISSECT_PERFORMANCE_REPORT.md`)

- **Desktop Driving (`1920×1080`, `High` preset):** Sustained **`60 fps`** measured in-engine (`High 60 fps` HUD sampler) during acceleration, steering, cockpit view, and barrier collisions.
- **Bundle Budgets (`next build`):**
  - Shared First-Load JS: `87.6 kB`
  - `/car/[slug]`: **`229 kB`** (strictly within `240 kB` budget)
  - `/garage`: `128 kB`
  - `/drive/[slug]`: `422 kB` (isolated R3F driving world)
  - `/multiplayer`: `444 kB` (isolated R3F + WebSocket paddock)
- **Optimisations Implemented:** Zero per-frame `THREE.Vector3()` allocations in `DriveCameraController`, `InstancedMesh` rendering for perimeter trees (`180`), tyre stacks, light posts, and skid marks (`240`), `15 Hz` throttled React HUD sync decoupled from `120 Hz` fixed-timestep physics, and `High / Balanced / Perf` adaptive DPR + shadow map presets.
