# Task 8: real engine sound for every car, plus a private "personal build" for copyrighted assets

Repo: Car Dissect. Start from the latest commit. Tasks 6 and 7 still apply.

## 0. Owner decision (2026-11-21)

The owner will use copyrighted material (real engine recordings, manufacturer clips, and also models, photos and design assets) because this is a **personal, non-commercial project**.

Implement that as a **private personal build**:
- Copyrighted files are supplied by the owner, live in a git-ignored folder, are loaded only when a local flag is on, and are never committed, pushed or deployed.
- The public build stays exactly as it is today and must not change behaviour when the private folder is missing.

Being non-commercial does not make copyrighted files free to publish. Keeping them out of git and out of any deployed build is what keeps this a private project.

**Hard limits for you (the agent):**
- Do **not** download from YouTube or other streaming sites.
- Do **not** extract or unpack files from games (game rips).
- Do **not** scrape manufacturer sites.

The owner supplies the files. You build the system that uses them, the tools that prepare them, and a synthesised fallback so every car has sound even without a clip.

---

## 1. Private asset system (do this first)

1. Folder `private-assets/` at the repo root, added to `.gitignore`:
   ```
   private-assets/
     audio/<car-id>/...      engine clips
     models/<car-id>/...     owner-supplied 3D models (any licence)
     photos/<car-id>/...     owner-supplied photos
     manifest.json           what the owner added, with source notes
   ```
2. `private-assets/manifest.json` (zod schema in `src/types/privateAssets.ts`). For each file:
   - car id;
   - kind (`audio-loop`, `audio-oneshot`, `model`, `photo`);
   - role (see §2.2);
   - recorded RPM (for loops);
   - perspective (`exterior`, `interior`, `exhaust`, `engine-bay`, `onboard`);
   - free-text source note written by the owner;
   - date added.
3. Flag: `NEXT_PUBLIC_PERSONAL_BUILD=1`, set only in the owner's `.env.local`, which is git-ignored.
   - A dev route handler serves files from `private-assets/` **only** when the flag is on **and** the request comes from localhost.
   - `next build` for production never copies `private-assets/` into `public/` or `out/`.
4. Verify gates (add to `scripts/verify.ts`); verify fails if:
   - any file under `private-assets/` is tracked by git;
   - any production build output contains a file whose hash matches a private asset;
   - any source file imports from `private-assets/` (load at runtime only, behind the flag).
5. UI in personal mode: a small "Personal build" tag in the header, so the owner always knows which mode is running. Each private asset is credited from its manifest note ("Recording: <owner note>").
6. If the folder or a file is missing, fall back silently to the public behaviour (synthesised sound, illustrative body, licensed photos). No errors.

---

## 2. Engine sound engine (works for all 60 cars)

### 2.1 Architecture

- Web Audio API with an `AudioWorklet` for the synthesiser, so the main thread and the 3D view are not affected. Tone.js (MIT, https://github.com/Tonejs/Tone.js) is allowed for transport and scheduling if useful; record it in `docs/dependencies.md`.
- `src/audio/`:
  - `EngineAudio.ts`: one class per car;
  - `sampleEngine.ts`: recorded loops;
  - `synthEngine.ts`: synthesised;
  - `effects.ts`;
  - `useEngineAudio.ts`: a hook driven by the simulation store.
- Inputs every frame, from the simulation store (Moving level, run model or manual RPM slider):
  - rpm, throttle 0–1, gear, gear-change events;
  - speed;
  - whether the camera is outside, inside or in the engine bay.
- **Off by default.** Browsers block audio until a click; show a clear "Sound" toggle in the bar, with a volume slider. The setting is remembered (localStorage, try/catch). Respect reduced motion: start muted.
- Sound plays only on the Moving level, or when the owner presses "Start engine" on any level. Opening a car must never make a noise unasked.
- Performance: the audio must not drop the frame rate below the Task 6 budgets (measure with sound on). Frame rendering stays on demand; audio uses its own clock.

### 2.2 Recorded-loop playback (when the owner supplies clips)

This is the standard technique in racing games: several steady-RPM loops, crossfaded and pitch-shifted as rpm changes.

- Layers per car, each optional:

  | Layer | Content |
  |---|---|
  | `idle` | Idle loop |
  | `on-load-<rpm>` | Throttle-on loops at roughly 1,500, 3,000, 4,500 and 6,000 rpm and near redline (as many as the owner has) |
  | `off-load-<rpm>` | Lift-off or overrun loops at the same points |
  | `start` | One-shot start-up |
  | `shift-up`, `shift-down`, `rev-match` | One-shots |
  | `turbo-spool`, `blow-off` | Turbo cars |
  | `pops` | Overrun crackles |
  | `ev-whine`, `ev-gear` | Electric cars and hybrids |

- **Crossfade:** pick the two loops whose recorded rpm brackets the current rpm and use an **equal-power crossfade** (cos/sin gains). A linear crossfade dips in volume (web.dev Web Audio guide, below).
- **Pitch:** `playbackRate = currentRpm / loopRpm`, clamped to 0.7–1.4 so artefacts stay inaudible. If you need more range, ask the owner for more loops.
- **Throttle:** blend the on-load and off-load sets by throttle, with a 60–120 ms smoothing.
- **Scheduling:** schedule gain and rate changes on the `AudioContext` clock (`setTargetAtTime`), never `setTimeout`.
- **Shift event:** play `shift-up`, dip the rpm per the run model's gear change, and fire `pops` on lift if present.
- **Perspective mix:**
  - outside: exhaust-heavy;
  - inside (Task 7 Inside view): low-pass around 2–4 kHz plus a cabin resonance and a lower level;
  - engine bay: intake-heavy.

  Crossfade over 300 ms when the camera changes view.
- **Optional Doppler** on camera fly-bys: small, using a `DelayNode` modulation.

### 2.3 Clip preparation tool (owner runs it on their own files)

`scripts/prepare-audio.ts`, using `ffmpeg` if installed (otherwise print how to install it):
- trims to a given start and length;
- finds loop points at zero crossings and adds a short crossfade at the seam;
- normalises loudness to about −16 LUFS;
- converts to Opus/WebM, with an AAC fallback;
- estimates the recorded RPM from the dominant firing frequency, so the owner can check the label: firing frequency = rpm / 60 × cylinders / 2 for a four-stroke.

It writes the manifest entry. Document in `docs/AUDIO.md` how the owner picks a steady-RPM segment from their own recording.

### 2.4 Synthesised engine (every car without clips, and the public build)

Physically informed synthesis driven by the record. Fields used:
- cylinders and architecture (I6, flat-6, V6, V8, V10, V12, W16, V16);
- firing order (`engine.firingOrder` when published) and bank angle;
- redline;
- aspiration (turbo count);
- for EVs: motor count and reduction ratio.

The model:
- **Pulse train:** one combustion pulse per firing event at its crank angle from the firing order. Uneven-fire engines (for example a cross-plane V8) get their characteristic burble from the real firing intervals, and flat-plane V8, V10 and V12 engines sound smoother and higher.
- **Exhaust:** tuned comb and resonant filters (pipe length typical for the category), plus a muffler low-pass.
- **Intake:** band-passed noise rising with throttle.
- **Mechanical:** a high, quiet noise band scaling with rpm.
- **Turbo:** a whistle at shaft speed proportional to boost, plus a blow-off on lift.
- **EV:** an inverter whine at a frequency tied to motor speed (reduction ratio from the record), plus a gear whine.
- **Hybrids:** blend the ICE and EV layers by the run model's power split, or by an illustrative fixed split, labelled.

References for the method (study only; copy code only if the licence allows):
- SpudzzDev/en, a Web Audio engine sound generator based on a 2015 physically informed synthesis paper, with Doppler via DelayNodes: https://github.com/SpudzzDev/en (check the licence)
- DasEtwas/enginesound, a Rust procedural engine sound generator (method reference): https://github.com/DasEtwas/enginesound
- CrankLab, procedural engine explorer with synthesised sound in three.js/R3F (AudioWorklet): https://discourse.threejs.org/t/cranklab-interactive-engine-explorer-with-procedural-geometry-and-sound/95093
- web.dev, "Case Study: The Sounds of Racer", on moving from synth to samples and their mixing: https://web.dev/case-studies/racer-sound
- web.dev, "Getting started with Web Audio API" (equal-power crossfade, clock scheduling): https://web.dev/articles/webaudio-intro
- AngeTheGreat's Engine Simulator (C++, a physics-based sound reference; ports: https://github.com/GDCorner/engine-sim, https://github.com/yaw-man/engine-sim)
- MDN AudioWorklet: https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet
- MDN Web Audio best practices: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices
- **Technique only, do not use its data:** MushroomFleet/Fivem-EngineSound-Simulator, a React + Web Audio granular, multi-layer (idle, on-load, off-load, exhaust) player: https://github.com/MushroomFleet/Fivem-EngineSound-Simulator. It parses GTA V game audio files; **do not use or extract game audio.**

Labels:
- public build: "Synthesised from cylinder count and firing order, not a recording of this car";
- personal build with clips: "Recording (personal build): <owner note>".

---

## 3. Personal build for models, photos and design (extends Task 7)

The same private system lets the owner use copyrighted visual assets locally.

1. **Models.** If the owner places a model in `private-assets/models/<car-id>/` (any licence, including bought ones), run it through Task 7's import pipeline:
   - scale to the published length;
   - Y up, nose −Z;
   - split into named nodes (body, doors, bonnet, glass, wheels, interior);
   - closure pivots;
   - meshopt;
   - write a private manifest.

   In personal mode, that car shows the real exterior and interior, with the fleet mechanical systems inside, exactly like the 911 pipeline. Never copy these into `public/`. Badges may stay in the personal build (owner's choice); keep the public build badge-free.
2. **Photos.** Owner-supplied photos, including manufacturer press images, show in the Photos tab in personal mode, credited from the manifest note.
3. **Design references.** The owner may drop reference images (blueprints, interior photos) in `private-assets/reference/<car-id>/`. Use them to tune the illustrative body and the interior proportions **only in personal mode**, through a per-car `private-assets/overrides/<car-id>.json`. The public build keeps record-only geometry.

---

## 4. UX

- **Bar:** a Sound toggle (speaker icon), volume, and "Start engine" (also plays `start` or a synthesised crank and catch).
- **Moving level:** the sound follows the run (gear changes audible) and the manual RPM slider. When paused, the engine settles to idle, then fades out after 10 s.
- **Inside view:** cabin mix automatically.
- **Per-car "Listen" panel** in the inspector when the engine (or an EV motor) is selected: a rev sweep from idle to redline, then back down.
- **Keyboard:** `M` mutes. Show a visible focus outline on the controls.
- **Mobile:** sound works after a tap. Lower the synth complexity on the low tier.

---

## 5. Proof

1. `npm run verify` passes, including the new private-asset gates. Paste it.
2. Unit tests:
   - firing-interval generation for each architecture in the fleet (I6, flat-6, V6 60/90/120°, V8 cross-plane and flat-plane where the firing order shows it, V10, V12, W16, V16);
   - equal-power crossfade gains sum to 1 in power;
   - rpm → playbackRate clamping;
   - the manifest schema.
3. Recorded audio samples, not screenshots: render 10 s rev sweeps offline (`OfflineAudioContext`) for the 8 Task 6 test cars in synth mode, saved to `docs/qa/audio/<car-id>.webm`, plus a spectrogram PNG for each. Check that the dominant firing frequency matches rpm × cylinders / 120 (four-stroke).
4. Performance with sound on: fps and click latency still within the Task 6 budgets. Paste the numbers.
5. Personal-build test with one owner-supplied clip set:
   - `git status` shows nothing from `private-assets/`;
   - the production build output contains no private file;
   - the personal tag shows;
   - the credit shows.
6. List what is still rough, in plain language.

## 6. Stop points

1. After §1: the private asset system and its gates.
2. After the synthesised engine on the 8 test cars, with audio samples.
3. After recorded-loop playback, tested with the owner's first clip set.
4. After personal-mode models and photos (§3).
