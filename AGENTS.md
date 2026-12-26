# AGENTS.md — Global Automobile Dissection Encyclopedia

## 1. Core Stack (Installed Libraries Only)
- **Framework:** Next.js 14 (App Router, Strict TypeScript, static export)
- **3D Graphics & Engine:** Three.js (r170), `@react-three/fiber` (v8), `@react-three/drei` (v9), `@react-three/postprocessing` (v2), `camera-controls` (v2)
- **Geometry & Spatial Acceleration:** `three-mesh-bvh`, `three-bvh-csg`
- **State & Routing:** `zustand` (atomic decoupled stores), `nuqs` (lossless URL state synchronization)
- **Styling & Icons:** `tailwindcss` (custom museum palette: Obsidian, Graphite, Ivory, Stone, Titanium), `lucide-react`
- **Validation & Device Detection:** `zod` (runtime schema validation), `detect-gpu` (self-hosted benchmarks)

## 2. Primary Commands
- `npm run dev`: Launch local development server
- `npm run build`: Validate schemas, execute Zod data checks, build static export
- `npm run test`: Run unit tests for parametric generators and physics simulation model
- `npm run validate:data`: Run strict evidentiary validation on all vehicle JSON records

## 3. Folder Map
```
├── docs/                     # Engineering specifications, brief, audits, manifest
│   ├── BRIEF.md              # Master project brief
│   ├── design-audit.md       # Comparative analysis of 20 benchmark references
│   ├── dependencies.md       # Library audit and license registry
│   ├── coding-system.md      # ADS-2026 2-digit automotive system codes
│   ├── fleet-list.md         # 60-vehicle master manifest & batches
│   ├── data-schema.md        # Zod schema & Porsche 911 GT3 RS benchmark
│   ├── architecture.md       # Unified WebGL runtime & physics engine
│   └── risks.md              # Failure modes and technical mitigations
├── src/
│   ├── app/                  # Next.js App Router (persistent canvas layout, routes)
│   ├── components/           # UI components (workbench, docks, hud, dials, table)
│   ├── scene/                # R3F scene graph, lighting, materials, camera rigs
│   ├── generators/           # Pure TypeScript procedural 3D synthesizers
│   ├── simulation/           # Deterministic longitudinal physics engine & Tone.js
│   ├── stores/               # Zustand state stores (vehicle, simulation, ui)
│   ├── types/                # Strict Zod schemas and TypeScript interfaces
│   └── data/                 # Static JSON vehicle records (sources, numbers, tree)
└── public/
    └── models/               # Hybrid GLB slots per vehicle ([id]/model.glb)
```

## 4. Uncompromising Data Rules (Section 4)
- **Zero Unverified Numbers:** Every numeric field requires a valid `source` URL and a `confidence`: `'published'`, `'derived'`, or `'estimated'`.
- **Primary Sources First:** Official manufacturer technical releases, homologation documents, and verified instrumented road tests.
- **Null Safety:** If a figure is not verified, leave it `null` and display a dash. Never invent numbers.
- **Build-Time Verification:** Build fails if any part in the parts tree lacks a 2-digit ADS-2026 code or if physical bounds are violated.

## 5. Design & Craft Principles (Section 6)
- **Atelier Meets Metrology Lab:** Quiet, expensive, exact. Near-black warm ground, ivory typography, single metal accent.
- **Paint Saturated Exclusively:** The car's physical paint is the sole saturated element on screen.
- **Typographic Rigor:** Large Display Serif with italic emphasis, neutral grotesque for UI, monospace for tabular telemetry.
- **Kinetic Weight:** Motion is weighted and purposeful (soft-close hydraulic doors). No bouncy springs.
- **Zero Brand Badges:** Marque and model names in clean typography only. No manufacturer logos or trademarked badges.
