# Powertrain Audio System & Clip Preparation Guide

## 1. Architecture Overview

The Automobile Dissection Encyclopedia implements a dual-engine powertrain audio architecture running on the Web Audio API without impacting 60 fps 3D rendering:

```
┌────────────────────────────────────────────────────────┐
│               powertrain audio engine                  │
│                                                        │
│  ┌─────────────────────────┐ ┌──────────────────────┐  │
│  │ procedural synthesizer  │ │ recorded loop engine │  │
│  │ (all 60 cars default)   │ │ (personal build)     │  │
│  └────────────┬────────────┘ └──────────┬───────────┘  │
│               │                         │              │
│               └───────────┬─────────────┘              │
│                           ▼                            │
│           ┌────────────────────────────────┐           │
│           │  acoustic perspective manager  │           │
│           │  exterior / interior / bay     │           │
│           └───────────────┬────────────────┘           │
│                           ▼                            │
│                  audio destination                     │
└────────────────────────────────────────────────────────┘
```

1. **Procedural Physical Synthesizer (`synthEngine.ts`):** Default for all 60 vehicles. Drives combustion pulse trains derived from cylinder count, firing intervals, and bank angles; intake pink noise; mechanical valvetrain friction; turbo boost whistle; and EV inverter harmonics.
2. **Recorded Loop Granular Engine (`sampleEngine.ts`):** Active when the owner supplies audio recordings in `private-assets/audio/<car-id>/`. Uses equal-power crossfading between bracketing RPM layers with pitch clamping.
3. **Acoustic Perspective Manager (`effects.ts`):** 3-way DSP routing with 300 ms crossfades:
   - **Exterior:** Direct unattenuated exhaust note.
   - **Interior (Cockpit / Inside):** 2.8 kHz lowpass filter with 140 Hz cabin resonance peak (+4 dB).
   - **Engine Bay:** 1.6 kHz induction boost peaking filter (+5 dB).

---

## 2. Fundamental Firing Physics & Firing Models

For a four-stroke internal combustion engine, every cylinder fires once every two crankshaft revolutions ($720^\circ$).

$$\text{Firing Frequency } f = \left( \frac{\text{RPM}}{60} \right) \times \left( \frac{\text{Cylinders}}{2} \right)$$

### Harmonic Signatures by Fleet Architecture

| Architecture | Bank Angle | Crank Interval Sequence | Firing Acoustic Profile |
|---|---|---|---|
| **Flat-6** | $180^\circ$ | Even $120^\circ$ | Crisp, metallic boxer howl; strong 3rd order harmonic |
| **Inline-6** | $0^\circ$ | Even $120^\circ$ | Silky turbine roar; perfect primary & secondary balance |
| **V6 ($60^\circ$)** | $60^\circ$ | Even $120^\circ$ | Compact resonant tone; even exhaust pulses |
| **V6 ($90^\circ$)** | $90^\circ$ | Uneven $90^\circ$ / $150^\circ$ (or split pin) | Aggressive, syncopated growl |
| **V6 ($120^\circ$)** | $120^\circ$ | Even $120^\circ$ | Low center-of-gravity wide drone (e.g. Ferrari 296) |
| **V8 Cross-Plane** | $90^\circ$ | $90^\circ$ pulses with $L-R-L-L-R-L-R-R$ bank sequence | Characteristic deep off-beat rumble and burble |
| **V8 Flat-Plane** | $90^\circ$ | Even $90^\circ$ alternating banks ($L-R-L-R-L-R-L-R$) | High-pitched racing wail (similar to two mated I4s) |
| **V10** | $72^\circ / 90^\circ$ | Even $72^\circ$ or split | Distinctive exotic howling harmonics (5th order) |
| **V12** | $60^\circ / 65^\circ$ | Even $60^\circ$ | Smooth operatic scream; 6 pulses per revolution |
| **W16** | $90^\circ$ (two VR8) | Interleaved $45^\circ$ | Massive, overwhelming tidal bass surge |
| **V16** | $90^\circ$ | Even $45^\circ$ | Dense wall of sound; 8 pulses per revolution |
| **Electric Motor** | N/A | $f = (\text{RPM}/60) \times \text{Ratio}$ | High-frequency sinusoidal inverter whine (PWM) & helical gear mesh |

---

## 3. Equal-Power Crossfading & Pitch Clamping

When interpolating between two steady-RPM recorded loops ($R_1$ and $R_2$ bracketing current RPM $R$):

1. **Normalized Position:**
   $$t = \frac{R - R_1}{R_2 - R_1}, \quad t \in [0, 1]$$

2. **Equal-Power Gains (Cos/Sin):**
   $$g_1 = \cos\left(t \times \frac{\pi}{2}\right), \quad g_2 = \sin\left(t \times \frac{\pi}{2}\right)$$
   $$\text{Total Power } P = g_1^2 + g_2^2 = \cos^2\theta + \sin^2\theta = 1.0$$
   *(Linear crossfading $g_1 = 1-t, g_2 = t$ produces a perceptible $-3\text{ dB}$ volume dip at $t=0.5$. Equal-power maintains constant perceived loudness).*

3. **Pitch Clamping:**
   $$\text{playbackRate} = \max\left(0.70, \, \min\left(1.40, \, \frac{R}{R_{\text{loop}}}\right)\right)$$
   Pitch shifting is strictly clamped between $0.70\times$ and $1.40\times$ to eliminate sample stretching and audible aliasing.

---

## 4. How the Owner Prepares Engine Audio Clips

### Step 1: Selecting Steady-RPM Segments
From an in-car camera, dyno run, or manufacturer audio clip:
1. Locate steady-RPM sections where the engine holds a constant speed for at least 3 seconds.
2. Ideal RPM targets per vehicle:
   - `idle`: ~800–900 RPM
   - `on-load-1500`: Low cruising load
   - `on-load-3000`: Mid-range torque band
   - `on-load-4500`: Upper induction roar
   - `on-load-6000`: Approaching power peak
   - `on-load-redline`: Maximum rated revs
   - `start`: Starter motor crank and firing catch (one-shot)
   - `shift-up`: Gear change drop & ignition cut (one-shot)

### Step 2: Running the Clip Preparation Tool
Use the automated CLI tool `scripts/prepare-audio.ts`:

```bash
# Example: Prepare an on-load loop for the Porsche 911 GT3 RS
npx ts-node scripts/prepare-audio.ts \
  --input="my-recordings/911-dyno.wav" \
  --car="porsche-911-gt3-rs-992" \
  --role="on-load" \
  --start=14.2 \
  --duration=3.0 \
  --cylinders=6 \
  --perspective="exhaust" \
  --note="Dyno cell steady pull 6000 RPM, unbaffled microphone"
```

The tool automatically:
- Trims the audio segment.
- Locates exact zero-crossing points at the start and end to eliminate clicks.
- Applies a 50 ms equal-power crossfade at the loop boundary seam.
- Normalizes loudness to $-16\text{ LUFS}$ ($-16\text{ dBFS}$ RMS).
- Performs auto-correlation frequency analysis to estimate the actual recorded RPM and verify the label.
- Converts to Opus/WebM (or 16-bit PCM WAV if ffmpeg is not yet installed).
- Appends the entry to `private-assets/manifest.json`.

---

## 5. Private Assets & Copyright Isolation

All owner-supplied media in `private-assets/`:
- Are strictly ignored by git (`.gitignore`).
- Are served exclusively through `/api/private-assets/` when `NEXT_PUBLIC_PERSONAL_BUILD=1` in `.env.local` on `localhost`.
- Are never copied into `public/` or `out/`.
- Are verified before every build (`npm run verify` gate 6d and gate 14).
