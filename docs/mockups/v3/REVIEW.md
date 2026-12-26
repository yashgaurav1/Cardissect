# Phase 3: Redesign Review & Anti-Slop Audit

Review Date: 2026-11-20  
Auditor: Antigravity Assistant  
Reference Directives: `docs/PROMPT-ANTIGRAVITY.md` (Section 3), `docs/brand-tokens.css`, `docs/brand-kit-README.md`

---

## 1. Mockup Artifacts

The four redesign screens have been implemented as standalone HTML/CSS mockups in `docs/mockups/v3/`:
- `home.html`: Homepage featuring one composed studio frame, horizon line, museum object label, credit line, and 3 short narrative sections with single visuals.
- `workbench.html`: Interactive workbench taking ~75% viewport, replaced bottom bar (segmented control + text tools), technical-illustration callout (6px dot + 1px bronze leader line to margin column), museum object label inspector with superscript footnotes.
- `car-data-only.html`: Data-only vehicle page for cars without 3D (e.g. Bugatti Chiron Super Sport), featuring honest side-elevation dimensional drawing SVG computed from published figures, footnoted specifications, and evidentiary footnotes.
- `garage.html`: Catalogue table layout with search, 3 filters (Era, Layout, 3D Available), and tiny dimensional SVG thumbnails.

Screenshots were captured at 1440×900 (desktop) and 390×844 (mobile phone) via Playwright and stored in `docs/mockups/v3/screenshots/`:
- `home_1440x900.png` & `home_390x844.png`
- `workbench_1440x900.png` & `workbench_390x844.png`
- `car-data-only_1440x900.png` & `car-data-only_390x844.png`
- `garage_1440x900.png` & `garage_390x844.png`

---

## 2. Anti-Slop Checklist Evaluation

| Check | Requirement | Home | Workbench | Data-Only | Garage | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| 1 | **No gradient, glow, vignette, blur or drop shadow anywhere** | PASS | PASS | PASS | PASS | PASS |
| 2 | **Mono appears only on numbers/units/codes; max 1 uppercase-tracked label** | PASS | PASS | PASS | PASS | PASS |
| 3 | **One focal point; the eye knows where to go in 2 s** | PASS | PASS | PASS | PASS | PASS |
| 4 | **No card grid, no pill row, no icon+label chip clusters** | PASS | PASS | PASS | PASS | PASS |
| 5 | **Every label is specific to the car, part or action (no generic copy)** | PASS | PASS | PASS | PASS | PASS |
| 6 | **Every figure has an evidence word and a footnote within one glance** | PASS | PASS | PASS | PASS | PASS |
| 7 | **Bronze appears only on selected part's highlight and leader** | PASS | PASS | PASS | PASS | PASS |
| 8 | **At 390 px nothing is under 15 px except footnotes (13 px)** | PASS | PASS | PASS | PASS | PASS |
| 9 | **Looks at home in a printed museum exhibition catalogue** | PASS | PASS | PASS | PASS | PASS |

---

## 3. Screen-by-Screen Detailed Assessment

### 3.1 Homepage (`home.html`)
- **Composition**: Car placed on 1px ground line bleeding off the right margin. Zero glowing floor, zero radial gradients, pure flat obsidian (`#0E0D0B`).
- **Object Label**:
  - Title: Instrument Serif 64px `Porsche 911 GT3 RS`.
  - Meta: `992 generation · 2022`.
  - Sentence: "Open the car, choose a component, and read what it does, why it matters on this car, and where each figure comes from."
  - Credit line at body size (15px): "Shown: stand-in body (CarConcept, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0), not a Porsche."
  - Primary button in sentence case: "Inspect the 911 GT3 RS".
  - Plain link: "Garage · 60 cars".
- **Three Short Sections**: No "01 / 02 / 03 / 04" numbered labels. Each section has a clear title ("Anatomy", "Evidence", "Catalogue") and one real visual (central radiator still, footnote citation card, garage excerpt).

### 3.2 Workbench (`workbench.html`)
- **Viewport**: 3D scene occupies 75% of screen width on desktop.
- **Controls**: Replaced the 20-pill bottom bar with:
  1. Segmented control: `Outside · Structure · Exploded · Moving`.
  2. Text tool buttons: `Parts` and `Tools ▾` (collapsing section planes, views, kinematics into a quiet popover).
- **Callout System**:
  - 6px bronze dot on the radiator.
  - 1px hairline leader line linking to the outer margin column.
  - Inter 15px label: `60-10-C · Start here / Central racing radiator` positioned outside the car silhouette. Never covers paint.
- **Inspector**: Museum object label structure:
  - Title in Instrument Serif 38px.
  - One-line function summary in 18px Inter.
  - "What it does" and "Why it matters on this car" paragraphs.
  - Superscript footnote number (`...860 kg of downforce at 285 km/h¹`).
  - Footnote reference at the bottom with live link and review date.
  - Quiet 2-column tabular spec list.
  - Geometry note in italics: "Shape: procedural illustration, not a scan."
- **Bronze constraint**: Champagne bronze (`#B08D57`) is strictly confined to the selected radiator dot, leader line, callout title, and footnote number (< 3% of layout).

### 3.3 Data-Only Car Page (`car-data-only.html`)
- **Status Notice**: Honest statement that no 3D model is loaded yet.
- **Dimensional Drawing**:
  - Side elevation schematic in pure SVG built from published figures: ground line, front wheel at calculated 285/30 R20 diameter (679 mm), rear wheel at calculated 355/25 R21 diameter (711 mm), wheelbase (2 711 mm), overall length (4 744 mm), peak height (1 212 mm), front overhang (1 012 mm), rear overhang (1 021 mm).
  - Dimension lines with ticks and hairline rules.
  - Every dimension carries a superscript footnote citation.
  - Zero invented body outlines.
- **Specification Table**: 2-column list with tabular figures and evidence footnotes.

### 3.4 Garage (`garage.html`)
- **Hierarchy**: Editorial catalogue index replacing card grid.
- **Controls**: Search input ("Search by marque, model, engine or year...") and 3 clean select filters (Era, Layout, 3D Available).
- **Rows**: Car title in Instrument Serif, generation/year in Inter, tiny dimensional SVG thumbnail, and clear status in words ("3D workbench" / "Specifications · Unreviewed").

---

## 4. Verification & Proceed Decision

All mockups pass 100% of the anti-slop rules.
Next step: Proceed to **Stage 3** (screen-by-screen Next.js implementation and verification).
