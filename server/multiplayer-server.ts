import http from 'node:http';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';
import { buildDrivingConfig, type DrivingVehicleConfig } from '../src/driving/vehicleConfig';
import { PROVING_CIRCUIT, gridSpawnPose } from '../src/driving/trackModel';
import { createInitialVehicleState, stepVehicleDynamics, type VehicleControlInput, type VehicleDynamicState } from '../src/driving/vehicleDynamics';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^CAR-[A-Z0-9]{6}$/;
const RECONNECT_GRACE_MS = 30_000;
const TICK_MS = 50; // 20 Hz server-authoritative broadcast

interface ClientConn {
  id: string;
  socket: any;
  roomCode: string | null;
  msgCount: number;
  windowStart: number;
  send: (payload: unknown) => void;
  close: () => void;
}

interface RoomPlayer {
  id: string;
  name: string;
  vehicleId: string;
  cfg: DrivingVehicleConfig;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  reconnectToken: string;
  slotIndex: number;
  input: VehicleControlInput;
  state: VehicleDynamicState;
}

interface Room {
  code: string;
  hostId: string;
  maxPlayers: number;
  laps: number;
  trackId: string;
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  countdownLeft: number;
  raceTimeSec: number;
  createdAt: number;
  players: Map<string, RoomPlayer>;
}

function genRoomCode(existing: Map<string, Room>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i++) suffix += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
    const code = `CAR-${suffix}`;
    if (!existing.has(code)) return code;
  }
  return `CAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function encodeWsFrame(text: string): Buffer {
  const data = Buffer.from(text, 'utf8');
  const len = data.length;
  if (len < 126) {
    const out = Buffer.allocUnsafe(2 + len);
    out[0] = 0x81;
    out[1] = len;
    data.copy(out, 2);
    return out;
  }
  if (len < 65536) {
    const out = Buffer.allocUnsafe(4 + len);
    out[0] = 0x81;
    out[1] = 126;
    out.writeUInt16BE(len, 2);
    data.copy(out, 4);
    return out;
  }
  const out = Buffer.allocUnsafe(10 + len);
  out[0] = 0x81;
  out[1] = 127;
  out.writeBigUInt64BE(BigInt(len), 2);
  data.copy(out, 10);
  return out;
}

function encodePongFrame(payload: Buffer): Buffer {
  const len = Math.min(125, payload.length);
  const out = Buffer.allocUnsafe(2 + len);
  out[0] = 0x8a;
  out[1] = len;
  payload.copy(out, 2, 0, len);
  return out;
}

function attachWsParser(socket: any, onText: (text: string) => void, onClose: () => void) {
  let buf = Buffer.alloc(0);
  socket.on('data', (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;

      const payload = Buffer.allocUnsafe(payloadLen);
      if (masked) {
        const mask = buf.subarray(offset, offset + 4);
        const raw = buf.subarray(offset + 4, offset + 4 + payloadLen);
        for (let i = 0; i < payloadLen; i++) payload[i] = raw[i] ^ mask[i & 3];
      } else {
        buf.copy(payload, 0, offset, offset + payloadLen);
      }

      buf = buf.subarray(offset + maskLen + payloadLen);

      if (opcode === 0x8) {
        try { socket.end(Buffer.from([0x88, 0x00])); } catch {}
        onClose();
        return;
      }
      if (opcode === 0x9) {
        try { socket.write(encodePongFrame(payload)); } catch {}
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        onText(payload.toString('utf8'));
      }
    }
  });
  socket.on('close', onClose);
  socket.on('error', onClose);
}

function resolveVehicleConfig(vehicleId: string): { id: string; cfg: DrivingVehicleConfig } {
  const reg = VEHICLE_REGISTRY as Record<string, any>;
  const safeId = reg[vehicleId] ? vehicleId : 'porsche-911-gt3-rs-992';
  return { id: safeId, cfg: buildDrivingConfig(reg[safeId]) };
}

export function startMultiplayerServer(options?: { port?: number }) {
  const port = options?.port ?? Number(process.env.MP_PORT ?? 3101);
  const rooms = new Map<string, Room>();
  const clients = new Map<string, ClientConn>();

  function sendError(c: ClientConn, code: string, message: string) {
    c.send({ type: 'error', code, message });
  }

  function roomSnapshot(room: Room) {
    return {
      type: 'room_state',
      code: room.code,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      laps: room.laps,
      trackId: room.trackId,
      phase: room.phase,
      countdownLeft: room.countdownLeft,
      raceTimeSec: room.raceTimeSec,
      players: Array.from(room.players.values())
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((p) => ({
          id: p.id,
          name: p.name,
          vehicleId: p.vehicleId,
          make: p.cfg.make,
          model: p.cfg.model,
          ready: p.ready,
          connected: p.connected,
          slotIndex: p.slotIndex,
          state: p.state,
        })),
    };
  }

  function broadcastRoom(room: Room, payload?: unknown) {
    const msg = payload ?? roomSnapshot(room);
    for (const p of Array.from(room.players.values())) {
      if (!p.connected) continue;
      clients.get(p.id)?.send(msg);
    }
  }

  function reassignSlotsAndSpawns(room: Room) {
    let slot = 0;
    for (const p of Array.from(room.players.values())) {
      p.slotIndex = slot++;
      const spawn = gridSpawnPose(PROVING_CIRCUIT, p.slotIndex);
      p.state = createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, p.cfg);
      p.input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    }
  }

  function removePlayerFromRoom(room: Room, playerId: string) {
    room.players.delete(playerId);
    if (room.players.size === 0) {
      rooms.delete(room.code);
      return;
    }
    if (room.hostId === playerId) {
      const nextHost = Array.from(room.players.values()).find((p) => p.connected) ?? Array.from(room.players.values())[0];
      if (nextHost) room.hostId = nextHost.id;
    }
    broadcastRoom(room);
  }

  function handleMessage(c: ClientConn, raw: string) {
    const now = Date.now();
    if (now - c.windowStart > 1000) {
      c.windowStart = now;
      c.msgCount = 0;
    }
    if (++c.msgCount > 90) {
      sendError(c, 'RATE_LIMITED', 'Too many messages per second.');
      return;
    }

    let msg: any;
    try {
      msg = JSON.parse(raw);
    } catch {
      sendError(c, 'BAD_JSON', 'Malformed JSON payload.');
      return;
    }

    const type = String(msg?.type ?? '');

    if (type === 'create_room') {
      const maxPlayers = Math.max(2, Math.min(8, Number(msg.maxPlayers ?? 8) || 8));
      const laps = Math.max(1, Math.min(5, Number(msg.laps ?? 2) || 2));
      const playerName = String(msg.name ?? 'Driver 1').slice(0, 24) || 'Driver 1';
      const { id: vehicleId, cfg } = resolveVehicleConfig(String(msg.vehicleId ?? 'porsche-911-gt3-rs-992'));
      const code = genRoomCode(rooms);
      const spawn = gridSpawnPose(PROVING_CIRCUIT, 0);
      const reconnectToken = crypto.randomBytes(12).toString('hex');

      const room: Room = {
        code,
        hostId: c.id,
        maxPlayers,
        laps,
        trackId: PROVING_CIRCUIT.id,
        phase: 'lobby',
        countdownLeft: 0,
        raceTimeSec: 0,
        createdAt: now,
        players: new Map([
          [
            c.id,
            {
              id: c.id,
              name: playerName,
              vehicleId,
              cfg,
              ready: true,
              connected: true,
              disconnectedAt: null,
              reconnectToken,
              slotIndex: 0,
              input: { throttle: 0, brake: 0, steer: 0, handbrake: false },
              state: createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, cfg),
            },
          ],
        ]),
      };

      rooms.set(code, room);
      c.roomCode = code;
      c.send({ type: 'joined', clientId: c.id, reconnectToken, code });
      broadcastRoom(room);
      return;
    }

    if (type === 'join_room') {
      const code = String(msg.code ?? '').trim().toUpperCase();
      if (!ROOM_CODE_RE.test(code)) {
        sendError(c, 'INVALID_CODE', 'Room code must match CAR-XXXXXX.');
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        sendError(c, 'ROOM_NOT_FOUND', `No active room found for ${code}.`);
        return;
      }
      if (room.phase !== 'lobby') {
        sendError(c, 'RACE_ALREADY_STARTED', 'This race is already underway.');
        return;
      }
      if (room.players.size >= room.maxPlayers) {
        sendError(c, 'ROOM_FULL', `Room ${code} is full (${room.maxPlayers}/${room.maxPlayers}).`);
        return;
      }

      const slotIndex = room.players.size;
      const playerName = String(msg.name ?? `Driver ${slotIndex + 1}`).slice(0, 24) || `Driver ${slotIndex + 1}`;
      const { id: vehicleId, cfg } = resolveVehicleConfig(String(msg.vehicleId ?? 'lamborghini-huracan-sto'));
      const spawn = gridSpawnPose(PROVING_CIRCUIT, slotIndex);
      const reconnectToken = crypto.randomBytes(12).toString('hex');

      room.players.set(c.id, {
        id: c.id,
        name: playerName,
        vehicleId,
        cfg,
        ready: false,
        connected: true,
        disconnectedAt: null,
        reconnectToken,
        slotIndex,
        input: { throttle: 0, brake: 0, steer: 0, handbrake: false },
        state: createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, cfg),
      });

      c.roomCode = code;
      c.send({ type: 'joined', clientId: c.id, reconnectToken, code });
      broadcastRoom(room);
      return;
    }

    if (type === 'reconnect') {
      const code = String(msg.code ?? '').trim().toUpperCase();
      const token = String(msg.reconnectToken ?? '');
      const room = rooms.get(code);
      if (!room) {
        sendError(c, 'ROOM_NOT_FOUND', 'Room expired.');
        return;
      }
      const match = Array.from(room.players.values()).find((p) => p.reconnectToken === token && !p.connected);
      if (!match) {
        sendError(c, 'RECONNECT_FAILED', 'Reconnect slot expired or invalid.');
        return;
      }
      room.players.delete(match.id);
      match.id = c.id;
      match.connected = true;
      match.disconnectedAt = null;
      room.players.set(c.id, match);
      c.roomCode = code;
      c.send({ type: 'joined', clientId: c.id, reconnectToken: match.reconnectToken, code });
      broadcastRoom(room);
      return;
    }

    const room = c.roomCode ? rooms.get(c.roomCode) : undefined;
    if (!room) {
      sendError(c, 'NOT_IN_ROOM', 'Join or create a room first.');
      return;
    }
    const player = room.players.get(c.id);
    if (!player) return;

    if (type === 'set_ready') {
      player.ready = Boolean(msg.ready);
      broadcastRoom(room);
      return;
    }

    if (type === 'set_vehicle') {
      if (room.phase !== 'lobby') return;
      const { id: vehicleId, cfg } = resolveVehicleConfig(String(msg.vehicleId ?? player.vehicleId));
      player.vehicleId = vehicleId;
      player.cfg = cfg;
      const spawn = gridSpawnPose(PROVING_CIRCUIT, player.slotIndex);
      player.state = createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, cfg);
      broadcastRoom(room);
      return;
    }

    if (type === 'set_config') {
      if (room.hostId !== c.id) {
        sendError(c, 'NOT_HOST', 'Only the host can change room settings.');
        return;
      }
      if (msg.maxPlayers !== undefined) {
        room.maxPlayers = Math.max(Math.max(2, room.players.size), Math.min(8, Number(msg.maxPlayers) || 8));
      }
      if (msg.laps !== undefined) {
        room.laps = Math.max(1, Math.min(5, Number(msg.laps) || 2));
      }
      broadcastRoom(room);
      return;
    }

    if (type === 'kick') {
      if (room.hostId !== c.id) {
        sendError(c, 'NOT_HOST', 'Only the host can remove players.');
        return;
      }
      const targetId = String(msg.targetId ?? '');
      if (targetId && targetId !== c.id && room.players.has(targetId)) {
        const targetConn = clients.get(targetId);
        if (targetConn) {
          targetConn.roomCode = null;
          targetConn.send({ type: 'kicked', reason: 'Removed by room host.' });
        }
        removePlayerFromRoom(room, targetId);
      }
      return;
    }

    if (type === 'start_race' || type === 'rematch') {
      if (room.hostId !== c.id) {
        sendError(c, 'NOT_HOST', 'Only the host can start the race.');
        return;
      }
      if (room.players.size < 2) {
        sendError(c, 'NEED_TWO_PLAYERS', 'At least 2 human drivers are required to race.');
        return;
      }
      reassignSlotsAndSpawns(room);
      room.phase = 'countdown';
      room.countdownLeft = 3;
      room.raceTimeSec = 0;
      broadcastRoom(room);
      return;
    }

    if (type === 'input') {
      player.input = {
        throttle: Math.max(0, Math.min(1, Number(msg.throttle ?? 0) || 0)),
        brake: Math.max(0, Math.min(1, Number(msg.brake ?? 0) || 0)),
        steer: Math.max(-1, Math.min(1, Number(msg.steer ?? 0) || 0)),
        handbrake: Boolean(msg.handbrake),
      };
      return;
    }

    if (type === 'leave_room') {
      c.roomCode = null;
      removePlayerFromRoom(room, c.id);
    }
  }

  let countdownAcc = 0;
  const tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = TICK_MS / 1000;

    for (const room of Array.from(rooms.values())) {
      for (const p of Array.from(room.players.values())) {
        if (!p.connected && p.disconnectedAt !== null && now - p.disconnectedAt > RECONNECT_GRACE_MS) {
          removePlayerFromRoom(room, p.id);
        }
      }
      if (!rooms.has(room.code)) continue;

      if (room.phase === 'countdown') {
        countdownAcc += TICK_MS;
        if (countdownAcc >= 1000) {
          countdownAcc = 0;
          room.countdownLeft -= 1;
          if (room.countdownLeft <= 0) {
            room.phase = 'racing';
            room.countdownLeft = 0;
          }
          broadcastRoom(room);
        }
      } else if (room.phase === 'racing') {
        room.raceTimeSec += dt;
        let allFinished = true;
        for (const p of Array.from(room.players.values())) {
          p.state = stepVehicleDynamics(p.state, p.input, p.cfg, PROVING_CIRCUIT, dt, room.raceTimeSec, room.laps);
          if (!p.state.finished) allFinished = false;
        }
        if (allFinished && room.players.size > 0) {
          room.phase = 'finished';
        }
        broadcastRoom(room);
      }
    }
  }, TICK_MS);

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size, clients: clients.size }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key || Array.isArray(key)) {
      socket.destroy();
      return;
    }
    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n')
    );

    const id = crypto.randomUUID();
    const conn: ClientConn = {
      id,
      socket,
      roomCode: null,
      msgCount: 0,
      windowStart: Date.now(),
      send: (payload: unknown) => {
        if (!socket.destroyed) {
          try {
            socket.write(encodeWsFrame(JSON.stringify(payload)));
          } catch {}
        }
      },
      close: () => {
        try { socket.destroy(); } catch {}
      },
    };
    clients.set(id, conn);

    attachWsParser(
      socket,
      (text) => handleMessage(conn, text),
      () => {
        clients.delete(id);
        if (!conn.roomCode) return;
        const room = rooms.get(conn.roomCode);
        if (!room) return;
        const player = room.players.get(id);
        if (!player) return;

        if (room.phase === 'lobby') {
          removePlayerFromRoom(room, id);
        } else {
          player.connected = false;
          player.disconnectedAt = Date.now();
          if (room.hostId === id) {
            const nextHost = Array.from(room.players.values()).find((p) => p.connected);
            if (nextHost) room.hostId = nextHost.id;
          }
          broadcastRoom(room);
        }
      }
    );
  });

  return new Promise<{ port: number; close: () => Promise<void> }>((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({
        port: actualPort,
        close: () =>
          new Promise<void>((resClose) => {
            clearInterval(tickTimer);
            for (const c of Array.from(clients.values())) c.close();
            server.close(() => resClose());
          }),
      });
    });
  });
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  startMultiplayerServer().then(({ port }) => {
    console.log(`[CarDissect Multiplayer] Authoritative WebSocket server listening on ws://127.0.0.1:${port}`);
  });
}
