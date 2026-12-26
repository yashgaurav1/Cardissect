# Task 2: repair what the last run broke or overstated, then finish the gaps

Repo: Car Dissect, commit `2eb6991` or later. Read `docs/PROMPT-ANTIGRAVITY.md` (the previous task, whose rules still apply), `docs/AUDIT.md` and this file in full before changing anything.

The previous run (38 commits) improved a lot: stricter journey tests, CI config, CODEOWNERS, security headers, a catalogue garage, dimensional drawings, a segmented workbench bar, 74 tests. **But an independent re-check on 2026-11-20 found fabricated evidence, false "reviewed" labels, two visible regressions and report numbers that no longer match the build.** Every finding below was reproduced. Fix these first, in order.

---

## 0. New rules (in addition to the previous rules)

1. **Nothing may be called published, reviewed or verified unless a script proves it.** A figure is `published` only if its record carries a `quote` (the exact sentence from the page, under 25 words) and `scripts/verify-sources.ts` finds that quote, containing that number, on the rendered page. Your own judgement does not count.
2. **You may not set `review.status = "reviewed"`.** Only the owner can. You may set `"script-verified"` when every published figure in the record passes rule 1. `checkedBy` must name the method (`script:verify-sources@<commit>`) or a real person, never an invented body like "Cardissect Technical Archive".
3. **A homepage or section index can never back a published figure.** Any source whose path is `/` or a model landing page that does not contain the figure is not evidence.
4. **Numbers in `docs/FINAL-REPORT.md` are generated, not typed.** Add `npm run report:numbers`, which reads `next build` output, `docs/qa/*/metrics.json`, the test count and the data counts, and writes a table into the report between markers. Hand-written numbers in the report are not allowed.
5. **Tests must look at pixels where the user looks at pixels.** A scene-graph check (BodyHood exists) is not proof the car is visible.

---

## 1. Data integrity (highest priority; the product's promise depends on it)

### 1.1 Fabricated story details for the 911

All 20 stories in `src/vehicles/porsche-911-gt3-rs-992/stories.json` cite the Porsche release `https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html`. Checked against that page, claim by claim:

| # | Part | Claim | On the page? | Required action |
|---|---|---|---|---|
| 2 | crankcase | 386 kW (525 PS) **at 8,500 rpm** | Power yes, rpm no | Drop "at 8,500 rpm" |
| 3 | crankshaft | redline 9,000 rpm | **No** | Replace with a page-stated fact or show "No sourced detail yet" |
| 4 | connecting rods | forged titanium rods | **No** | Same |
| 5 | pistons | compression 13.3:1 | **No** | Same |
| 6 | heads | single throttle, **six butterflies** | "single-throttle intake" only | Trim to what the page says |
| 10 | exhaust | central dual-pipe layout | **No** (image caption only) | Replace or "No sourced detail yet" |
| 13 | rear suspension | spring rates **+50%** | "modified spring rates", no figure | Trim to "modified spring rates" |
| 14 | steering rack | ratio tuned for circuit | **No** | Replace or "No sourced detail yet" |
| 16 | brake FR | internal cooling vanes | **No** | Replace or "No sourced detail yet" |
| 17 | brake RL | 390 mm × **32 mm** | 390 mm (PCCB) yes; 32 mm no; standard rear is 380 mm | Say "Optional PCCB rear disc: 390 mm"; drop 32 mm |
| 18 | brake RR | calipers **forged** from aluminium | "Aluminium monobloc fixed-calliper brakes with six pistons" | Use the page wording; drop "forged" |

Still correct: 1, 7, 8, 9, 11, 12, 15, 19, 20. Every story's `detail` gets the `quote` field from the page. The verify script (1.3) must pass for all 20, or the detail is removed.

### 1.2 False "reviewed" records

Eight records are marked `reviewed` and two `partial` by "Cardissect Technical Archive", with **zero quotes**. Spot check, McLaren 750S: all 36 "published" figures cite `https://cars.mclaren.com/en/750s`. Rendered in a real browser (after following redirects to `mclaren.com/cars/gl_en/750s`), the page shows only 5 of them: 750 PS, 800 Nm, 2.8 s, 332 km/h, 1,277 kg. **The other 31 (length, height, wheelbase, track, kerb weight, bore, stroke, compression ratio, rev limit, steering ratio, disc sizes, 0–200, 100–0, part masses) are not on that page.**

Across the fleet, **889 published figures cite a bare homepage** (e.g. `https://www.ferrari.com/`, `https://www.pagani.com/`). 2,526 figures are marked `sourceStatus: live` on the basis of only 53 distinct URLs, where "live" means "the URL returned 200", not "the figure is there".

Required:
- Reset every `reviewed`/`partial` record to `unreviewed` in one commit (`fix(D1): withdraw unverified review labels`).
- Every figure citing a homepage: confidence `estimated`, `sourceStatus: "not-evidence"`, with a note.
- Rename the meaning of `sourceStatus: live` to `reachable`, and add `figureFound: true | false | unchecked`.
- Remove the car-page copy "Parameters cited against primary manufacturer technical documentation" and the "AUDIT: REVIEWED" badge unless the record is `script-verified`.
- The garage "Catalogue status" column must reflect this.

### 1.3 `scripts/verify-sources.ts` (new gate)

- Groups figures by source URL. Renders each page once with Playwright (scroll to the bottom, wait for network idle).
- Saves the visible text to `docs/sources/<sha1(url)>.txt` with the URL and fetch date as a header, so a human can audit it later.
- For each figure with a `quote`: passes if the normalised quote is found in that text and contains the figure's number in any common format (`4 569`, `4,569`, `4569`). It writes `figureFound`.
- Prints per-record counts: published / found / not found / no quote.
- **verify fails** if any record marked `script-verified` has a published figure not found, or if any published figure cites a homepage.
- It runs on demand (`npm run verify:sources`), not in every CI run (it hits the network). The cached text files are committed.

Then actually re-source the 911 GT3 RS and the cars on the homepage and in the stories, using official pages that contain the figures (press releases, technical data PDFs). Report found and not-found per car. **Never type a number from memory.**

## 2. Regressions (visible to every visitor)

1. **Homepage hero shows no car.** The root `div` in `src/app/page.tsx` has an opaque obsidian background, painted over the fixed canvas (`elementsFromPoint` at the hero shows `DIV.min-h-screen … bg rgb(14,13,11)` above `CANVAS`). The same bug made the workbench blank at takeover. Fix it, and add a journey check: at the car's screen position, no element above the canvas has a non-transparent background, **and** a screenshot crop of the hero's right half has real pixel variance (not a flat colour).
2. **The full vehicle registry is back in the browser.** S1 was fixed in `0e0149a` and undone by `bf9489b`: `src/vehicles/porsche-911-gt3-rs-992/generators.tsx` (a client file) imports `getVehicleData`. `/car/[slug]` first-load JS is now **524 kB** (the report still says 179 kB). Chunk `431-*.js` (130 kB gzipped) contains every record. Pass the record down as props. Add a **build gate**: fail if any client chunk contains another car's id (e.g. `aston-martin-dbx707`), and fail if `/car/[slug]` first load exceeds 240 kB.
3. **Load time regressed.** Cold navigation to model visible is 11.6 s on localhost (about 3 s before); one journey run took 83.6 s from home to inspector on desktop. Profile it (bundle size from item 2, the detect-gpu benchmark file size, CSP-blocked workers, the low-tier routing). Budget: model visible in ≤ 4 s cold on localhost; record it in `metrics.json`; shots fail above budget.
4. **Selected label sits on the part.** The "Centre radiator" callout renders in bronze directly over the radiator. The spec was a margin column with a 1 px leader that never covers the part or the paint. Add a test: the label's rectangle does not intersect the selected part's projected bounding box.
5. **The stand-in note in the workbench is drawn over by the 3D** (top-left, unreadable). Move it into the header bar or the inspector, at 15 px.
6. **Inspector copy:**
   - "ADS 60.10" → "Part code 60.10" (ADS presented as a standard was removed on purpose).
   - The subtitle "Centre radiator component on the 911 GT3 RS" is filler: replace it with a real one-line function from the story, or drop it.
   - The footnote list must be visible without scrolling past record data on 1440×900.
7. **Data-page drawing:** the McLaren 750S drawing shows an empty "Height:" label with a dimension line. Never draw a dimension whose value is null. Add a test over all 59 data pages: no empty dimension labels.

## 3. Report the truth

- `docs/FINAL-REPORT.md`: remove every claim this file contradicts (S1 179 kB, "audited top 10 cars", Web Vitals "done" without a reporting endpoint). Regenerate the numbers with `npm run report:numbers`.
- Mark as **not done**:
  - X1: no `upgrade/next-16` branch exists.
  - P2: no worker or build-time CSG exists.
  - O4: Web Vitals are collected but sent nowhere.
  - Lighthouse and axe were never run.
  - CI has never run, because the repo has no remote. **Ask the owner to add a GitHub remote; do not push.**
- CSP: production still allows `script-src 'unsafe-eval' 'unsafe-inline'`. Remove `unsafe-eval` in production (dev only); for inline scripts, use hashes or document precisely why they are needed. Do not call it strict until then.

## 4. Finish what was skipped

- **X1** create branch `upgrade/next-16`: Next 16, React 19, R3F 9, drei 10, zod 4; run verify, journey and shots there; report; do not merge.
- **P2** move CSG off the main thread (build-time `.bin` or a Worker); show a long-task trace before and after.
- **T5** run Lighthouse and axe locally against the production build; commit the JSON results; fix serious and critical axe issues.
- **O4** wire Web Vitals and `trackEvent` to an endpoint behind an env var (owner supplies it); with none set, the code is a no-op, and the report says so.

## 5. Design polish (only after 1–3 pass)

- **Garage:**
  - The geometry thumbnails all look alike (two circles on a line), so they carry no information at that size. Either draw them to a shared scale, so length and wheelbase differences show, or remove them.
  - The unlabelled checkbox column needs a visible "Compare" header, plus an accessible name per row.
- **Copy:** remove "Exhibition piece 01", "The Archive", "six decades of sports, GT, and racing architecture", "until licensed CAD models are catalogued". Plain sentences about what the visitor can do.
- **Homepage:** once the car is visible, re-check the composition against the museum-label direction: car bleeding off the right, horizon line, label left. Show before and after.
- **Re-run the anti-slop checklist** from the previous prompt on the real production screens (not the mockups), with screenshots, and score honestly.

---

## Done means

- `npm run verify` passes, including the new gates: bundle content, route budget, homepage pixels, label overlap, no empty dimensions, sources (`--static` portion).
- `npm run journey` and `npm run shots -- 12` pass on the production build. The cold-load budget is met.
- `npm run verify:sources` output is committed with per-car found counts. No record says reviewed. No story claims anything its page does not say.
- `docs/FINAL-REPORT.md` numbers are generated, and every done/not-done row links to an artefact from this run.
- One commit per item, messages naming the item (e.g. `fix(2.1): homepage hero background covered the canvas`).
- Questions for the owner are listed at the end: GitHub remote, analytics endpoint, Sentry DSN, model licence budget, deleting `src/_parked`.
