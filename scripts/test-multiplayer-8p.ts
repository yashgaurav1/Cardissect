import assert from 'node:assert/strict';
import { startMultiplayerServer } from '../server/multiplayer-server';

class WsClient {
  ws: WebSocket;
  queue: any[] = [];
  waiters: Array<(msg: any) => void> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      const w = this.waiters.shift();
      if (w) w(msg);
      else this.queue.push(msg);
    });
  }

  async open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((res, rej) => {
      this.ws.addEventListener('open', () => res(), { once: true });
      this.ws.addEventListener('error', (e) => rej(e), { once: true });
    });
  }

  send(obj: unknown) {
    this.ws.send(JSON.stringify(obj));
  }

  async nextMatching(pred: (m: any) => boolean, timeoutMs = 6000): Promise<any> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const idx = this.queue.findIndex(pred);
      if (idx >= 0) {
        const [hit] = this.queue.splice(idx, 1);
        return hit;
      }
      const next = await new Promise<any>((res, rej) => {
        const t = setTimeout(() => rej(new Error('Timed out waiting for WS message')), Math.max(50, timeoutMs - (Date.now() - start)));
        this.waiters.push((m) => {
          clearTimeout(t);
          res(m);
        });
      });
      if (pred(next)) return next;
    }
    throw new Error('Timed out waiting for matching WS message');
  }

  close() {
    try { this.ws.close(); } catch {}
  }
}

async function main() {
  const srv = await startMultiplayerServer({ port: 0 });
  const url = `ws://127.0.0.1:${srv.port}`;
  const clients: WsClient[] = [];

  try {
    // 1. Connect 8 simultaneous clients
    for (let i = 0; i < 8; i++) {
      const c = new WsClient(url);
      await c.open();
      clients.push(c);
    }

    // 2. Client 0 creates a CAR-XXXXXX room (maxPlayers: 8)
    clients[0].send({ type: 'create_room', name: 'Driver 1', vehicleId: 'porsche-911-gt3-rs-992', maxPlayers: 8, laps: 1 });
    const joined0 = await clients[0].nextMatching((m) => m.type === 'joined');
    assert.match(joined0.code, /^CAR-[A-Z0-9]{6}$/, 'Secure CAR-XXXXXX code generated');
    const code = joined0.code;

    // 3. Clients 1..7 join the room
    const vehicles = ['lamborghini-huracan-sto', 'rimac-nevera', 'porsche-911-gt3-rs-992'];
    for (let i = 1; i < 8; i++) {
      clients[i].send({ type: 'join_room', code, name: `Driver ${i + 1}`, vehicleId: vehicles[i % vehicles.length] });
      const j = await clients[i].nextMatching((m) => m.type === 'joined');
      assert.equal(j.code, code);
    }

    const fullState = await clients[0].nextMatching((m) => m.type === 'room_state' && m.players.length === 8);
    assert.equal(fullState.players.length, 8, '8 simultaneous human drivers in room');

    // 4. 9th client gets ROOM_FULL; also check INVALID_CODE & ROOM_NOT_FOUND
    const c9 = new WsClient(url);
    await c9.open();
    clients.push(c9);

    c9.send({ type: 'join_room', code, name: 'Driver 9' });
    const errFull = await c9.nextMatching((m) => m.type === 'error');
    assert.equal(errFull.code, 'ROOM_FULL');

    c9.send({ type: 'join_room', code: 'BAD', name: 'Driver 9' });
    const errInvalid = await c9.nextMatching((m) => m.type === 'error');
    assert.equal(errInvalid.code, 'INVALID_CODE');

    c9.send({ type: 'join_room', code: 'CAR-ZZZZZZ', name: 'Driver 9' });
    const errNotFound = await c9.nextMatching((m) => m.type === 'error');
    assert.equal(errNotFound.code, 'ROOM_NOT_FOUND');

    // 5. Host transfer on disconnect: close client 0 -> client 1 becomes host
    const oldHostId = fullState.hostId;
    clients[0].close();
    const afterHostLeft = await clients[1].nextMatching((m) => m.type === 'room_state' && m.players.length === 7 && m.hostId !== oldHostId);
    assert.equal(afterHostLeft.players.length, 7);

    // Client 9 fills the 8th slot again
    c9.send({ type: 'join_room', code, name: 'Driver 9', vehicleId: 'rimac-nevera' });
    await c9.nextMatching((m) => m.type === 'joined');
    const room8Again = await clients[1].nextMatching((m) => m.type === 'room_state' && m.players.length === 8);
    assert.equal(room8Again.players.length, 8);

    // 6. New host starts race -> countdown -> racing -> live authoritative physics broadcast
    clients[1].send({ type: 'start_race' });
    const cdState = await clients[1].nextMatching((m) => m.type === 'room_state' && m.phase === 'countdown');
    assert.equal(cdState.countdownLeft, 3);

    const raceStart = await clients[1].nextMatching((m) => m.type === 'room_state' && m.phase === 'racing', 6000);
    assert.equal(raceStart.phase, 'racing');

    // Send throttle input from client 1 and verify broadcast to another client
    clients[1].send({ type: 'input', throttle: 1, brake: 0, steer: 0, handbrake: false });
    const moved = await clients[2].nextMatching(
      (m) => m.type === 'room_state' && m.phase === 'racing' && m.players.some((p: any) => p.state.speedKMH > 15),
      4000
    );
    const movingPlayer = moved.players.find((p: any) => p.state.speedKMH > 15);
    assert.ok(movingPlayer && movingPlayer.state.speedKMH > 15, 'Authoritative server physics broadcasts live movement to all 8 clients');

    console.log(`[8P TEST PASS] Room ${code}: 8 players connected, ROOM_FULL/INVALID_CODE/ROOM_NOT_FOUND enforced, host transferred, countdown->racing verified (${movingPlayer.state.speedKMH.toFixed(1)} km/h).`);
  } finally {
    for (const c of clients) c.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
