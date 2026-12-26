# CarDissect — Audio System Audit & Owner Listening Handoff

Updated: 2026-12-26 (IST) · **Owner Sign-off Status: PENDING (must be completed by human listener)**

## Software-Side Pre-Handoff Verification
- **Honest classification:** **Synthesized Web Audio** (`PowertrainSynthEngine` + `AcousticPerspectiveManager`), **NOT** OEM manufacturer recordings. Label in [EngineAudio.ts](src/audio/EngineAudio.ts): *"Synthesised from cylinder count and firing order, not a recording of this car"*.
- **Personal build recording slot:** `IS_PERSONAL_BUILD` reads `/api/private-assets/manifest.json` so owner-supplied local loops never enter Git.
- **Autoplay compliance:** Starts muted on load; `AudioContext` resumes only after user gesture; volume persists in `localStorage` (`cardissect.soundVolume`).
- **Overlap & cleanup:** `useEngineAudio` calls `audio.dispose()` in its effect cleanup on vehicle switch/unmount so multiple vehicles cannot overlap.
- **EV isolation:** `getVehicleAudioConfig()` sets `isElectric = !vehicle?.engine && !!vehicle?.electricDrive` — **Rimac Nevera** routes exclusively through electric inverter/motor synthesis with zero combustion pulse.
- **Keyboard & mobile safety:** `M` shortcut guarded against `INPUT` / `TEXTAREA` / `SELECT`; mobile requires a tap on `Start` / Sound toggle to unlock Web Audio.
- **Known software limit:** Startup, idle, revving, acceleration, and shutdown are continuously synthesized from RPM/throttle/speed; discrete OEM starter/shutdown recordings are not bundled.

## Owner Listening Checklist

Open each URL at `http://localhost:3100`, click **Start** / unmute (or press **`M`**), listen across idle, revving, gear shifts (ICE), and mute/unmute, then record results below:

| Vehicle | Audio type | Control to test | Expected behaviour | Actual result | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| **Porsche 911 GT3 RS** (`?level=4`) | Synthesized `Flat-6` (`1-6-2-4-3-5`, 0 turbos) | `Start`, `M` mute, volume slider, RPM sweep to `9,000 rpm`, switch to `Huracán` | Even 120° boxer pulse, smooth pitch climb, clean mute, stops cleanly on switch | _Pending owner listen_ | `[ ]` | `http://localhost:3100/car/porsche-911-gt3-rs-992?level=4` |
| **Lamborghini Huracán STO** (`?level=4`) | Synthesized `V10` (`1-6-5-10-2-7-3-8-4-9`, 0 turbos) | `Start`, RPM sweep to `8,500 rpm`, interior vs exterior perspective | Distinct higher-order 72° V10 character vs Flat-6, no clipping | _Pending owner listen_ | `[ ]` | `http://localhost:3100/car/lamborghini-huracan-sto?level=4` |
| **Bugatti Chiron Super Sport** (`?level=4`) | Synthesized `W16` (`4` turbos) | `Start`, acceleration run, `7,100 rpm` redline, `0.5x / 1x / 2x` speed | Dense 45° firing frequency, balanced volume, no distortion | _Pending owner listen_ | `[ ]` | `http://localhost:3100/car/bugatti-chiron-super-sport?level=4` |
| **Aston Martin Vanquish (2025)** (`?level=4`) | Synthesized `V12` (`2` turbos) | `Start`, gear shifts across 8-speed ZF auto, mute/unmute | Smooth 60° V12 tone, clean pitch drop on upshifts | _Pending owner listen_ | `[ ]` | `http://localhost:3100/car/aston-martin-vanquish-2025?level=4` |
| **Rimac Nevera** (`?level=4`) | Synthesized `Electric` (`isElectric: true`) | `Start`, acceleration run, `M` mute, navigate to `/garage` | Electric inverter/motor pitch whine synced to speed; **zero combustion rumble**; stops on leaving page | _Pending owner listen_ | `[ ]` | `http://localhost:3100/car/rimac-nevera?level=4` |
| **Mobile (`375×812`)** | Any of the above | Tap `Start` / unmute on iOS Safari or Android Chrome, then press Back | Unlocks cleanly after tap; zero overlapping or stuck audio after exit | _Pending owner listen_ | `[ ]` | |
