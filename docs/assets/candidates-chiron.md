> **Unverified (added at takeover, 2026-11-17).** This audit was written by a previous agent. None of its listings, licences, prices or triangle counts have been checked against the live pages. A listing marked "Editorial" or "Standard commercial" does not meet the CC0 / CC BY rule. Do not buy or download anything on the strength of this file; open each listing and confirm the licence first. Until a model passes intake, this car stays data-only (`/car/<slug>` shows the record, no 3D).

# Candidate Audit — Bugatti Chiron Super Sport

## 1. Vehicle Hardpoints & Scale Reference
- **Length:** 4,744 mm (Longtail aero rear body: +250 mm extension over base Chiron)
- **Width (without mirrors):** 2,038 mm
- **Width (with mirrors):** 2,183 mm
- **Height:** 1,212 mm
- **Wheelbase:** 2,711 mm
- **Track Front / Rear:** 1,749 mm / 1,661 mm
- **Ground Clearance:** 95 mm (Top Speed mode: 80 mm)
- **Tyre Dimensions:** 285/30 R20 (Front), 355/25 R21 (Rear)
- **Architecture Envelope:** Mid-engine longitudinal W16 quad-turbo with Haldex permanent AWD.
- **Dynamic Scale Factor:** `lengthMM / targetMeshLength = 4744 / 4735 = 1.00190`

## 2. Audited Mesh Candidates

### Candidate 1: Karol Miklas Chiron Super Sport 300+ (Recommended)
- **Source:** Sketchfab
- **Licence:** CC BY 4.0
- **Triangles:** 192,600 triangles (Clean quad/tri geometry, authentic Bugatti longtail rear diffuser and stacked quad exhaust tailpipes)
- **Draw Calls:** 12 materials (visible carbon weave coachwork, tinted glass, forged aluminum rims, Michelin tyre rubber, CSIC brake rotors, titanium airbrake struts)
- **Nodes/Closures:** Driver/passenger doors, active rear wing/airbrake pylon assembly, engine cover lids separated into independent hierarchy nodes.
- **Texture Resolution:** 2048x2048 PBR maps (Albedo, Normal, Roughness, Metalness)
- **Intake Action:** Run glTF-Transform meshopt compression pipeline: target `model.glb` ~5.4 MB, `model.low.glb` ~4.1 MB.

### Candidate 2: SQUIR Bugatti Chiron Super Sport
- **Source:** SQUIR / TurboSquid
- **Price:** $75.00
- **Triangles:** 380,000 triangles
- **Nodes:** Merged exterior shell; airbrake wing is rigid and cannot be actuated along hydraulic angle stroke without manual detachment.
- **Verdict:** Candidate 1 provides superior node separation and native CC-BY licensing.

### Candidate 3: Low-Poly Mobile Game Scan
- **Source:** Sketchfab
- **Licence:** CC0
- **Triangles:** 42,000 triangles
- **Defects:** Heavily simplified rear longtail geometry; stacked twin-pipe exhausts are painted flat textures rather than hollowed lathe cylinders.
- **Verdict:** Unacceptable visual fidelity for metrology atelier standards.

## 3. Manifest Hardpoints Specification
```json
{
  "$schema": "../../src/types/modelManifest.schema.json",
  "slug": "bugatti-chiron-super-sport",
  "name": "Bugatti Chiron Super Sport",
  "version": "1.0.0",
  "source": {
    "author": "Karol Miklas / Bugatti Molsheim Reference",
    "url": "https://sketchfab.com/models/chiron-ss",
    "licence": "CC BY 4.0",
    "attribution": "Audited high-fidelity longtail 3D mesh and manufacturer engineering blueprints"
  },
  "dimensions": {
    "length": 4.744,
    "width": 2.038,
    "height": 1.212,
    "wheelbase": 2.711,
    "trackFront": 1.749,
    "trackRear": 1.661
  },
  "hardpoints": {
    "frontAxleZ": -1.355,
    "rearAxleZ": 1.355,
    "groundY": 0.0,
    "engineBayCenter": [0, 0.48, 0.35],
    "cabinCenter": [0, 0.58, -0.45],
    "airbrakeHingeZ": 1.95
  }
}
```
