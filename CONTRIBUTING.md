# Contributing to Car Dissect

Car Dissect is an open, museum-grade automobile dissection encyclopedia. This guide outlines how to contribute new vehicle records, 3D model assets, and sourced technical stories.

---

## 1. Evidentiary Standards & Sourcing Rules

Car Dissect upholds strict evidentiary standards. Never guess or invent numbers.

1. **Zero Unverified Figures:** Every numeric field requires a valid `source` URL and a declared `confidence`: `'published'`, `'derived'`, or `'estimated'`.
2. **Primary Sources First:** Cite official manufacturer technical releases, homologation documents, or verified instrumented road tests.
3. **Null Safety:** If a figure is not verified on a primary source, leave it `null` and let the UI render a dash (`—`). Never fabricate figures.
4. **Link Integrity:** Sources must be live or have an archived snapshot (`archiveUrl`). Run `npm run check:links` before submitting.

---

## 2. Adding a New Vehicle Record

1. Create a JSON record in `src/data/vehicles/<make>-<model>-<slug>.json`.
2. Follow the strict `VehicleRecordSchema` (`src/types/vehicle.ts`):
   - Include general dimensions (lengthMM, widthMM, heightMM, wheelbaseMM, curbWeightKG).
   - Detail the powertrain, chassis, aerodynamics, and suspension architectures.
   - Assign valid 2-digit ADS-2026 system codes (e.g. `10` body/frame, `15` closures, `20` engine, `30` transmission, `50` brakes, `60` cooling, `65` aero).
3. Validate your record against the schema:
   ```bash
   npm run validate:data
   ```

---

## 3. 3D Model Intake Pipeline

To enable the interactive 3D workbench for a vehicle:

1. **Licensing:** The 3D model must be licensed under CC0 or CC BY 4.0. Commercial/restricted licenses are not permitted.
2. **Storage:**
   - Place full-resolution model in `public/models/<slug>/model.glb` (max 12 MB).
   - Place performance model in `public/models/<slug>/model.low.glb` (max 5 MB).
   - Compress geometry using meshoptimizer (`gltf-transform meshopt`).
3. **Manifest:**
   Create `public/models/<slug>/manifest.json` conforming to `ModelManifestSchema` (`src/types/modelManifest.ts`):
   ```json
   {
     "$schema": "../manifest.schema.json",
     "slug": "<slug>",
     "nativeLengthMM": 4572,
     "license": "CC BY 4.0",
     "attribution": "...",
     "sourceUrl": "https://...",
     "paint": { "hex": "#5A1C19", "type": "metallic" },
     "transform": {
       "offset": [0, 0, 0],
       "rotation": [0, 0, 0],
       "scale": [1, 1, 1]
     },
     "hardpoints": {
       "wheelbaseMM": 2457,
       "frontAxleZ": 1.25,
       "rearAxleZ": -1.25,
       "engineOrigin": [0, 0.45, -1.45]
     },
     "parts": [...]
   }
   ```

---

## 4. Vehicle Module & Sourced Stories

Each 3D-enabled car lives in its own module: `src/vehicles/<slug>/`:
- `generators.tsx`: Procedural internal assemblies anchored to the model hardpoints.
- `framing.ts`: Dynamic camera framing presets derived at runtime from manifest hardpoints.
- `stories.json`: Sourced plain-language narratives for components:
  - `title`: Museum title.
  - `what`: Short description of function.
  - `why`: Engineering significance on this specific car.
  - `detail`: Verified fact with superscript citation and link to primary source.
  - `geometry`: `'stand-in'` (GLB mesh), `'illustration'` (procedural), or `'none'` (unmodelled).

---

## 5. Verification & Testing

Every pull request must pass the automated verification gates:
```bash
npm run verify        # Static checks, linting, unit tests, data validation, build
npm run journey       # Playwright end-to-end user journeys (desktop, phone, touch, keyboard)
npm run shots -- 11   # Multi-resolution visual regression captures
```
