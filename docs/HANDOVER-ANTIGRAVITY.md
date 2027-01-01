# Antigravity handover and work split

Written 2027-01-01 on `rebuild/cinematic-showroom`, after an audit of the code, models and running app.

Claude Code now leads the project: design, 3D, rendering, architecture and review.
Antigravity takes well-defined, high-volume work on its own branch.

## Who owns what

| Area | Owner | Paths |
|---|---|---|
| Blender models and export | Claude | `blender/`, `public/models/`, `scripts/blender-build.ts` |
| 3D scene, materials, selection, motion | Claude | `src/scene/`, `src/generators/`, `src/vehicles/` |
| UI design and layout | Claude | `src/components/`, `src/app/` |
| Drive mode, physics, audio | Claude | `src/driving/`, `src/simulation/`, `src/audio/` |
| Checking figures against sources | Antigravity | `src/data/vehicles/*.json`, `docs/sources/` |
| Replacing dead links | Antigravity | `src/data/vehicles/*.json`, `DEAD_LINK_RESOLUTION_REPORT.md` |
| Browser sweeps with screenshots | Antigravity | `docs/qa/` (gitignored), findings only, no fixes |

## Prompt 1: ask for the handover (paste first)

```text
You have been developing CarDissect in this folder. Claude Code is taking over as lead. Write a factual handover. Do not change any project code, models or data in this task.

Create docs/ANTIGRAVITY-HANDOVER-REPORT.md with these sections:

1. IN PROGRESS: what you were doing in your last session, what is unfinished, and what you planned next. Include plans that exist only in your chat history or artifacts, not in the repo.
2. OWNER DECISIONS: every preference, approval or rejection the owner gave you in chat (designs chosen, colours, cars, features dropped), with the date if you have it. Quote the owner where you can.
3. DONE, WITH PROOF: each major feature, the commit, and how it was checked. Use exactly one label for each: "looked at it in the browser", "automated test only", or "not verified".
4. NOT TRUE OR NOT SURE: claims in the repo's reports that you cannot prove today. Check these in particular: the "12/12 QA passed" result in docs/911_GT3_RS_WHEEL_BRAKE_REPORT.md, all fps figures, and all "verified" quotes.
5. ASSETS: every model, texture, sound and image you added, where it came from, its licence, and the command or manual steps that produced it. Say so if the steps were never saved.
6. OUTSIDE THE REPO: accounts, API keys (names only, never values), downloads, Blender add-ons, scheduled jobs or background processes you set up.
7. TRIED AND FAILED: approaches that did not work and why, so nobody repeats them.

Rules: run `git log` and open the files before you write about them. Write "I don't know" instead of guessing. Do not commit, push or deploy. Finish by listing the three things most likely to break.
```

## Prompt 2: first work package (paste after prompt 1 is done)

```text
You are working on CarDissect as the data checker. Claude Code owns all code, 3D and design.

SETUP: work in your own copy so we never overwrite each other. From the Cardissect folder run:
  git worktree add ../Cardissect-antigravity -b ag/source-quotes-1
  cd ../Cardissect-antigravity && npm ci
Only work inside ../Cardissect-antigravity.

TASK: check the published figures of these 8 cars against their sources:
ferrari-f40, mclaren-f1, porsche-918-spyder, ferrari-laferrari, mclaren-p1, porsche-carrera-gt, bugatti-chiron-super-sport, lexus-lfa.

For every numeric field marked "published" that has no quote:
1. Open its source URL and find the figure on the page.
2. If it is there, add the exact sentence as "quote", using the same field format as the existing quotes in porsche-911-gt3-rs-992.json.
3. If the page shows a different figure, do not edit it. List it under MISMATCHES with both values and the link.
4. If the page is dead or does not contain the figure, look for an official manufacturer page that does. If there is none, leave the field as it is and list it under NOT FOUND.

NEVER: invent or paraphrase a quote, quote from memory or from a search preview, change a number, or edit anything outside src/data/vehicles/ and docs/sources/. Do not push.

CHECK before each commit: npm run validate:data && npm test && npm run report:quotes
Make one commit per car.

REPORT: a table per car with checked / mismatched / not found counts, then the two lists, then the full output of npm run report:quotes. Report a failure as a failure.
```

## Rules for both tools

- One branch and one folder per tool. Claude reviews Antigravity's branch before it is merged.
- "Verified" means someone opened the page or screenshot and looked at it. A passing script alone is "automated test only".
- Models change only through `npm run blender:build`, then a bump of `ANATOMY_VERSION`. Never edit a `.glb` or `anatomy.index.json` by hand.

## Build order for the 3D work

1. Done: 911 exterior body, doors, aero and cabin, at the real 2,457 mm wheelbase.
2. Done: flat-6 engine, gearbox and exhaust.
3. Done: cooling, chassis, steering, fuel, electronics and climate.
4. Done: wheels, brakes, and suspension with its chassis mounts, uprights and hubs.
5. Next: the same method for the other cars, one body type at a time. They still use generated, illustrative shapes.

The models are original illustrations. Only the published dimensions are the real car's; surfaces and hidden parts are drawn by eye.

Replaced code is kept in `src/_parked/`. Do not run `src/_parked/scripts/build-anatomy.ts`: it writes over the Blender systems.
