# Task: fix every audit finding and redesign Car Dissect so it stops looking AI-generated

You are working in the Car Dissect repo (Next.js 14, TypeScript strict, React Three Fiber 8, drei 9, three 0.170, zustand, Tailwind). Start from commit `4cafde6` or later.

Read these first, in full: `docs/AUDIT.md` (the issue list you are fixing), `docs/FINAL-REPORT.md` (current state and limits), `docs/brand-kit-README.md` and `docs/brand-tokens.css` (the brand), `README.md`, `AGENTS.md`. Look at the images in `docs/qa/redesign/` and `docs/qa/step-10/`: that is what the site looks like now, and the owner calls it "AI slop".

---

## 0. Rules (non-negotiable)

1. **Evidence or it did not happen.** Every "done" needs command output or a screenshot you opened and described. Never write PASS in a report without the artefact path next to it.
2. **Never edit a gate to make it pass.** If `scripts/verify.ts`, `scripts/journey.ts`, `scripts/shots.ts` or a test fails, fix the product. You may add gates; you may not weaken one. Any change to these files goes in its own commit, explaining why it is stricter or equal. (A previous agent split a banned word as `'tele' + 'metry'` to dodge a check. Do not do anything like that.)
3. **One finding or one design step per commit**, with a message naming the audit ID (e.g. `fix(S1): pass one record to the workbench`).
4. **Do not** push, deploy, delete `src/data/`, or delete `src/_parked/` (ask first). Do not add AI-generated vehicle numbers: a figure is either on a live page you cite, or it is null and shown as a dash.
5. **Stop and ask the owner** only for: an account or key (Sentry DSN, Vercel), money (model licences), deleting `src/_parked`, the framework major upgrade going to `main`, and legal wording. Keep working on everything else.
6. After each phase run `npm run verify`, then `npm run journey` and `npm run shots -- 11` against a production build (see README). If any fails, stop the phase and fix it.
7. Keep `docs/RUNLOG.md` updated: one row per commit with audit ID, status and evidence path.

---

## Phase 1: guardrails (do first)

- **O1** GitHub Actions `ci.yml`: `npm ci`, `npm run verify` (static checks, lint, tests, data, build), `npm audit --audit-level=high` (allowed to fail until Phase 6 with a tracked waiver file), and a Playwright functional suite runnable on SwiftShader. Assert on DOM and store state, not fps. GPU perf stays a manual or nightly job.
- **CODEOWNERS**: `scripts/verify.ts`, `scripts/journey.ts`, `scripts/shots.ts`, `.github/` and `src/data/` owned by the owner.
- **A9/O2** `.gitattributes` (`* text=auto eol=lf`), `.nvmrc` (20 LTS), `"engines"` in package.json.
- **X7** Dependabot (npm and actions, weekly).
- **Commit the measurement method**: move the useful probes from the ignored `scripts/debug/` (measure3, native, ray, nodes, fps, interact, sweep) into `scripts/measure/`, tidy them, and document them in `scripts/measure/README.md`.

Acceptance: CI runs green on a branch, and you show the Actions log.

## Phase 2: quick wins (each under a day)

S1 pass the single record from the server page to `WorkbenchView` (no client import of `VEHICLE_REGISTRY`; prove the vehicle JSON chunk is gone from the client build) · U2 move `role="img"`/`aria-label` off the wrapper that contains the hotspot buttons · P5/R4 self-host the detect-gpu benchmark data, plus a 1.5 s timeout that falls back to "high" · X3 gate `window.__cardissect*` behind `NEXT_PUBLIC_QA=1` (update the QA scripts to set it) · X2 `headers()` with CSP (self only after P5), HSTS, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy · P4 `RunTicker` runs rAF only while playing · U7 phone sheet opens on "Start here" · D5 reword the validator's "Zero unverified numbers" · `hasWebGL()` releases its probe context (`WEBGL_lose_context`) · U9 subscribe to reduced-motion changes · X5 safe URL helper instead of `new URL()` in render.

Acceptance: before/after bundle table from `next build`; verify, journey and shots green.

## Phase 3: redesign — stop the AI-slop look

### 3.1 Why it looks generated now (from the screenshots)

- Uppercase, letter-spaced monospace on everything: nav, buttons, labels, table headers, tags. It reads as "template".
- "01 / … 02 / …" numbering on every section, plus bronze micro-labels: decoration, not structure.
- A car floating in a brown radial-gradient void with a glowing floor: the default "dark luxury 3D landing" look.
- Workbench: about 20 small bordered pill buttons in a bottom bar; icon-plus-label chips; a sidebar of equally weighted sections.
- Tiny muted 12 px "Stand-in model" text that nobody reads.
- Hotspots as floating dark pills that sit on top of the body.
- Everything the same visual weight; no hierarchy, no rhythm, no real grid.

### 3.2 Direction: museum object label meets engineering drawing

The brand kit says "Reveal the layers", "1 px rules, sparse centre lines, numbered sections", "one focal point", "no crowded annotations or dense grids". Interpret it as a technical exhibit catalogue, not a SaaS dark theme.

**Type**
- A real scale on a 4 px baseline: 13 / 15 / 18 / 24 / 40 / 72 px. Body Inter 15–18 px, sentence case.
- Instrument Serif for one display line per page and for object titles only.
- **JetBrains Mono only for numbers with units and part codes.** Never for nav, buttons, headings or prose.
- Uppercase tracking only for at most one small label per screen.
- Tabular figures, thin spaces in numbers (`4 572 mm`), proper units.

**Grid and composition**
- 12-column grid with visible margins. Asymmetric layouts: wide image column, narrow text column.
- A single horizon line and a centre line as the only "drawn" ornaments, used where they mean something (ground plane under the car, axis of a section).

**Colour and surface**
- Flat obsidian. **Remove every radial gradient, vignette, glow, bloom halo and gradient floor.**
- The floor is a 1 px horizon line plus a soft contact shadow.
- Graphite panels only where content needs separation.
- Bronze on exactly two things: the selected part's highlight and its leader line. Nothing else.

**Homepage**
- One composed studio frame: the car in a fixed front three-quarter crop, bleeding off the right edge, standing on the horizon line.
- Below or beside it, a **museum object label**:
  - title "Porsche 911 GT3 RS";
  - meta line "992 generation · 2022";
  - one sentence;
  - credit line "Shown: stand-in body (CarConcept, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0), not a Porsche";
  - one primary button in sentence case ("Inspect the 911 GT3 RS");
  - a plain text link to the garage.
- The stand-in fact is in the credit line at body size, not a tiny badge.
- Then at most three short sections, without numbered labels, each with one real visual: a still of a selected component, a sample evidence footnote, a garage excerpt.

**Workbench**
- The viewport takes about 75% of the screen.
- Replace the bottom pill bar with:
  - (a) a single segmented control in plain words: "Outside · Structure · Exploded · Moving";
  - (b) "Parts" and "Tools" text buttons. Tools (section, views, explode amount, run, cockpit) live in one popover.
- **Hotspots become technical-illustration callouts.** A 6 px dot on the part, a 1 px leader line to a label set in a margin column outside the car silhouette. Labels are Inter 15 px, no box. They never sit on the paint. Resolve collisions (no overlapping labels).
- The **inspector is an object label**, not a stack of chips:
  - serif title;
  - one-line function in 18 px;
  - two short paragraphs ("What it does", "Why it matters here" as small headings);
  - the sourced detail as a sentence with a **superscript footnote number**;
  - a footnote list at the bottom ("1. Porsche Newsroom, world premiere release, 17 Aug 2022. Published: the figure appears on that page. Checked 19 Nov 2026."), with the link;
  - record data as a quiet two-column list (mono only for the values);
  - a geometry note in italics ("Shape: procedural illustration, not a scan").

**Car pages without 3D (59 cars)**
- Build an **honest dimensional drawing** in SVG from published figures only. A side-elevation schematic: ground line, two wheels at the tyre diameter computed from the tyre size, wheelbase, overall length and height as dimension lines with ticks. Every dimension carries its evidence footnote. If a figure is null, that dimension is not drawn, and a dash note says why. No invented body outline.
- Then the object label and a footnoted spec list. This replaces the old "Technical specification record".

**Garage**
- An index like a catalogue: each row has the car name in serif, year and layout in Inter, a tiny version of the dimensional drawing, and the status in words ("3D workbench" / "Specifications" / "Unreviewed sources").
- Search box and three filters (era, layout, has 3D).

**About and Systems**
- Rewrite in the same voice and layout. Systems becomes a short, honest page ("Our part codes; an internal convention").

**Motion**
- One camera move per selection (600–800 ms, ease-out, no overshoot) and the leader line drawing in (300 ms). Nothing else animates.
- Reduced motion cuts both.

**Copy**
- Banned words: immersive, cutting-edge, unleash, elevate, experience (as a noun for the site), journey (in UI), seamless, precision-engineered, next-level, world-class, revolutionary, dive in, explore the power.
- Every label names the car, the part or the action. Sentence case everywhere.

### 3.3 Process for the redesign

1. Build **static mockups first** as plain HTML/CSS in `docs/mockups/v3/`: home, workbench with the radiator selected, a car page without 3D, the garage. Each at 1440×900 and 390×844, using the real copy, real figures and a real screenshot of the 3D.
2. Score each mockup against the **anti-slop checklist** below. Write the score in `docs/mockups/v3/REVIEW.md` with screenshots. Fix anything that fails before implementing.
3. Implement in small commits, screen by screen. After each, capture the same views and put old and new side by side in `docs/qa/v3/`.

**Anti-slop checklist (every screen must pass all of these):**
- [ ] No gradient, glow, vignette, blur or drop shadow anywhere
- [ ] Mono appears only on numbers/units/codes; no uppercase-tracked text except at most one label
- [ ] One focal point; the eye knows where to go in 2 s
- [ ] No card grid, no pill row, no icon+label chip clusters
- [ ] Every label is specific to the car, part or action (no generic "Explore", "Discover", "Learn more")
- [ ] Every figure has an evidence word and a footnote within one glance
- [ ] Bronze appears only on the selected part's highlight and leader
- [ ] At 390 px nothing is under 15 px except footnotes (13 px)
- [ ] It would not look out of place in a printed museum catalogue

## Phase 4: data trust (the most important product fix)

- **D1/B2**: add a `review` object per record (`status: unreviewed | partial | reviewed`, `checkedAt`, `checkedBy`). Mark all 59 non-911 records `unreviewed`. Show that status in the garage and on each car page, and change the garage evidence counts to read "unreviewed" until checked.
- **D2/D3**: schema fields per figure: `sourceStatus: live | dead | archived`, `checkedAt`, `quote` (under 25 words, from the page), `archiveUrl`. Replace `isDeadSource()` text matching with `sourceStatus`.
- **R5**: `scripts/check-links.ts` (HEAD/GET with a polite rate limit) writes `sourceStatus`. It runs weekly in CI and opens an issue on new dead links.
- Archive the Porsche release used by the stories (web.archive.org save) and store the `archiveUrl`.
- Re-verify at least the 10 most-visited cars (start with the six on the homepage fleet list) against live primary sources. Anything not on a live page is set to estimated with a note, or to null. Report counts per car.
- **Never** fill a missing figure from memory.

## Phase 5: architecture

- **A1/A2** a per-car vehicle module: `src/vehicles/<slug>/` with `manifest`, `generators.tsx` (composition), `stories.json`, `framing.ts`. Camera frames and hotspot anchors are **derived from manifest hardpoints and part bounding boxes at runtime**, not hard-coded. `StudioCanvas` loads the module by slug. There are no Porsche strings in generic code.
- **A3** URL state with `nuqs` (one source of truth for level, part, view, section). Remove the effect web in `WorkbenchView`; level-for-selection becomes a derived value.
- **A4** selectors on every zustand use; high-rate values read in `useFrame` through `getState()`.
- **A5** split `StudioCanvas` into CameraRig, SectionController, QualityProvider, DebugHooks.
- **A6** type the registry from zod (`z.infer`); remove the `as any` casts (target: zero `any` outside tests).
- **A8** tests for `findOwner`/loader-wrapper naming, `geometryKindFor`, evidence counting.
- **Story content**: move stories to `stories.json` with a schema (title, what, why, detail with footnote id). Write **20 stories for the 911**, each with a sourced detail checked on a live page. Parts without a checkable detail get what/why only and say so.

## Phase 6: reliability, performance, security

- **R1** WebGL context-loss and restore handling, using the existing error panel.
- **R3/O4** error tracking (ask the owner for a Sentry DSN; until then wire it behind an env var), Web Vitals reporting, privacy-respecting analytics events (`cta_click`, `part_select`, `source_click`) to measure the one-minute acceptance test.
- **P2** build CSG geometry at build time (serialised to `/public/models/<slug>/generated.bin`) or in a Web Worker. Show a before/after main-thread long-task trace.
- **P6** phones default to `model.low.glb` and 1K textures.
- **S4** hashed model filenames plus `Cache-Control: public, max-age=31536000, immutable`.
- **X1** framework upgrade on a **separate branch** `upgrade/next-16`: Next 16, React 19, R3F 9, drei 10, zod 4. Run the full suite there. Do not merge; report.
- Fonts: self-host from the brand kit `fonts/` (OFL) so builds do not depend on Google.

## Phase 7: tests

- **T1** Vitest and Testing Library for the inspector, parts list, hotspots (including collision layout), garage filters and URL round-trip.
- **T2/T3** convert `journey.ts` to a Playwright test suite that waits on `data-state` attributes instead of `waitForTimeout`. Add cases from the audit's second pass:
  - Esc after a hotspot selection returns to the outside view;
  - selecting the rear wing shows an in-viewport "not modelled" note;
  - a shared `?part=` link reproduces the sender's view;
  - labels do not overlap at 390 px.
- **T4** visual regression snapshots for home, garage, workbench selected and a car page without 3D.
- **T5** axe (zero serious or critical violations) and Lighthouse CI (performance ≥ 85 on `/` and the garage; accessibility ≥ 95) in CI.
- **T6** stress: 50 rapid level toggles with GPU memory flat; a synthetic 600-car registry builds and keeps the client bundle unchanged.

## Phase 8: product

- **B4** share button on a selected part (copies the URL); compare two cars (specs side by side, footnoted); printable spec sheet (print CSS).
- Remove the "Cockpit" from the default UI unless it earns its place: keep it inside Tools.
- Social cards: full CC BY credit line; the title says "stand-in body" in the image.
- Write `CONTRIBUTING.md`: how to add a car (model intake, manifest, measurement scripts, stories, sources, review).
- Archive stale docs (`BRIEF.md`, `BRIEF-V2.md`, `RUN.md`, `STATUS.md`, `architecture.md`, `design-audit.md`) to `docs/archive/`. Update `AGENTS.md` to list only installed libraries.

---

## Report back (replace the top of `docs/FINAL-REPORT.md`)

For each audit ID: done / partial / not done, commit hash, evidence path. Then:
- a before/after gallery (`docs/qa/v3/`, side by side, desktop and phone) for home, workbench selected, car page without 3D, garage;
- the anti-slop checklist scored per screen;
- measured numbers (bundle per route, fps on this machine, CI duration, Lighthouse, axe);
- data review counts per car;
- what is still wrong, ordered by visitor impact;
- every question for the owner.

Do not claim the redesign is good. Show the screenshots and let the owner judge.
