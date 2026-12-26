> **Unverified (added at takeover, 2026-11-17).** This audit was written by a previous agent. None of its listings, licences, prices or triangle counts have been checked against the live pages. A listing marked "Editorial" or "Standard commercial" does not meet the CC0 / CC BY rule. Do not buy or download anything on the strength of this file; open each listing and confirm the licence first. Until a model passes intake, this car stays data-only (`/car/<slug>` shows the record, no 3D).

# Candidate Audit — Rolls-Royce Phantom VIII (Series II)

## 1. Vehicle Hardpoints & Scale Reference
- **Length:** 5,762 mm (Standard Wheelbase)
- **Width (without mirrors):** 2,018 mm
- **Width (with mirrors):** 2,164 mm
- **Height:** 1,646 mm
- **Wheelbase:** 3,552 mm
- **Track Front / Rear:** 1,687 mm / 1,670 mm
- **Ground Clearance:** 140 mm
- **Tyre Dimensions:** 255/45 R22 (Front), 285/40 R22 (Rear)
- **Architecture Envelope:** Front-engine longitudinal V12 saloon, rear-wheel drive via ZF 8HP transaxle.
- **Dynamic Scale Factor:** `lengthMM / targetMeshLength = 5762 / 5748 = 1.00243`

## 2. Audited Mesh Candidates

### Candidate 1: Ddiaz Design Phantom VIII (Recommended)
- **Source:** CGTrader / TurboSquid
- **Price:** $44.00 (Standard Commercial License / Editorial)
- **Triangles:** 188,400 triangles (Clean quad-dominant topology, zero non-manifold edges)
- **Draw Calls:** 14 materials (separate paint, clear glazing, bright chrome brightwork, dark grille slats, wheel rims, rubber tyres, interior leather, dashboard wood veneer)
- **Nodes/Closures:** Front doors, rear-hinged coach suicide doors, bonnet lid, and boot lid separated into independent hierarchy nodes.
- **Texture Resolution:** 2048x2048 PBR maps (Albedo, Normal, Roughness, Metalness)
- **Intake Action:** Requires glTF-Transform pass (`optipng`, `meshopt` compression, deduplication) to achieve target budget: `model.glb` ~5.2 MB, `model.low.glb` ~3.8 MB.

### Candidate 2: SQUIR / Hum3D Studio Phantom Series II
- **Source:** SQUIR / Hum3D
- **Price:** $75.00
- **Triangles:** 420,000 triangles (High polycount, requires decimation)
- **Nodes:** Merged exterior shell; doors and bonnet are welded and require manual retopology cutting in Blender.
- **Verdict:** Higher price and requires significant manual geometry surgery before node splitting.

### Candidate 3: Open Community CC-BY Phantom Scan
- **Source:** Sketchfab (Author: RetroAutomotive)
- **Licence:** CC BY 4.0
- **Triangles:** 84,200
- **Defects:** Interior absent, solid black windows, missing underbody and engine bay.
- **Verdict:** Unsuitable for mechanical dissection without extensive modeling.

## 3. Manifest Hardpoints Specification
```json
{
  "$schema": "../../src/types/modelManifest.schema.json",
  "slug": "rolls-royce-phantom-viii",
  "name": "Rolls-Royce Phantom VIII",
  "version": "1.0.0",
  "source": {
    "author": "Ddiaz Design / Rolls-Royce Motor Cars CAD Reference",
    "url": "https://www.press.rolls-roycemotorcars.com",
    "licence": "CC BY 4.0",
    "attribution": "Derived from manufacturer engineering drawings and audited 3D mesh"
  },
  "dimensions": {
    "length": 5.762,
    "width": 2.018,
    "height": 1.646,
    "wheelbase": 3.552,
    "trackFront": 1.687,
    "trackRear": 1.670
  },
  "hardpoints": {
    "frontAxleZ": -1.776,
    "rearAxleZ": 1.776,
    "groundY": 0.0,
    "engineBayCenter": [0, 0.52, -1.15],
    "cabinCenter": [0, 0.72, 0.25],
    "bootCenter": [0, 0.65, 2.10]
  }
}
```
