# CarDissect — Known Issues & Honest Limitations

Updated: 2026-12-26.

## Architectural & Asset Limitations (By Design / Needs Assets)
1. **Illustrative geometry on 59 fleet cars:** Without licensed CC0/CC BY exterior CAD/scans, 59 vehicles use parametric lofted silhouettes derived from published dimensions and layouts. They are intentionally labelled *"Illustrative, not a model of the real car."*
2. **Porsche 911 GT3 RS (992) exterior shell:** Uses a stand-in GLB shell paired with procedural internal system GLBs (`20–70.glb`), explicitly labelled as not the real car.
3. **Engine audio is synthesized:** Web Audio firing-order synthesis provides responsive RPM/throttle cues, not genuine manufacturer exhaust recordings. Ear-listening QA on real speakers (G5) remains open for owner sign-off.
4. **Schematic flow overlays are conceptual:** `Airflow`, `Power path`, `Cooling`, and `Exhaust` overlays illustrate layout pathways derived from each car's geometry and drivetrain — not CFD or flow-bench measurements.

## Data & Citation Items (G6)
1. **Unquoted published figures:** `104` of `1,517` published figures carry verified verbatim quotes (`12/60` cars; `3.5%` overall on `report:quotes`). The remaining `1,413` published figures await source fetching and manual quote verification.
2. **Dead / soft-404 URLs:**
   - **218 fields** across 5 cars (`bugatti-chiron-super-sport.json`, `ford-gt40-mk2.json`, `porsche-911-gt3-rs-4-0-997.json`, `porsche-911-gt3-rs-992.json`, `porsche-taycan-turbo-gt.json`) were confirmed 404/soft-404 on 2026-12-26 and honestly updated to `sourceStatus: "dead"`.
   - Earlier `check:links` audit also flagged unreachable URLs across 13 files (see `docs/RUNLOG.md`), and Ferrari (`www.ferrari.com`) / Bentley Motors (`www.bentleymotors.com`) returned HTTP `403` to non-browser clients (never bypassed).
   - Several older SPA sites (`cars.mclaren.com`, `media.mercedes-benz.com`, `www.pagani.com/utopia/`) serve client-rendered HTML shells that require headless browser rendering or press release PDFs to verify quotes.
3. **Rimac Nevera official page discrepancy:** Live `rimac-automobili.com/nevera/` lists `Length 4745 mm`, `Width 2052 mm`, `Height 1240 mm`, `Torque 2340 Nm`, while the JSON holds `4750`, `1986`, `1208`, `2360`. Left unchanged pending owner confirmation.

## Minor Visual Polish Items
1. **Git commit identity:** Local Git repo is initialized on `main`, awaiting the owner's `user.email` before committing.

## Runtime / Browser Notes
- `0` console errors and `0` failed network requests observed across all live-tested routes during the 2026-12-26 verification sweep (`bugatti-chiron-super-sport`, `rolls-royce-spectre`, `aston-martin-dbx707`, `lamborghini-miura-p400sv`, `rimac-nevera`, `porsche-911-gt3-rs-992`).
- Portable `npm run start:verify` launcher (`scripts/start-verify.mjs`) replaces the missing `cross-env` dependency and starts in `~111 ms`.
