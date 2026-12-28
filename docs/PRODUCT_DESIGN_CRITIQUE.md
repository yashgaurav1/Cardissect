# CarDissect — Product Design Critique (`docs/PRODUCT_DESIGN_CRITIQUE.md`)

**Inspected Routes:** `/`, `/garage`, `/compare`, `/coding-system`, `/car/porsche-911-gt3-rs-992`, `/car/porsche-911-gt3-rs-992/specs`, `/about`, `/drive/porsche-911-gt3-rs-992`, `/drive/porsche-911-gt3-rs-992?cockpit=1`, `/multiplayer`  
**Viewports:** `1920×1080`, `1440×900`, `1366×768`, `768×1024`, `375×812`

## Route & Feature Inventory
- `/` — 3D 911 hero stage, capabilities strip, Flat-6 schematic, 6 featured studies, evidence block, footer.
- `/garage` — Fleet Readiness Matrix, Showroom Spotlight, 60-vehicle search/filter/sort/compare grid with Dissect/Cockpit/Drive/Race actions.
- `/car/[slug]` — 5-layer WebGL dissection workbench (Outside, Body off, Systems, Parts, Moving), Power Flow, Sit inside, Sound, Lighting.
- `/car/[slug]/specs` — Scaled blueprint, sourced specs, evidence badges.
- `/compare` — Architecture comparisons (Flat-6 vs Inline-6, NA vs Turbo, RWD vs AWD, ICE vs EV, Transmissions).
- `/coding-system` — ADS-2026 2-digit system taxonomy with car-silhouette locators.
- `/drive/[slug]` — 120 Hz dynamics, Proving Circuit, 3D Driver Cockpit + TFT cluster, AI Race, Multi-bus Web Audio.
- `/multiplayer` — 2–8P WebSocket paddock (`CAR-XXXXXX` rooms).

## Observed Issues & Priorities
| ID | Severity | Route / Viewport | Observation & Root Cause | Fix |
|---|---|---|---|---|
| **P1-1** | P1 | `/` (`1440×900`) | Driving, 3D Cockpit, AI Racing, and 2–8P Multiplayer are absent from the Homepage hero/capabilities/footer despite being core product capabilities. | Add direct Driving & Paddock showcase band, hero quick link, and full product footer on `/`. |
| **P2-1** | P2 | `/` (`1440×900`) | `Featured studies` cards are text-only; `Evidence` section has 1 lonely citation box. | Add scaled `CarSilhouette` previews to Featured studies and a 3-citation primary-source Evidence grid. |
| **P2-2** | P2 | `SiteHeader` (`768×1024`) | 7 nav links sit tightly beside `Car Dissect` at `768px` tablet width. | Tighten tablet spacing (`gap-1 lg:gap-2.5 text-[12px] lg:text-[13px]`) so `768px` breathes cleanly. |
| **P3-1** | P3 | `/car/[slug]/specs` | Centered car title repeats `"911 GT3 RS"` beside the `"911 GT3 RS"` nav link. | Already clean via flex layout; keep consistent across all sub-routes. |
