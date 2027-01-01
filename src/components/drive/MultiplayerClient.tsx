'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert, Trophy, Wifi, WifiOff } from 'lucide-react';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { PROVING_CIRCUIT, gridSpawnPose } from '../../driving/trackModel';
import { createInitialVehicleState, type VehicleControlInput, type VehicleDynamicState } from '../../driving/vehicleDynamics';
import type { Silhouette } from '../../vehicles/fleet/silhouette';
import { CircuitCanvas, type DriveCameraMode, type OpponentRuntime } from './CircuitCanvas';
import { DrivingHud } from './DrivingHud';
import { MultiplayerEntryForms, MultiplayerRoomLobby, type RoomStateDTO } from './MultiplayerLobby';

const CAM_ORDER: DriveCameraMode[] = ['chase', 'cockpit', 'close', 'hood', 'cinematic'];

function getWsUrl(): string {
  if (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_MP_WS_URL) {
    return process.env.NEXT_PUBLIC_MP_WS_URL;
  }
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.hostname || '127.0.0.1'}:3101`;
  }
  return 'ws://127.0.0.1:3101';
}

interface MultiplayerClientProps {
  vehicleConfigs: DrivingVehicleConfig[];
  silhouettesBySlug: Record<string, Silhouette>;
  fleetSummary: { total: number; multiplayerReady: number; driveReady: number };
}

export function MultiplayerClient({ vehicleConfigs, silhouettesBySlug, fleetSummary }: MultiplayerClientProps) {
  const cfgMap = useMemo(() => {
    const m = new Map<string, DrivingVehicleConfig>();
    for (const c of vehicleConfigs) m.set(c.slug, c);
    return m;
  }, [vehicleConfigs]);

  const wsRef = useRef<WebSocket | null>(null);
  const [connStatus, setConnStatus] = useState<'connecting' | 'open' | 'offline'>('connecting');
  const [clientId, setClientId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomStateDTO | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [driverName, setDriverName] = useState('Driver 1');
  const [selectedSlug, setSelectedSlug] = useState('porsche-911-gt3-rs-992');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [laps, setLaps] = useState(2);
  const [joinCode, setJoinCode] = useState('');

  const [cameraMode, setCameraMode] = useState<DriveCameraMode>('chase');
  const [soundOn, setSoundOn] = useState(false);
  const [paused, setPaused] = useState(false);

  const inputRef = useRef<VehicleControlInput>({ throttle: 0, brake: 0, steer: 0, handbrake: false });
  const keysRef = useRef<Set<string>>(new Set());
  const raceTimeRef = useRef(0);

  const defaultCfg = cfgMap.get(selectedSlug) ?? vehicleConfigs[0];
  const spawn0 = useMemo(() => gridSpawnPose(PROVING_CIRCUIT, 0), []);
  const playerStateRef = useRef<VehicleDynamicState>(createInitialVehicleState(spawn0.x, spawn0.z, spawn0.yaw, defaultCfg));
  const [hudSnap, setHudSnap] = useState<VehicleDynamicState>(() => playerStateRef.current);
  const opponentRefs = useRef<Map<string, React.MutableRefObject<VehicleDynamicState>>>(new Map());

  const connect = useCallback(() => {
    try { wsRef.current?.close(); } catch {}
    setConnStatus('connecting');
    setErrorMsg(null);
    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;
    ws.addEventListener('open', () => { setConnStatus('open'); setErrorMsg(null); });
    ws.addEventListener('close', () => setConnStatus('offline'));
    ws.addEventListener('error', () => setConnStatus('offline'));
    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'joined') {
          setClientId(msg.clientId);
          setErrorMsg(null);
        } else if (msg.type === 'room_state') {
          setRoom(msg as RoomStateDTO);
          raceTimeRef.current = msg.raceTimeSec ?? 0;
        } else if (msg.type === 'error') {
          setErrorMsg(String(msg.message ?? msg.code ?? 'Server error'));
        } else if (msg.type === 'kicked') {
          setRoom(null);
          setErrorMsg(String(msg.reason ?? 'Removed from room.'));
        }
      } catch {}
    });
  }, []);

  useEffect(() => {
    connect();
    return () => { try { wsRef.current?.close(); } catch {} };
  }, [connect]);

  const sendMsg = useCallback((obj: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(obj));
    }
  }, []);

  useEffect(() => {
    if (!room || !clientId) return;
    const me = room.players.find((p) => p.id === clientId);
    if (me) {
      playerStateRef.current = me.state;
      setHudSnap(me.state);
    }
    for (const p of room.players) {
      if (p.id === clientId) continue;
      let ref = opponentRefs.current.get(p.id);
      if (!ref) {
        ref = { current: p.state };
        opponentRefs.current.set(p.id, ref);
      } else {
        ref.current = p.state;
      }
    }
  }, [room, clientId]);

  const isActiveRace = room?.phase === 'countdown' || room?.phase === 'racing' || room?.phase === 'finished';

  useEffect(() => {
    if (!isActiveRace) return;
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (k === 'c') setCameraMode((prev) => CAM_ORDER[(CAM_ORDER.indexOf(prev) + 1) % CAM_ORDER.length]);
      if (k === 'escape') setPaused((p) => !p);
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const timer = window.setInterval(() => {
      const keys = keysRef.current;
      const throttle = keys.has('w') || keys.has('arrowup') ? 1 : 0;
      const brake = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
      const steer = (keys.has('a') || keys.has('arrowleft') ? 1 : 0) - (keys.has('d') || keys.has('arrowright') ? 1 : 0);
      const handbrake = keys.has(' ');
      inputRef.current = { throttle, brake, steer, handbrake };
      sendMsg({ type: 'input', throttle, brake, steer, handbrake });
    }, 50);

    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.clearInterval(timer);
    };
  }, [isActiveRace, sendMsg]);

  const opponents = useMemo<OpponentRuntime[]>(() => {
    if (!room || !clientId) return [];
    return room.players
      .filter((p) => p.id !== clientId)
      .map((p) => {
        let ref = opponentRefs.current.get(p.id);
        if (!ref) {
          ref = { current: p.state };
          opponentRefs.current.set(p.id, ref);
        }
        return {
          id: p.id,
          slug: p.vehicleId,
          label: p.name,
          cfg: cfgMap.get(p.vehicleId) ?? defaultCfg,
          stateRef: ref,
          laneOffsetM: 0,
        };
      });
  }, [room, clientId, cfgMap, defaultCfg]);

  const me = room?.players.find((p) => p.id === clientId);
  const myCfg = cfgMap.get(me?.vehicleId ?? selectedSlug) ?? defaultCfg;

  const sortedStandings = useMemo(() => {
    if (!room) return [];
    return [...room.players].sort((a, b) => {
      if (a.state.finished && b.state.finished) return (a.state.finishTimeSec ?? 9999) - (b.state.finishTimeSec ?? 9999);
      if (a.state.finished) return -1;
      if (b.state.finished) return 1;
      return b.state.progressScore - a.state.progressScore;
    });
  }, [room]);

  const myPos = Math.max(1, sortedStandings.findIndex((p) => p.id === clientId) + 1);
  const isHost = room?.hostId === clientId;

  if (room && isActiveRace) {
    return (
      <div className="relative w-screen h-screen overflow-hidden bg-neutral-950 text-neutral-100 pointer-events-auto">
        <CircuitCanvas
          playerSlug={me?.vehicleId ?? selectedSlug}
          playerCfg={myCfg}
          playerStateRef={playerStateRef}
          inputRef={inputRef}
          opponents={opponents}
          cameraMode={cameraMode}
          paused={paused}
          countdownActive={room.phase === 'countdown'}
          totalLaps={room.laps}
          difficulty="expert"
          raceTimeRef={raceTimeRef}
          isMultiplayer={true}
          onSyncHud={() => {}}
        />

        <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => sendMsg({ type: 'leave_room' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-neutral-900/90 border border-neutral-800 text-xs text-neutral-200 hover:bg-neutral-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Leave {room.code}
          </button>
          <span className="px-2.5 py-1.5 rounded bg-neutral-900/90 border border-neutral-800 text-xs font-mono text-neutral-300">
            {room.players.length}/{room.maxPlayers} Drivers
          </span>
        </div>

        <DrivingHud
          cfg={myCfg}
          snap={hudSnap}
          cameraMode={cameraMode}
          paused={paused}
          soundOn={soundOn}
          countdownSec={room.phase === 'countdown' ? room.countdownLeft : null}
          position={myPos}
          totalCars={room.players.length}
          totalLaps={room.laps}
          isRace={true}
          raceTimeSec={room.raceTimeSec}
          onCycleCamera={() => setCameraMode((prev) => CAM_ORDER[(CAM_ORDER.indexOf(prev) + 1) % CAM_ORDER.length])}
          onTogglePause={() => setPaused((p) => !p)}
          onReset={() => {}}
          onToggleIgnition={() => {}}
          onToggleHeadlights={() => {}}
          onToggleSound={() => setSoundOn((s) => !s)}
          onTouchInput={(patch) => {
            inputRef.current = { ...inputRef.current, ...patch };
            sendMsg({ type: 'input', ...inputRef.current });
          }}
        />

        {room.phase === 'finished' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-neutral-950/85 p-4">
            <div className="w-full max-w-lg rounded border border-neutral-800 bg-neutral-900 p-6">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-neutral-400">
                <Trophy className="w-4 h-4" />
                Session Classification — {room.code}
              </div>
              <h2 className="mt-1 text-2xl font-serif text-neutral-100">Race Complete</h2>
              <div className="mt-4 space-y-2">
                {sortedStandings.map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between px-3 py-2 rounded border border-neutral-800 bg-neutral-950 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-neutral-400">P{idx + 1}</span>
                      <span className="font-medium text-neutral-100">{p.name}</span>
                      <span className="text-neutral-400">{p.make} {p.model}</span>
                    </div>
                    <span className="font-mono text-neutral-200">
                      {p.state.finishTimeSec !== null ? `${p.state.finishTimeSec.toFixed(2)}s` : 'Running'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-3">
                {isHost && (
                  <button
                    type="button"
                    onClick={() => sendMsg({ type: 'rematch' })}
                    className="px-4 py-2 rounded bg-neutral-100 text-neutral-950 text-xs font-semibold hover:bg-white"
                  >
                    Rematch
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => sendMsg({ type: 'leave_room' })}
                  className="px-4 py-2 rounded border border-neutral-700 text-xs text-neutral-200 hover:bg-neutral-800"
                >
                  Leave Room
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="flex-1 bg-background text-ivory px-4 sm:px-8 py-10 pointer-events-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-border pb-5">
          <div>
            <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest text-stone">
              <Link href="/garage" className="inline-flex items-center gap-1 hover:text-ivory">
                <ArrowLeft className="w-3.5 h-3.5" /> Garage
              </Link>
              <span>/</span>
              <span>Private Multiplayer Paddock</span>
            </div>
            <h1 className="mt-2 text-3xl sm:text-4xl font-serif text-ivory">
              Private <span className="italic">Track Sessions</span>
            </h1>
            <p className="mt-1 text-sm text-ivory-muted">
              2–8 drivers on the Proving Circuit. Server-authoritative 20 Hz dynamics via <code className="text-ivory">CAR-XXXXXX</code> room codes.
            </p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 border border-surface-border bg-surface text-xs">
            {connStatus === 'open' ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-ivory" />
                <span>Server Connected</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-stone" />
                <span>{connStatus === 'connecting' ? 'Connecting...' : 'Server Offline'}</span>
                <button type="button" onClick={connect} className="ml-2 underline text-ivory hover:text-white">
                  Retry
                </button>
              </>
            )}
          </div>
        </div>

        {connStatus === 'offline' && (
          <div className="border border-surface-border bg-surface p-4 text-xs text-ivory-muted flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-ivory" />
            <div>
              <div className="font-medium text-ivory">Multiplayer is not running here</div>
              <p className="mt-1 text-stone">
                Rooms need a game server, and this site cannot reach one. You can still drive alone or race the computer from any car&apos;s Drive page.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="border border-titanium bg-surface px-4 py-3 text-xs text-ivory">
            {errorMsg}
          </div>
        )}

        {!room ? (
          <MultiplayerEntryForms
            connStatus={connStatus}
            driverName={driverName}
            selectedSlug={selectedSlug}
            maxPlayers={maxPlayers}
            laps={laps}
            joinCode={joinCode}
            vehicleConfigs={vehicleConfigs}
            silhouettesBySlug={silhouettesBySlug}
            fleetSummary={fleetSummary}
            onDriverName={setDriverName}
            onSelectedSlug={setSelectedSlug}
            onMaxPlayers={setMaxPlayers}
            onLaps={setLaps}
            onJoinCode={setJoinCode}
            onCreate={() => sendMsg({ type: 'create_room', name: driverName, vehicleId: selectedSlug, maxPlayers, laps })}
            onJoin={() => sendMsg({ type: 'join_room', code: joinCode, name: driverName, vehicleId: selectedSlug })}
          />
        ) : (
          <MultiplayerRoomLobby
            room={room}
            clientId={clientId}
            isHost={isHost}
            meReady={!!me?.ready}
            silhouettesBySlug={silhouettesBySlug}
            onSend={sendMsg}
          />
        )}
      </div>
    </main>
  );
}
