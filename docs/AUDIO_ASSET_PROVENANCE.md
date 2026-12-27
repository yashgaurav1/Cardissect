# CarDissect — Audio Asset Provenance & Synthesis Policy

Updated: 2026-12-28 (IST)

## 1. Honest Audio Classification
- **Shipped Public Recordings:** **`0` OEM or third-party commercial audio files bundled in Git.**
- **Active Audio Engine:** **100% Procedural Web Audio Synthesis** (`PowertrainSynthEngine` + `AcousticPerspectiveManager` + `DrivingFoleyEngine`), explicitly labelled in-app as synthesized from cylinder count, firing order, aspiration, and vehicle speed rather than OEM recordings.
- **Private Personal-Build Slot:** `IS_PERSONAL_BUILD` (`src/types/privateAssets.ts`) supports owner-supplied local audio stems via `/api/private-assets/manifest.json` (gitignored, excluded from production builds per `verify.ts` Check 14).

## 2. Vehicle-Specific Acoustic Profiles
- **Porsche 911 GT3 RS (`porsche-911-gt3-rs-992`):** `Flat-6`, `1-6-2-4-3-5`, `0` turbos, `9,000 rpm` redline, low-RPM firing-pulse LFO, crisp intake howl, PDK upshift cut transient, tyre scrub + wind rush + ignition starter crank synthesis.
- **Lamborghini Huracán STO (`lamborghini-huracan-sto`):** `V10`, `1-6-5-10-2-7-3-8-4-9`, `0` turbos, `8,500 rpm` redline, distinct 72° odd-bank harmonic balance.
- **Bugatti Chiron Super Sport (`bugatti-chiron-super-sport`):** `W16`, `4` turbos (high-frequency spool whistle + wastegate lift-off), `7,100 rpm` redline.
- **Rimac Nevera (`rimac-nevera`):** Pure electric (`isElectric: true`), zero combustion oscillators, PWM inverter whine + reduction gear pitch proportional to motor RPM + regenerative braking whine.

## 3. Compliance & Resource Hygiene
- AudioContext initializes muted/suspended until explicit user gesture (respecting desktop & mobile browser autoplay policies).
- `audio.dispose()` tears down oscillators, noise buffers, and `AudioContext` cleanly on route exit or vehicle switch (zero overlapping tracks).
- No YouTube audio ripping or unlicensed commercial sound packs are used anywhere in the repository.
