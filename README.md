# Car Dissect

An interactive automotive engineering exhibit. The flagship journey: open the homepage, enter the Porsche 911 GT3 RS (992) workbench, select a component, read what it does and why it matters on this car, and follow the source behind each figure.

## What is in the build (checked 2026-11-19)

| Route | What a visitor gets |
|---|---|
| `/` | The 911 GT3 RS in 3D, one sentence, "Inspect the 911 GT3 RS", the garage link, how evidence is labelled |
| `/car/porsche-911-gt3-rs-992` | 3D workbench: labelled hotspots, parts list with a "Start here" group, plain-language inspector with sources, four dissection levels, explode, section planes, a straight-line run in the cockpit |
| `/car/<slug>` (59 others) | Specifications with an evidence label and source beside each figure. No 3D |
| `/garage` | All 60 cars, split into "Interactive 3D" (1) and "Specifications and sources" (59), with evidence counts |
| `/about`, `/coding-system` | Method, model attribution and licences; the project's own system codes (an internal convention, not a standard) |
| `/lab/model` | Asset lab for writing manifests. Development only (404 in production unless `NEXT_PUBLIC_ENABLE_LAB=1`) |

### Honest limits
- **The 911's 3D body is stand-in geometry**: CarConcept, © 2024 Darmstadt Graphics Group GmbH, model and textures by Eric Chadwick, CC BY 4.0, scaled to the 911's length. It is labelled wherever it appears. A licensed 992 GT3 RS model has not been sourced.
- Engine, gearbox, suspension, brakes, cooling and frame inside it are **procedural illustrations** laid out from the record, labelled as such in the inspector.
- No millimetre measurements are offered: the geometry is not accurate enough.
- Runs (standing start, 100–0) are computed by `src/simulation/LongitudinalModel.ts` from the record. The 911 lands within 10% of the published 0–100, 0–200 and 100–0 figures and on the published top speed. The lap and electric cars use a scripted profile, labelled in the cockpit.
- Evidence labels: **published** means the exact figure appears on the linked page; **derived** means calculated from published figures; **estimated** means not confirmed against a live primary source. Many records cite a Porsche press-kit URL that now returns 404; for the 911 those figures were re-checked against the live Porsche Newsroom release and downgraded where it does not state them.

## Commands

```bash
npm install
npm run dev            # http://localhost:3000
npm run verify         # gates: imports, file size, palette, copy, geometry, manifests, types, lint, tests, data, build
npm test               # unit tests for live code
npm run validate:data  # vehicle record schema and sourcing rules
npm run shots -- 10    # screenshots and measurements (needs a running server; see docs/FINAL-REPORT.md)
```

`npm run verify` builds into `.next-verify` so it can run beside `npm run dev`. Deployment target is Vercel (`npx vercel --prod`); it has not been deployed from this repository.

## Stack

Next.js 14 (App Router), TypeScript strict, React Three Fiber 8, drei 9, three.js 0.170, three-bvh-csg, zustand, Tailwind CSS, zod.

## Brand

Car Dissect brand kit, Edition 02 (`docs/brand-kit-README.md`, `docs/brand-tokens.css`): obsidian `#0E0D0B`, graphite `#1C1A17`, ivory `#F2EDE4`, stone `#8C867B`, champagne bronze `#B08D57` (under 5% of any layout). Instrument Serif for headings with "Dissect" in italic, Inter for reading, JetBrains Mono for labels and figures. Monogram in `public/brand/`.

## Where things are

- `src/data/vehicles/*.json` vehicle records; `src/data/partStories.ts` plain-language component stories with sources
- `public/models/<slug>/manifest.json` model provenance, transform, hardpoints, roles, parts
- `src/scene/` 3D view; `src/generators/` procedural mechanical systems; `src/simulation/` run model
- `docs/FINAL-REPORT.md` status, measurements and known limits; `docs/RUNLOG.md` change log
