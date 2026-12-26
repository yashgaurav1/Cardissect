# CarDissect — Next Steps & Continuation Plan

Exact continuation point after the 2026-12-26 session (`verify` 14/14 PASS, `task-975` / `task-1051` serving `http://localhost:3100`).

## Immediate Owner Actions
1. **Git identity & commit:** Provide preferred email for `git config --global user.name "Yash Gaurav"` and `git config --global user.email "..."`, then commit the verified working tree on `main`.
2. **Visual & audio sign-off:** Review `docs/qa/cars-sheet.png` (G3/G4), inspect the live app on `http://localhost:3100`, and listen to Level 4 `Moving` engine audio on real speakers (G5).
3. **Rimac Nevera data decision:** Confirm whether to update `rimac-nevera.json` to match `rimac-automobili.com/nevera/` (`4745/2052/1240 mm`, `2340 Nm`).

## High-Priority Engineering Roadmap
1. **Visual check of Wave 3 Batch 1:** Confirm `lamborghini-miura-p400sv` oval headlamp (`lift = 0.013`), `rimac-nevera` EV `Power path`/`Cooling` overlays (no `Exhaust`), and `porsche-911-gt3-rs-992` hero `Airflow` overlay on `http://localhost:3100` (blocked by browser subagent `429` quota limit).
2. **G6 Honest Data Batches (Next 48 cars):**
   - Use Playwright-rendered fetches (`scripts/verify-sources.ts`) for JS-rendered official pages (`cars.mclaren.com`, `pagani.com/utopia/`, `rolls-roycemotorcars.com`), caching verified plain text into `docs/sources/<sha1>.txt`.
   - Find and HTTP-verify live official press-release replacements for the 4 cars with newly flagged dead URLs (`bugatti-chiron-super-sport`, `ford-gt40-mk2`, `porsche-911-gt3-rs-4-0-997`, `porsche-taycan-turbo-gt`) and remaining unreachable links from `check:links`.
2. **Visual Polish Pass #2:**
   - Eliminate the faint red upper-edge sliver on `oval` headlamps (`lamborghini-miura-p400sv`, `bodySurface.ts` `spotPatch` / `fleetSeams.ts`).
   - Expand dual-depth encyclopedia entries (`src/data/componentEncyclopedia.ts`) for remaining minor sub-parts (e.g., ignition coils, fuel pumps, HVAC, control units).
   - Add per-part GLB mesh mapping for any newly licensed CC0/CC BY exterior/interior car models placed into `public/models/<slug>/`.
3. **Automated QA Expansion:**
   - Re-run full 60-car fleet contact sheet capture and `acceptance.ts` walkthrough on the latest build (`NEXT_DIST_DIR=.next-verify`).
   - Add G5 automated Playwright audio check script verifying `AudioContext` state + RPM-to-frequency change across flat-6, V8, V12, W16, and EV.
   - Install `cross-env` (or switch `start:verify` to a portable Node script) so `npm run start:verify` runs cleanly on macOS, Linux, and Windows.
4. **Deployment (when approved):** Configure hosting target and run final clean `npm run build` + `npm run verify`.
