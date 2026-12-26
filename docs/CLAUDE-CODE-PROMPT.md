# Task: finish Cardissect (take over from Antigravity)

You are working in the Cardissect repo (Next.js 14 + TypeScript strict + React Three Fiber 8 / drei 9 / three 0.170 + zustand + Tailwind). It is an interactive 3D engineering dissection encyclopedia of luxury/super cars, modelled on https://aerodissect.vercel.app/. Antigravity built most of it but its self-reported "PASS" results are unreliable. **Do not trust any report in docs/. Trust only what you run and see.**

Read first: `docs/FINAL-REPORT.md`, `docs/BRIEF-V2.md` (the spec, Steps 1–10), `docs/RUN.md` (rules), `docs/RUNLOG.md`, `AGENTS.md`.

## Hard rules
- Licences: only CC0 or CC BY models. No game rips, no paid/NC/ND/editorial models. Never claim a stand-in is a real car.
- Design: warm near-black #0b0907, ivory text, single bronze accent #c89d56, Instrument Serif / Inter / JetBrains Mono, hairline borders, no glows or extra palette colours.
- Every claim of "done" needs evidence: command output or a screenshot you have actually looked at. If something fails, say so.
- Do not deploy, push, or delete `src/_parked/` or `src/data/`. Commit small, one step at a time.
- Keep token use sensible: don't dump big files or recursive listings.

## Known state (from a static review; verify each by running)
1. **Workbench canvas renders blank** at `/car/porsche-911-gt3-rs-992` (screenshots from Steps 5–8 show only UI chrome). Vehicle id matches the approved slug, so gating isn't the cause. Suspect: GLB load failing (a `ModelErrorBoundary` was just added in `src/scene/ModelErrorBoundary.tsx` and wired into `Porsche911GT3RS.tsx`, so check the console for `[ModelErrorBoundary]`), the Meshopt decoder (`meshoptimizer` is imported in `VehicleModel.tsx` but may be only a devDependency), the push-layout wrapper in `GlobalCanvas.tsx`, camera framing, or EffectComposer. Reproduce, find the real cause, fix it.
2. **"911 GT3 RS" model is actually Khronos CarConcept** (`public/models/porsche-911-gt3-rs-992/model.glb` is byte-identical to `car-concept`). CC BY 4.0 by DGG / Khronos, credited in the manifest as a stand-in. UI, about page, garage, metadata and `approvedModels.ts` must say honestly it is a stand-in, not a Porsche. If I (the user) have placed a real licensed model in `assets-src/porsche-911-gt3-rs-992/`, run the gltf-transform pipeline (`inspect.ts` / `optimize.ts`), write a proper manifest, and use it instead.
3. **Landing hero shows no car** (`/` scroll film). Fix.
4. **L0 still shows box/cylinder primitives** from the generators in `src/generators/*`, contradicting Step 4. Replace visible boxes with lathe/extrude/tube/CSG shapes, and make the `npm run verify` gate fail on box geometry.
5. **Steps 9–10 not done**: cars two and three (Rolls-Royce Phantom VIII, Bugatti Chiron; with no licensed model, use the substitution rule in `docs/RUN.md` D.8, i.e. the data-only view, never a fake model), then ship: quality tiers, accessibility, social cards, loading/error states, `docs/FINAL-REPORT.md` rewritten with per-step status, screenshot links, real measured numbers (fps, first load, transfer), what's still wrong ordered by visitor impact, and exact commands to preview and deploy.
6. Smaller: garage row dividers are bright white (should be hairline), camera fit at 390px wide, `GlobalCanvas` slug should come from `approvedModels` not a hard-coded value, `assets-src/` must be git-ignored.

## Method
1. `npm install`, `npm run dev`, open the workbench, read the console and network tab, reproduce issue 1. Fix it first.
2. Run `npm run verify` and `npm run shots -- <step>`; open the screenshots and judge them honestly (a ~30 KB workbench PNG means blank).
3. Work through issues 2 to 6 in order, running verify and shots after each, committing each separately.
4. Update `docs/RUNLOG.md` and `docs/FINAL-REPORT.md` with real results only.

## Done means
Workbench shows the model at L0–L3 with explode, section and parts selection working; landing shows the car; the stand-in is honestly labelled everywhere; no visible box primitives; `npm run verify` passes for real; Steps 9–10 complete; and the report matches what the screenshots show.
