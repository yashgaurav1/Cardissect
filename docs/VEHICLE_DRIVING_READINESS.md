# CarDissect — Vehicle Driving Readiness & Classification Registry

Updated: 2026-12-28 (IST)

## 1. Honest Asset & Readiness Policy
Every vehicle in the 60-vehicle catalogue is classified strictly by what is **actually built, configured, and validated** — never by UI placeholders.

### Readiness States (Cumulative Capabilities)
1. **Catalogue Only:** Verified JSON record (`src/data/vehicles/<slug>.json`).
2. **Exterior Ready:** Dedicated GLB (`Stand-in + Procedural`) or dimension-scaled procedural envelope (`Educational approximation`).
3. **Cockpit Ready:** Vehicle-specific `driverEye` coordinates, animated steering wheel, and synchronized live cluster (`RPM`, `km/h`, `Gear`, `Ignition`, `Headlights`, `Handbrake`).
4. **Audio Ready:** Vehicle-specific firing-order / EV / turbo synthesis profile (`getVehicleAudioConfig`) with interior/exterior acoustic filtering.
5. **Drive Ready:** Validated `VehicleDrivingConfig` (`mass`, `CG`, `wheelbase`, `track`, `torque curve`, `gear ratios`, `drivetrain`, `aero`, `brakes`) verified in fixed-timestep physics tests.
6. **AI Race Ready:** Validated against spline racing-line corner braking and checkpoint completion.
7. **Multiplayer Ready:** Synchronized compact state (`x, z, yaw, speed, steer, rpm, gear, lap, checkpoint`) tested across multiple clients.

## 2. Current Fleet Classification Summary (`60` Vehicles)
- **OEM-Authentic CAD:** `0 / 60`
- **Reference Stand-in + Procedural (`porsche-911-gt3-rs-992`):** `1 / 60` — Phase 1 primary driving vertical slice.
- **Priority Fleet ICE Benchmark (`lamborghini-huracan-sto`):** `1 / 60` — Phase 3 AI opponent (`5.2L V10 NA`, `1-6-5-10-2-7-3-8-4-9`, distinct weight distribution & acoustic profile).
- **Priority Fleet EV Benchmark (`rimac-nevera`):** `1 / 60` — 4-motor AWD instant-torque & electric inverter audio profile.
- **Remaining Fleet (`57 / 60`):** `Educational approximation` geometry; progressively onboarded through `src/driving/readinessRegistry.ts` derived from verified JSON records (`estimated` fallback parameters explicitly flagged where OEM data like `frontalAreaM2` or `weightDistributionFrontPct` is unavailable).

An interactive **Readiness Matrix** is exposed via `/api` / `/multiplayer` or `/garage` readiness summary without inflating any unvalidated car to `Multiplayer Ready`.
