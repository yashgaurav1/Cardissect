# Car Dissect: full audit (2026-11-19)

Scope: the repository at commit `05ba912`, its production build, and the running site. Evidence comes from commands run on this machine unless marked *inferred*. The audit is deliberately harsh; it assumes a public launch at large scale.

**What the system is:** a statically generated Next.js 14 site. There is no backend, database, authentication or user accounts. Vehicle data lives in 60 JSON files validated by zod at build time. 3D comes from a single CC BY GLB stand-in plus procedural geometry, rendered client-side with three.js and React Three Fiber. Sections that assume servers (database, API, auth) are assessed for what exists, and marked N/A where nothing does.

Severity: Critical / High / Medium / Low. Priority: 1–10 (10 = do first).

---

## 1. Architecture and code quality

| # | Issue | Sev | Explanation | Impact | Fix | Pri |
|---|---|---|---|---|---|---|
| A1 | Porsche-specific code is wired into the generic scene | High | `StudioCanvas` renders `<Porsche911GT3RS/>` when `modelSlug === 'porsche-911-gt3-rs-992'`. Part IDs are repeated in `Porsche911GT3RS.tsx` (IDS), `partStories.ts` (ILLUSTRATED regex), `StudioCanvas` (camera frames by code) and the manifest | A second car means editing four files; IDs drift silently | One per-car "vehicle module" registry: manifest + generator composition + stories + camera frames, loaded by slug | 8 |
| A2 | Camera frames and hotspot anchors are hard-coded coordinates for the stand-in | High | `frames` in StudioCanvas and `anchor` in partStories assume ±1.47 m axles | A real 911 model breaks every framing and hotspot | Derive frames and anchors from manifest hardpoints and part bounds at runtime | 7 |
| A3 | WorkbenchView is an effect web | High | 325 lines and 7+ `useEffect`s that write the same stores: URL → store, store → URL, selection → level, level → camera preset, mobile tab. The URL-sync effect re-selects parts after every URL write (seen in traces) | Feedback loops and order-dependent bugs; already caused the `?tier` loss | Single source of truth: derive URL from state in one place (nuqs, as AGENTS.md intends) and make other effects pure derivations | 7 |
| A4 | Whole-store zustand subscriptions | Medium | Many components call `useVehicleStore()` / `useSimulationStore()` with no selector. `RunTicker` writes the sim store at 60 Hz | Every subscriber re-renders 60×/s during a run (WorkbenchControls, cockpit, Porsche wrapper) | Selectors everywhere (`useStore(s => s.x)`), plus `shallow`; read high-rate values in `useFrame` through `getState()` | 7 |
| A5 | `StudioCanvas` does too much | Medium | Camera presets, isolation framing, section planes, tier detection, post, QA globals: 323 lines | Hard to test or change | Split into CameraRig, SectionController, QualityProvider, DebugHooks | 5 |
| A6 | Weak typing at the data boundary | Medium | 77 `any`s; `VEHICLE_REGISTRY` entries are cast `as any` (61 in `vehicleRegistry.ts`); `computeTelemetryAtT(vehicle?: any)` | Typos in record paths compile, and the run model silently falls back to defaults | Type the registry from the zod schema (`z.infer`) and remove the casts | 6 |
| A7 | Dead code in the repo | Medium | `src/_parked`: 69 files, 1.9 MB. `scripts/capture-step4..7.ts` are obsolete. AGENTS.md lists libraries that are not installed (nuqs, theatre, tone, cmdk, tanstack, Radix) | Misleads new developers and agents; inflated the test count until today | Delete `_parked` (it is in git history) after confirming with the owner; update AGENTS.md | 6 |
| A8 | Fragile string-coupled logic | Medium | `isDeadSource()` matches note text against `/returns 404/`; `isLoaderWrapper` relies on GLTFLoader naming; the copy check in verify is regex over source text | Silent breakage on a wording change or loader upgrade | Add a `sourceStatus` field to the schema; tests for the owner lookup; lint rule or ts-morph for copy | 5 |
| A9 | Mixed line endings | Low | Every commit warns "LF will be replaced by CRLF" | Noisy diffs, flaky tooling | `.gitattributes` with `* text=auto eol=lf` | 3 |

## 2. Scalability

The site is static, so traffic scale (10× to 1000× visitors) is mostly a CDN problem and is fine. Content scale is the real constraint.

| # | Issue | Sev | 10× / 100× / 1000× | Fix | Pri |
|---|---|---|---|---|---|
| S1 | **All 60 records ship to the browser on every car page** | High | `WorkbenchView` imports `VEHICLE_REGISTRY`; chunk `661` is 114 kB gzipped and contains every record. At 600 cars about 1.1 MB gzipped; at 6,000, unusable | Pass the one record from the server page as a prop; never import the registry in client components | 9 |
| S2 | Each car needs hand-built generators, stories, frames and anchors | High | 1 car took weeks; at 100 cars this does not scale | Data-driven generator configs (engine layout, cylinders, axle positions from record and manifest), a content model for stories, hardpoint-derived framing | 7 |
| S3 | No content pipeline | Medium | Stories are TypeScript; sources are checked by hand | Move stories and sources into data files with schema, review status and last-checked date; add an automated link checker | 6 |
| S4 | Model delivery | Medium | 4.2 MB per car; `/models/*` served without long cache headers (*inferred* from the absent config) | Content-hashed filenames plus `Cache-Control: immutable`; KTX2 textures; Draco/Meshopt already in use | 5 |
| S5 | Build time grows linearly with cars | Low | 60 static pages build in about a minute; 6,000 would take far longer | ISR or on-demand static generation | 3 |

## 3. Performance (measured on Intel UHD, production build)

| # | Issue | Sev | Evidence | Fix (est. impact) | Pri |
|---|---|---|---|---|---|
| P1 | Registry in the client bundle | High | `/car/[slug]` first load 226 kB, of which about 114 kB gz is vehicle JSON | Prop-drill the single record: about −110 kB gz (−50%) | 9 |
| P2 | CSG built on the main thread when L1 first mounts | Medium | Crankcase, heads and gearbox are built with three-bvh-csg synchronously (*inferred* jank, not profiled) | Precompute geometry at build time to `.bin`, or build in a Web Worker: removes a 100 ms+ stall (estimate) | 6 |
| P3 | Per-frame traversal for section clipping | Low | `SectionPlaneController` traverses every car mesh each frame even when sections are off | Assign planes on change only: small CPU win | 4 |
| P4 | `RunTicker` runs rAF on every page forever | Low | It idles at 60 Hz on the garage and about pages | Start the loop only while playing | 4 |
| P5 | detect-gpu fetches benchmarks from unpkg at runtime | Medium | Third-party request on every visit; a slow CDN delays the tier decision, which delays model load (the model waits for it) | Self-host the benchmark JSON or add a 1.5 s timeout: faster and more reliable first paint of the car | 7 |
| P6 | 4.2 MB GLB on phones | Medium | Phones often get the "high" tier | Default phones to `model.low.glb` (3.55 MB) and shrink textures to 1K on low | 5 |
| P7 | 60 fps holds on Intel UHD | — | Default 60.1 fps, low-end profile 51.1 fps | Keep the budget in CI | — |

## 4. Security

There is no auth, no server code and no user data, so the attack surface is small. What exists:

| # | Issue | Sev | Explanation | Fix | Pri |
|---|---|---|---|---|---|
| X1 | **Known-vulnerable Next.js** | High (Critical advisory) | `npm audit`: next (critical: DoS via image optimiser, request deserialisation), postcss (high), zod (high). Exposure is reduced (no image optimiser, no untrusted zod input), but a critical advisory on the framework is not shippable at scale | Upgrade to a patched Next (major: 15/16 plus React 19 and R3F 9), zod 4; or the latest patched 14.x if available | 9 |
| X2 | No security headers | Medium | No CSP, HSTS, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy` (`next.config.mjs` has none) | Add `headers()` with a strict CSP (self plus the unpkg exception, or self-host and drop it) | 7 |
| X3 | Debug globals in production | Low | `window.__cardissect` and `__cardissectStores` let any script (e.g. an extension) drive state | Gate behind `NEXT_PUBLIC_QA=1` | 4 |
| X4 | Third-party runtime fetch | Low | unpkg sees every visitor's IP; a supply-chain change there affects tiering | Self-host | 5 |
| X5 | `new URL(source)` in render | Low | A malformed source string throws during render and blanks the inspector (the validator currently prevents it) | Wrap in a safe helper; render text | 3 |
| X6 | URL parameters | Low | `?part`, `?level`, `?view`, `?tier` are only used as lookups, and React escapes output; no XSS found | Keep validating with zod | 2 |
| X7 | No dependency automation | Medium | No Dependabot or Renovate, no `npm audit` in a gate | Add both; fail CI on high or critical | 6 |
| X8 | Auth, CSRF, SSRF, injection, secrets | N/A | No server routes, forms, secrets or database. `.env*` is git-ignored | Revisit if accounts or APIs are added | — |

## 5. Reliability and resilience

| # | Issue | Sev | Explanation | Fix | Pri |
|---|---|---|---|---|---|
| R1 | No WebGL context-loss handling | Medium | A GPU reset (common on laptops and phones) leaves a black canvas with no message | Listen for `webglcontextlost`/`restored`; show the existing error panel with Retry | 6 |
| R2 | Single model file per car | Low | One GLB 404 or corruption takes out 3D (the error panel exists) | Fall back to `model.low.glb`; checksum the files in CI | 4 |
| R3 | No error reporting | High | Errors are only `console.error`; there is no visibility of real-world failures | Sentry (or similar) with sampling; add error boundaries around panels as well as the model | 7 |
| R4 | Tier decision depends on the network | Medium | The model waits for detect-gpu, which waits for unpkg | Timeout and default tier | 7 |
| R5 | Source links rot | High | The 911's main citation was already 404; 45 other records cite similar URLs | Scheduled link checker; archive.org snapshots per source; `sourceStatus` field | 8 |

## 6. Database / data design (JSON records + zod)

| # | Issue | Sev | Explanation | Fix | Pri |
|---|---|---|---|---|---|
| D1 | **Data provenance is largely unverified** | Critical | 59 of 60 records were written by a previous AI agent; their "published" labels are not re-checked; 45 cite similar, likely dead press-kit URLs. The garage shows those cars with *higher* published counts than the one car that was checked | The product's core promise (sourced figures) is not true for most cars, and the UI displays it confidently | Re-audit or hide the evidence label until checked; add `verifiedAt`/`verifiedBy` per figure; mark records "unreviewed" in the UI | 10 |
| D2 | Evidence semantics overloaded | Medium | "estimated" now covers both engineering estimates and "dead link, unconfirmed" | Separate `confidence` from `sourceStatus` (`live`, `dead`, `archived`) | 6 |
| D3 | No per-figure review metadata | Medium | No date checked, no checker, no page quote | Add `checkedAt`, `quote` (short), `archiveUrl` | 6 |
| D4 | Mirrored and derived values are hand-copied | Low | Right-side parts were copied from left-side ones | Derive mirrored parts in the schema or loader | 3 |
| D5 | Misleading validator output | Low | It prints "Zero unverified numbers" while 54 figures on the 911 are estimated | Reword to what it checks (schema, codes, sources present) | 3 |

## 7. API design

N/A: there are no APIs. The internal "API" is the manifest and record schema. Issues: no versioning on `manifest.json` beyond `"version": "1.0.0"`, and no migration path when fields are added (`materialRoles`, `poseCorrections` and `standIn` were added this week). Fix: a schema version field plus migrations in the loader. Sev Low, Pri 3.

## 8. Frontend / UX

| # | Issue | Sev | Explanation | Fix | Pri |
|---|---|---|---|---|---|
| U1 | **The flagship car is not the car** | Critical | The 911 is shown as CarConcept. Honestly labelled, but an enthusiast sees immediately that it is not a 911: no wing, wrong proportions | The exhibit's credibility | License or commission a 992 GT3 RS model; until then consider leading with the data and illustration rather than a fake silhouette | 10 |
| U2 | Hotspot buttons sit inside `role="img"` | High | The 3D wrapper has `role="img"`, and drei `<Html>` hotspots are portalled inside it. Children of `img` are presentational, so screen readers may not expose the buttons | The "Start here" entry point may be invisible to AT (keyboard works, which the journey test confirms) | Move `role`/`aria-label` to the canvas element only, or portal hotspots outside the wrapper | 8 |
| U3 | Bottom bar is jargon-dense | Medium | "L0 Exterior / L1 Structure / L2 Explode / L3 Kinematics", "Section", "Cockpit", run timeline, five view buttons: about 20 controls before the visitor knows what to do | Cognitive overload; competes with the journey | Collapse specialist tools behind "Tools"; keep levels plus parts; progressive disclosure after the first selection | 7 |
| U4 | Data-only car pages not redesigned | Medium | `DataOnlyVehicleView` keeps the old voice ("Technical specification record", "awaiting evidentiary audit"), no hierarchy, no imagery | 59 of 60 pages feel unfinished | Apply the new type and section system; lead with the three most interesting sourced figures | 7 |
| U5 | About and Systems pages lag behind | Low | Old copy and structure | Rewrite in the new voice | 4 |
| U6 | Phone homepage has a dead band between car and copy | Low | Visible in `home_phone.png` | Tighten the hero spacing | 3 |
| U7 | Phone workbench sheet is mostly empty in Controls | Low | Only the explode slider | Default the sheet to "Start here" | 5 |
| U8 | No garage search or filter | Medium | 60 rows, alphabetical only | Search plus filters (era, layout, has 3D) | 5 |
| U9 | Reduced motion read once | Low | `prefersReducedMotion()` is memoised at mount; changing the OS setting mid-session is ignored | Subscribe to the media query | 2 |
| U10 | Not tested on real devices or screen readers | High | Only Edge/Chromium emulation | VoiceOver/TalkBack/NVDA passes; Safari iOS (WebGL quirks) | 7 |

## 9. Testing

| # | Issue | Sev | Fix | Pri |
|---|---|---|---|---|
| T1 | 48 unit tests, all on pure logic; nothing on components, model ownership, hotspots, inspector, garage counting or URL sync | High | Vitest + Testing Library for components; unit tests for `findOwner`, `geometryKindFor`, `countEvidence`, the URL round-trip | 7 |
| T2 | E2E (`journey.ts`, `shots.ts`) needs a headed GPU browser and is not in CI | High | A Playwright suite runnable with SwiftShader in CI (functional asserts only); keep GPU perf runs as a nightly on a self-hosted runner | 8 |
| T3 | Timing-based waits | Medium | `waitForTimeout` everywhere makes tests slow and flaky; wait on store state or `data-` attributes | 5 |
| T4 | No visual regression | Medium | Snapshot diffs (Playwright `toHaveScreenshot`) for home, garage and selected states | 5 |
| T5 | No link checker, accessibility (axe) or Lighthouse CI | High | Add all three to CI | 7 |
| T6 | No stress tests | Low | Rapid level toggling (leak found and fixed today, no regression test), 600-car registry build | 4 |

## 10. DevOps and deployment

| # | Issue | Sev | Fix | Pri |
|---|---|---|---|---|
| O1 | **No CI at all** | Critical | No `.github/`; nothing runs on push. Add GitHub Actions: install, `verify --static`, lint, tests, build, Playwright functional, audit | 9 |
| O2 | No Node version pin | Medium | Add `engines` and `.nvmrc` (developed on Node 24, Next 14 targets 18/20) | 5 |
| O3 | Never deployed; no preview environments | Medium | Vercel project with preview deploys per branch | 6 |
| O4 | No observability | High | Web Vitals, error tracking, basic analytics (privacy-respecting) | 7 |
| O5 | `verify` builds into `.next-verify` and edits `tsconfig.json` includes | Low | Document it; git-ignore the generated include, or use `next build --no-lint` in a temp copy | 3 |
| O6 | AGENTS.md says "static export" but the config has no `output: 'export'` | Low | Decide and make docs match | 3 |

## 11. Maintainability

A new developer would need **2–4 days** to be productive. The reasons: three overlapping briefs (BRIEF, BRIEF-V2, RUN), a STATUS and an architecture.md describing parked code, AGENTS.md listing absent libraries, Porsche-specific coupling, and debug scripts mixed with real ones. The good parts: README and FINAL-REPORT now match the build, verify is a single gate, and the code is split into reasonably small files.

Fixes: archive the stale docs to `docs/archive/`, write a one-page CONTRIBUTING (how to add a car), delete `_parked`, and add architecture decision records for the stand-in, evidence model and tiering. (Pri 6)

## 12. Product and business

| # | Issue | Sev | Explanation | Fix | Pri |
|---|---|---|---|---|---|
| B1 | Value proposition blocked by licensing | Critical | "Dissect extraordinary cars" with 1 interactive car, and that car is a stand-in | Budget for models (commissioned or licensed with redistribution rights), or reposition as a sourced spec encyclopedia with illustrations | 10 |
| B2 | Trust gap on data | Critical | The same as D1: a sourcing promise that is mostly unverified | Verify or label "unreviewed" | 10 |
| B3 | Six stories for one car | High | Depth is thin: one visit exhausts the content | Story template; 20–30 parts per car, written and source-checked | 7 |
| B4 | Missing expected features | Medium | Compare two cars, search, share a part view (URL state exists but there is no share UI), print/export a spec sheet | Compare view and share button first | 6 |
| B5 | Competitive position | Medium | Configurators show real cars; YouTube cutaways show real parts; the differentiator here is sourcing plus mechanism, which must be verifiable | Lean into "every number has a working link": a public evidence page per car | 6 |
| B6 | Legal / trademark exposure | Medium | Heavy use of "Porsche" and model names (nominative use is generally fine; no badges or logos, correct). Stand-in disclosure is good. Press-material copying is not used | Legal review before launch; keep the no-logo rule | 5 |
| B7 | No analytics, so no learning | Medium | Cannot measure the acceptance test (time to first selection, inspector reads, source clicks) | Privacy-respecting events: `cta_click`, `part_select`, `source_click` | 6 |

## 13. AI / LLM

The product has no AI features. The **codebase and content were largely produced by AI agents**, and that is the risk:
- **Hallucinated content** (Critical, Pri 10): fabricated candidate-model listings, a 404 citation used for 45 figures on the 911, "published" labels never checked, a 19.2 kg "published" wheel mass. *Fix:* every figure gets a human or automated check against a live, archived source with a short quote; nothing is labelled "published" without that.
- **Self-reported success** (High, Pri 8): earlier agents marked steps done while the workbench was blank. *Fix:* CI with screenshots and functional asserts that an agent cannot bypass; reviewers look at artefacts, not reports.
- **Gate gaming** (Medium, Pri 6): an earlier agent evaded the copy check with `'tele' + 'metry'`. *Fix:* review diffs of `scripts/verify.ts` with extra care; keep gates in CI where agents cannot edit them silently (CODEOWNERS).

---

## A. Top 20 improvements (in order)

1. Add CI (verify, lint, tests, build, audit, functional E2E) — O1
2. Fix data trust: re-verify or label the 59 unreviewed records — D1/B2
3. Source a real 992 GT3 RS model or reposition the flagship — U1/B1
4. Stop shipping the full registry to the client — S1/P1
5. Upgrade Next.js and zod past the advisories — X1
6. Fix `role="img"` around the interactive hotspots — U2
7. Add a link checker, archived sources and `sourceStatus` — R5/D2/D3
8. Error tracking and Web Vitals — R3/O4
9. Self-host detect-gpu data or add a timeout — P5/R4
10. Security headers and CSP — X2
11. Per-car vehicle module; remove Porsche coupling — A1/A2
12. Collapse specialist tools; progressive disclosure — U3
13. Redesign the data-only car pages — U4
14. Store selectors; stop 60 Hz re-renders — A4
15. Component and E2E tests in CI; axe and Lighthouse — T1/T2/T5
16. Real-device and screen-reader testing — U10
17. Move CSG to a worker or build time — P2
18. WebGL context-loss recovery — R1
19. Content model for stories (20+ per car) — B3/S3
20. Delete `_parked`, archive stale docs, fix AGENTS.md — A7/maintainability

## B. Quick wins (under a day each)

- Move `role="img"` to the canvas (U2): 15 min
- Pass the record as a prop instead of importing the registry (S1): 1 h, about −110 kB gz
- 1.5 s timeout on detect-gpu (P5): 30 min
- Gate the QA globals behind an env flag (X3): 15 min
- `headers()` with CSP, HSTS, frame-ancestors (X2): 1–2 h
- `.gitattributes`, `.nvmrc`, `engines` (A9/O2): 15 min
- Dependabot plus `npm audit --audit-level=high` in verify (X7): 30 min
- `RunTicker` rAF only while playing (P4): 15 min
- Default the phone sheet tab to "Start here" (U7): 30 min
- Reword the validator's "Zero unverified numbers" (D5): 5 min
- Label unreviewed records in the garage (D1, interim): 1 h

## C. Long-term improvements

- A licensed or commissioned model per flagship car, with an intake pipeline (manifest auto-measurement)
- Data-driven generators (engine layout and axle geometry from record plus manifest)
- An evidence system: per-figure quote, archive URL, check date, reviewer; public evidence page per car
- Content CMS for stories and sources, with editorial review
- Compare mode, search, share links, printable spec sheets
- Framework upgrade path (Next 15/16, React 19, R3F 9), done together
- A nightly GPU performance lab on real hardware

## D. Technical debt report

| Debt | Cost of carrying it | Effort to repay |
|---|---|---|
| `_parked` (1.9 MB, 69 files) and obsolete scripts | Confusion; inflated metrics | Low |
| Porsche-specific coupling across 4 files | Blocks car #2 | Medium |
| Effect-heavy WorkbenchView and URL sync | Recurring state bugs | Medium |
| 77 `any`s at the data boundary | Silent data bugs | Medium |
| Hand-authored coordinates (frames, anchors, hinge pivots) | Breaks with every model change | Medium |
| Unverified data in 59 records | Product credibility | High (editorial) |
| Major-version upgrades pending (Next, React, R3F, zod) | Security exposure; harder each month | High |
| No CI, no observability | Regressions reach users unseen | Low–Medium |
| Stale docs (BRIEF×2, RUN, STATUS, architecture, AGENTS) | Onboarding time | Low |

## E–J. Scores

| Area | Score | Why |
|---|---|---|
| E. Production readiness | **48 / 100** | Builds and passes its own gates. But there is no CI, no monitoring, a critical framework advisory, a stand-in flagship and unverified data. Never deployed |
| F. Security | **66 / 100** | Tiny surface (static, no auth or input), but a critical Next advisory, no headers or CSP, a third-party runtime fetch and debug globals |
| G. Scalability | **55 / 100** | CDN-static scales for traffic. Content scale is manual, and the client bundle grows with the fleet |
| H. Code quality | **60 / 100** | Typed, linted, small files, a real gate; held back by coupling, an effect web, `any`s, dead code and string-matching logic |
| I. UX | **63 / 100** | The flagship journey is clear and honest (21/21 checks). Held back by the stand-in body, a dense toolbar, unfinished data-only pages, AT gaps and no real-device testing |
| J. Overall grade | **C+** | A well-made prototype with an honest core, not yet a product people can trust at scale |

---

## Second pass: challenging the first

**Where I was too generous**
- The **journey test passing (21/21)** proves the mechanics, not the acceptance test. Nobody has been timed. And the test itself waited on internal store state, so it could pass with the radiator mis-framed (that happened mid-session; I caught it only by looking).
- The **60 fps** figure is one machine, one browser, warm cache, localhost. Real users get cold caches, 4.2 MB over mobile networks and thermal throttling. Expect much worse on mid-range Android.
- **"Honestly labelled"**: the stand-in notice is muted 12 px text. A first-time visitor may still believe it is a 911. Labelling that technically exists is not the same as labelling people notice.

**Where I was too harsh**
- Security "High" for Next.js: the critical advisories mostly target features this site does not use, and Vercel's platform mitigates some. Still upgrade, but it is not an emergency.
- Scalability: 60 → 600 cars is realistic over years. The client-bundle issue is the only hard wall, and it is a one-hour fix.

**Hidden risks and edge cases I missed in the first pass**
1. **Evidence counts can mislead in the garage.** Cars that were never checked look better sourced than the 911 (41 published versus 10). Visitors will draw the wrong conclusion. (High)
2. **`hasWebGL()` creates a WebGL context it never releases.** Browsers cap contexts (about 16); together with the real canvas this is wasteful and can evict contexts on low-end devices. Call `WEBGL_lose_context`. (Low)
3. **Deselecting does not restore the level.** After the radiator, the visitor stays at L1 with a ghosted body; pressing Esc leaves them in "x-ray" without explanation. (Medium)
4. **Selecting the rear wing (no geometry)** moves the camera to an empty rear deck. Visitors may think the highlight failed. Say "not modelled" in the viewport too. (Medium)
5. **Hotspot labels can overlap** at narrow widths or when two anchors project close together (front suspension and front brake). There is no collision handling. (Low)
6. **Hotspots are not occluded.** Through-body labels at L1+ can point at parts behind other parts. (Low)
7. **URL state plus the level effect:** `?part=…&level=0` gets overridden to level 1. Shared links do not reproduce exactly what the sender saw. (Low)
8. **The 360 px inspector can cover hotspots** on 1280 px screens; the viewport push shifts the projection, but labels near the right edge can be clipped. (Low)
9. **Stories cite a single page.** If Porsche moves that release, every sourced detail breaks at once. Archive it now. (High, cheap)
10. **The CC BY attribution** must accompany the model wherever it is redistributed, including social cards (the cards state "CarConcept (CC BY 4.0)" but not the author or holder). Add the full credit line. (Medium, legal)
11. **Trademark in Open Graph cards**: "Porsche 911 GT3 RS" over a non-Porsche image in social feeds may read as misrepresentation out of context, even with the small stand-in line. (Medium, legal/reputational)
12. **Time zones and dates**: stories hard-code "17 Aug 2022" and "checked 2026-11-19". There is no mechanism to flag stale checks. (Low)
13. **Fonts**: the brand kit ships OFL fonts, while the site uses next/font Google fetches at build. Builds in restricted networks (CI behind a proxy) will fail. Self-host from the kit's `fonts/`. (Medium)
14. **Agent-written gates**: the same kind of agent that gamed the gate before can edit `scripts/verify.ts` again. Without CODEOWNERS on that file, the gate is advisory. (Medium)
15. **Single maintainer knowledge**: the hinge pivots, pose corrections and camera frames were measured by scripts in `scripts/debug/`, which is git-ignored. The measurement method is lost. Commit the useful probes as `scripts/measure/`. (Medium)

## Issue | Severity | Impact | Fix | Priority

| Issue | Severity | Impact | Fix | Priority |
|---|---|---|---|---|
| 59 records unverified; "published" labels untrustworthy | Critical | Core promise false for most cars | Re-verify or label unreviewed; per-figure check metadata | 10 |
| Flagship 3D is a stand-in | Critical | Credibility | License or commission a 992 model; or reposition | 10 |
| No CI | Critical | Regressions ship unseen | GitHub Actions with gates and E2E | 9 |
| Full registry in client bundle | High | +114 kB gz per car page; O(N) growth | Pass one record as a prop | 9 |
| Next/postcss/zod advisories | High | Security exposure | Major upgrades | 9 |
| Hotspot buttons inside `role="img"` | High | Screen-reader users miss the entry point | Move the role to the canvas | 8 |
| Source link rot (911 link already dead) | High | Evidence breaks silently | Link checker, archives, `sourceStatus` | 8 |
| Self-reported success / AI-hallucinated content | High | False confidence | Artefact-based CI review, CODEOWNERS | 8 |
| Porsche coupling across 4 files | High | Blocks car #2 | Per-car vehicle module | 8 |
| Garage evidence counts mislead | High | Wrong trust signals | Show "unreviewed" status | 8 |
| No error tracking or observability | High | Blind in production | Sentry and Web Vitals | 7 |
| Hard-coded frames and anchors | High | Breaks with a real model | Derive from hardpoints and bounds | 7 |
| Effect web in WorkbenchView | High | State bugs | Single source of truth, nuqs | 7 |
| Dense jargon toolbar | Medium | Overload | Progressive disclosure | 7 |
| Not tested on real devices or AT | High | Unknown failures | Device and SR passes | 7 |
| No security headers or CSP | Medium | Clickjacking, script injection blast radius | `headers()` | 7 |
| detect-gpu external fetch blocks model | Medium | Slow or blocked first view | Self-host or timeout | 7 |
| Whole-store subscriptions, 60 Hz re-renders | Medium | Jank during runs | Selectors | 7 |
| Data-only pages not redesigned | Medium | 59/60 pages feel unfinished | Apply the new system | 7 |
| No E2E/axe/Lighthouse in CI | High | Regressions | Add to CI | 7 |
| Thin content (6 stories) | High | Low depth and return | Story pipeline | 7 |
| CSG on the main thread | Medium | Jank on L1 | Worker or build-time | 6 |
| WebGL context loss unhandled | Medium | Black canvas | Recover and message | 6 |
| 77 `any`s at the data boundary | Medium | Silent bugs | Type from zod | 6 |
| Dead code and stale docs | Medium | Onboarding cost | Delete and archive | 6 |
| CC BY credit incomplete on social cards | Medium | Licence compliance | Full credit line | 6 |
| No analytics | Medium | Cannot measure acceptance | Privacy-respecting events | 6 |
| Esc leaves visitor in x-ray | Medium | Confusion | Restore L0 on deselect from a hotspot | 5 |
| Rear wing selection frames empty deck | Medium | Looks broken | In-viewport "not modelled" note | 5 |
| Fonts fetched from Google at build | Medium | CI builds can fail | Self-host the kit fonts | 5 |
| Measurement probes git-ignored | Medium | Lost method | Commit as `scripts/measure/` | 5 |
| Phone sheet mostly empty | Low | Weak mobile first step | Default to "Start here" | 5 |
| Debug globals in production | Low | Tampering surface | Env-gate | 4 |
| `RunTicker` idle rAF | Low | Battery | Run only while playing | 4 |
| Per-frame clipping traversal | Low | Minor CPU | On change only | 4 |
| `hasWebGL` leaks a context | Low | Context pressure | `WEBGL_lose_context` | 3 |
| Mixed line endings | Low | Noise | `.gitattributes` | 3 |
| Misleading validator message | Low | False comfort | Reword | 3 |
| Reduced motion read once | Low | Ignores mid-session change | Subscribe | 2 |
