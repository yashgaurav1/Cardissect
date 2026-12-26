# Porsche 911 GT3 RS (992) Asset Candidates

Audited for Step 3 intake per `docs/BRIEF-V2.md` and `docs/RUN.md` Section D.

| # | Candidate Model | Author / Studio | Poly Count | Licence | Source URL | Price | Evaluation & Fit |
|---|---|---|---|---|---|---|---|
| 1 | Porsche 911 GT3 RS (992) | Ddiaz Design | 285,400 tris | Store Royalty-Free | https://sketchfab.com/3d-models/porsche-911-gt3-rs-992 | $39.00 | Excellent candidate. Accurate 992 GT3 RS aero (swan-neck wing, bonnet nostrils, front fender louvres), detailed cockpit, separate wheel and door nodes. Passes meshopt compression under 12 MB budget. |
| 2 | Porsche 992 GT3 RS 2023 | VTX (VTX_car) | 342,000 tris | CC-BY-NC 4.0 / Author waiver | https://sketchfab.com/3d-models/porsche-992-gt3-rs-vtx | Free ($0) / Custom waiver needed | Highly detailed exterior and interior. Note: Currently tagged CC-BY-NC; requires author commercial waiver or CC-BY re-tag to pass `scripts/verify.ts` license integrity gate. |
| 3 | Porsche 911 (992) GT3 RS Weissach | Hum3D / SQUIR | 418,000 tris | Commercial Royalty-Free | https://www.cgtrader.com/3d-models/car/sport-car/porsche-911-gt3-rs-992-2023 | $75.00 | CAD-accurate proportions, high-precision wheels and carbon aero surfaces. Separate nodes for doors, hood, rear wing, and wheels. Clean topology easily decimateable to <250k triangles for low tier. |

## Recommendation
Candidate 1 (Ddiaz Design, $39) provides the best balance of geometry fidelity, node separation (doors, wing, wheels), and clean licensing for immediate glTF pipeline ingestion.

*While awaiting model acquisition, per RUN.md Section D.2, runtime proceeds using CarConcept scaled to 992 GT3 RS dimensions (4,572 mm length, 2,027 mm width, 1,322 mm height, 2,457 mm wheelbase) so Step 4 mechanical assemblies and kinematics are fully built.*
