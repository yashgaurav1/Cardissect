# Fleet Asset Quality Matrix (60 Vehicles)

**Source of Truth:** `src/data/vehicleAssetManifest.ts`
**Updated:** 2026-12-28

Driving Readiness (`Drive Ready`, `AI Race Ready`, `Multiplayer Ready`) is tracked **separately** from 3D Asset Quality Tier (`A` / `B` / `C`). A vehicle can have a complete driving physics configuration while remaining an illustrative Tier C exterior.

## Tier Summary

| Tier | Definition | Count | Vehicles |
|---|---|---:|---|
| **Tier A** | High-fidelity vehicle-specific model (authentic surfaces, full materials, interior) | **0** | — |
| **Tier B** | Detailed vehicle-specific educational approximation (dedicated GLB + bespoke assemblies or Blender source) | **2** | `porsche-911-gt3-rs-992` (Stand-in + Procedural, 9 bespoke assemblies), `bentley-continental-gt-speed` (Blender 5.3.1, 4th-gen 2025 MY+ V8 PHEV, `767.9 KB` GLB) |
| **Tier C** | Illustrative parametric stand-in (dimension-based silhouette & envelope) | **58** | All remaining 58 catalogue entries |

## Prioritised Rollout Sequence (Next Tier B Builds)

1. `lamborghini-huracan-sto` — mid-engine V10 wedge archetype (already `Multiplayer Ready`)
2. `rimac-nevera` — electric hypercar archetype (already `Multiplayer Ready`)
3. `bugatti-chiron-super-sport` — long-tail W16 hypercar archetype
4. `aston-martin-vanquish-2025` — front-mid V12 GT archetype
5. `aston-martin-dbx707` — performance SUV archetype
6. `bentley-flying-spur-speed` / `rolls-royce-phantom-viii` — luxury saloon archetype

## Provenance Guarantee

No vehicle in this matrix is claimed to use official manufacturer CAD or OEM-authorised geometry.
