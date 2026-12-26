# RUN ORDER: finish the site

Step 0 is approved. Save this message as docs/RUN.md, then carry out Steps 1 to 10
of docs/BRIEF-V2.md in one continuous run. Everything in BRIEF-V2 still applies
except rule 1 of section 3 ("stop after each step"), which this replaces.

A. How to run without me
1. Do the steps in order. When a step's acceptance checks all pass, write its report
   to docs/qa/step-<n>/REPORT.md in the section 9 format and start the next step
   straight away. Do not wait for me.
2. Keep docs/RUNLOG.md: one line per step with status (done, failed, blocked), date
   and commit hash. If a session ends, the next one starts by reading BRIEF-V2.md,
   RUN.md and RUNLOG.md and continues from the first unfinished step.
3. If a check still fails after two different approaches, mark the step failed in
   the log with evidence, do not call it a pass, and move on to every later step
   that does not depend on it.
4. Stop and ask me only for: a sign-in I have to do myself, a licence you cannot
   confirm, or a decision that would delete data or change scope. Ask one specific
   question, then keep working on anything unblocked.
5. Scope is fixed to BRIEF-V2. No new panels, simulations, vehicles or features.
   Ideas go in docs/PROPOSALS.md.
6. Do not deploy, push to a remote, or delete anything in src/_parked or src/data.
   Step 10 ends at a passing production build. I will deploy.

B. Build the gates first, before Step 1
1. `npm run verify` (scripts/verify.ts). It must fail on:
   - type errors, failing tests, failing data validation, failing production build
   - any import from src/_parked
   - any file in src outside _parked over 400 lines
   - any Tailwind palette colour class (red, rose, amber, cyan, emerald, sky, blue
     and so on) or raw hex colour in components, outside the tokens file and 3D
     material definitions
   - visible copy containing: verified, HUD, metrology, telemetry, digital twin,
     avionics
   - from Step 4 on: any box or plain cylinder geometry in src/generators
   - any public/models/*/manifest.json that fails its schema, has a licence other
     than CC0 or CC BY, has empty attribution, or whose model.glb is over 12 MB or
     model.low.glb over 5 MB
2. `npm run shots -- <step>` (scripts/shots.ts, Playwright). For every route at
   1440x900, 1280x720 and 390x844 it saves a PNG to docs/qa/step-<n>/ and fails on
   console errors and on horizontal overflow. On the workbench it records the WebGL
   renderer name, average fps over three seconds and transferred bytes to a JSON
   file beside the images. Run it with the real GPU (headed, or GPU enabled). Fail
   under 30 fps only when the renderer is an actual GPU, not SwiftShader.

C. Fix these from Step 0 while you are there
- The garage table still has bright white horizontal row dividers. Make them the
  same hairline token as the workbench.
- The 3D camera at 390 px wide still clips the car front and rear. On narrow screens
  pull the camera back or widen FOV so the car fits with 10% padding.
- `GlobalCanvas.tsx` has a hardcoded slug string. Read from the approved manifest
  list so any car with a model renders, and others do not.
- Add `assets-src/` to `.gitignore`.

D. Sourcing the Porsche (Step 3)
If I have not put the 911 GT3 RS into `assets-src/porsche-911-gt3-rs-992/` when you
reach Step 3:
1. Search Sketchfab, Poly Pizza and Smithsonian Open Access via browser or API for
   a CC0 or CC BY 992 GT3 RS. Best candidate: Sketchfab model
   `73a595bff7d5498fa1891c4a78787d26` or any CC-BY 992 with interior.
2. If none has CC0 or CC BY licence, check `assets-src/` once more. If still empty,
   document the three best candidates in `docs/assets/candidates-porsche.md` with
   author, polygon count, licence, URL and price, and ask me which one to buy or
   licence. While waiting, proceed to Step 4 using CarConcept with the 911's
   dimensions applied so kinematics and assemblies can still be built.

Start now: save docs/RUN.md, build the two gate scripts, fix the three Step 0
details, and run Step 1.
