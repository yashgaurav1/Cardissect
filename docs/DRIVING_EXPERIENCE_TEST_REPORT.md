# CarDissect — Driving, Cockpit, AI Racing & Multiplayer Test Report

## 1. Automated Unit & Integrity Suite (`npm run verify`)
- **Result:** All **14/14 verification gates** passed (`exit 0`).
- **Unit Tests (`npm test`):** **230 / 230 passed** across 39 suites (`src/driving/driving.test.ts` + all existing workbench/kinematics/data tests):
  - `buildDrivingConfig` distinct specs for `porsche-911-gt3-rs-992` (ICE flat-6, 1,450 kg, 386 kW, 7-speed), `lamborghini-huracan-sto` (ICE V10), and `rimac-nevera` (EV quad-motor, >1,300 kW, single-speed).
  - `stepVehicleDynamics` forward acceleration, speed-sensitive steering yaw, braking to reverse (`gear === 0`, negative longitudinal velocity), and barrier collision clamping.
  - `computeAIControl` completing a full lap of `PROVING_CIRCUIT` with anti-skip checkpoint validation.
  - `getFleetReadinessSummary` classifying all `60` vehicles (`3` `Multiplayer Ready`, `57` `Drive Ready`).
- **Production Build (`next build`):** `190` static pages generated, **`0` ESLint warnings/errors**, **`0` TypeScript errors**, **`0` registry leakage in client chunks**, **`/car/[slug]` First-Load JS = `229 kB`** (within `240 kB` budget).

## 2. 8-Client Authoritative Multiplayer Test (`scripts/test-multiplayer-8p.ts`)
- **Result:** Passed (`[8P TEST PASS] Room CAR-NAXAW6`).
- Verified against live `server/multiplayer-server.ts` using 8 simultaneous Node `WebSocket` clients:
  - Room creation with `CAR-XXXXXX` code.
  - 8 concurrent driver joins (`8/8`).
  - 9th client rejected with `ROOM_FULL`.
  - Malformed / unknown room codes rejected with `INVALID_CODE` / `ROOM_NOT_FOUND`.
  - Automatic host transfer when original host disconnects in lobby.
  - Synchronized `3 -> racing` countdown and live `20 Hz` server-authoritative vehicle movement broadcast.

## 3. Browser QA Verification (`http://localhost:3100` + `ws://127.0.0.1:3101`)
- **`/garage` (`1440×900`):** HTTP `200`, `0` console/network errors; manufacturer filter, power/0–100 sorting, readiness badges, and `Dissect` / `Cockpit` / `Drive` / `Race` links verified.
- **`/drive/porsche-911-gt3-rs-992` (`1440×900`):** HTTP `200`, `0` console/network errors; confirmed Porsche faces forward down the track with upright wheels, accelerates cleanly (`41 km/h`, `4,618 rpm`), and `Cockpit (C)` looks forward over the dashboard and steering wheel through the windscreen.
- **`/drive/porsche-911-gt3-rs-992?mode=race` (`1440×900`):** HTTP `200`, `0` console/network errors; countdown transitions into live race against `Lamborghini Huracan STO`.
- **Mobile `/drive/porsche-911-gt3-rs-992` (`375×812`):** HTTP `200`, `0` console/network errors; zero horizontal overflow and zero top HUD overlap; touch `Left`/`Right`/`Brake`/`Drive` controls responsive.
- **`/multiplayer` (`1440×900`):** HTTP `200`, `0` CSP/console/network errors; `Server Connected` confirmed and private `CAR-TAEW6U` lobby created with `#1 Driver 1 · Host`.
