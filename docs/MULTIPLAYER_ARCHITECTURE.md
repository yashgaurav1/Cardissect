# CarDissect — Multiplayer Racing Architecture (`2–8` Human Players)

Updated: 2026-12-28 (IST)

## 1. Framework Evaluation
- **Colyseus (`colyseus`):** Mature room/schema framework; however, adding Colyseus server + client SDKs requires dedicated external server deployment and increases client bundle footprint.
- **Implemented Architecture:** **Lightweight Authoritative Node.js WebSocket Server** (`server/multiplayer-server.mjs`) using standard RFC 6455 WebSockets over Node `http`/`crypto` (zero heavy server dependencies, zero Next.js client bundle bloat — browser uses native `WebSocket` API!).
- **Why Server-Authoritative:** Clients send only normalized control inputs (`throttle`, `brake`, `steer`, `handbrake`, `seq`); the server runs the **exact shared `stepVehicleDynamics()` fixed-timestep simulation (`20 Hz` broadcast / `60 Hz` internal sub-steps)**, validates checkpoint crossings and lap completion, enforces room capacity (`2–8` players), and rejects client-claimed finishes.

## 2. Room Codes, Security & Lifecycle
- **Room Code Format:** `CAR-XXXXXX` (6 uppercase alphanumeric characters generated via Node `crypto.randomBytes`, avoiding ambiguous `0/O/1/I`). Internal server room IDs are never exposed as the join token.
- **Capacity:** Host selects `2, 3, 4, 5, 6, 7, or 8` human players (plus optional AI opponents when capacity permits).
- **Host Controls & Transfer:** Only the current host can change track, laps, capacity (prior to start), kick a participant, or start the countdown. If the host disconnects, host authority transfers deterministically to the next connected player.
- **Disconnect & Reconnect:** Disconnected players enter a `30 s` grace window before slot eviction, preserving their session token so brief network drops recover cleanly.
- **Error Handling:** Explicit server error codes for `INVALID_CODE`, `ROOM_NOT_FOUND`, `ROOM_FULL`, `RACE_ALREADY_STARTED`, `NOT_HOST`, and `RATE_LIMITED`.

## 3. Verification Requirement
Eight-player support is validated by an automated **8-client WebSocket integration test** (`scripts/test-multiplayer-8p.mjs`) verifying room creation, 8 simultaneous joins, capacity enforcement (`9th` client rejected with `ROOM_FULL`), host transfer, countdown sync, authoritative lap/checkpoint progression, and clean room disposal.
