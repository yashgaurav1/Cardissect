'use client';

import React, { useState } from 'react';
import { Check, Copy, Crown, Flag, Play, Users } from 'lucide-react';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';

export interface RoomPlayerDTO {
  id: string;
  name: string;
  vehicleId: string;
  make: string;
  model: string;
  ready: boolean;
  connected: boolean;
  slotIndex: number;
  state: VehicleDynamicState;
}

export interface RoomStateDTO {
  type: 'room_state';
  code: string;
  hostId: string;
  maxPlayers: number;
  laps: number;
  trackId: string;
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  countdownLeft: number;
  raceTimeSec: number;
  players: RoomPlayerDTO[];
}

interface LobbyFormsProps {
  connStatus: 'connecting' | 'open' | 'offline';
  driverName: string;
  selectedSlug: string;
  maxPlayers: number;
  laps: number;
  joinCode: string;
  vehicleConfigs: DrivingVehicleConfig[];
  fleetSummary: { total: number; multiplayerReady: number; driveReady: number };
  onDriverName: (v: string) => void;
  onSelectedSlug: (v: string) => void;
  onMaxPlayers: (v: number) => void;
  onLaps: (v: number) => void;
  onJoinCode: (v: string) => void;
  onCreate: () => void;
  onJoin: () => void;
}

export function MultiplayerEntryForms({
  connStatus,
  driverName,
  selectedSlug,
  maxPlayers,
  laps,
  joinCode,
  vehicleConfigs,
  fleetSummary,
  onDriverName,
  onSelectedSlug,
  onMaxPlayers,
  onLaps,
  onJoinCode,
  onCreate,
  onJoin,
}: LobbyFormsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="rounded border border-neutral-800 bg-neutral-900 p-6 space-y-4">
        <div className="text-xs uppercase tracking-widest text-neutral-400">Host Session</div>
        <h2 className="text-xl font-serif">Create Private Room</h2>

        <label className="block text-xs text-neutral-400">
          Driver Name
          <input
            value={driverName}
            onChange={(e) => onDriverName(e.target.value)}
            maxLength={24}
            className="mt-1 w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100"
          />
        </label>

        <label className="block text-xs text-neutral-400">
          Vehicle
          <select
            value={selectedSlug}
            onChange={(e) => onSelectedSlug(e.target.value)}
            className="mt-1 w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100"
          >
            {vehicleConfigs.map((v) => (
              <option key={v.slug} value={v.slug}>
                {v.make} {v.model} ({v.year ?? '—'})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs text-neutral-400">
            Max Drivers (2–8)
            <select
              value={maxPlayers}
              onChange={(e) => onMaxPlayers(Number(e.target.value))}
              className="mt-1 w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100"
            >
              {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>{n} Drivers</option>
              ))}
            </select>
          </label>

          <label className="block text-xs text-neutral-400">
            Laps
            <select
              value={laps}
              onChange={(e) => onLaps(Number(e.target.value))}
              className="mt-1 w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100"
            >
              {[1, 2, 3, 5].map((n) => (
                <option key={n} value={n}>{n} {n === 1 ? 'Lap' : 'Laps'}</option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          disabled={connStatus !== 'open'}
          onClick={onCreate}
          className="w-full py-2.5 rounded bg-neutral-100 text-neutral-950 text-xs font-semibold uppercase tracking-wider hover:bg-white disabled:opacity-40"
        >
          Create CAR-XXXXXX Room
        </button>
      </div>

      <div className="rounded border border-neutral-800 bg-neutral-900 p-6 space-y-4">
        <div className="text-xs uppercase tracking-widest text-neutral-400">Guest Entry</div>
        <h2 className="text-xl font-serif">Join with Room Code</h2>

        <label className="block text-xs text-neutral-400">
          Room Code
          <input
            value={joinCode}
            onChange={(e) => onJoinCode(e.target.value.toUpperCase())}
            placeholder="CAR-XXXXXX"
            maxLength={10}
            className="mt-1 w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm font-mono uppercase tracking-widest text-neutral-100"
          />
        </label>

        <button
          type="button"
          disabled={connStatus !== 'open' || !joinCode.trim()}
          onClick={onJoin}
          className="w-full py-2.5 rounded border border-neutral-700 bg-neutral-950 text-neutral-100 text-xs font-semibold uppercase tracking-wider hover:bg-neutral-800 disabled:opacity-40"
        >
          Join Room
        </button>

        <div className="pt-4 border-t border-neutral-800 text-xs text-neutral-400 space-y-1">
          <div className="font-medium text-neutral-300">Fleet Readiness Snapshot ({fleetSummary.total} Vehicles)</div>
          <div>Multiplayer-benchmarked: {fleetSummary.multiplayerReady} (911 GT3 RS, Huracán STO, Rimac Nevera)</div>
          <div>Drive Ready (Educational approximation + Estimated handling physics): {fleetSummary.driveReady}</div>
        </div>
      </div>
    </div>
  );
}

interface RoomLobbyProps {
  room: RoomStateDTO;
  clientId: string | null;
  isHost: boolean;
  meReady: boolean;
  onSend: (obj: unknown) => void;
}

export function MultiplayerRoomLobby({ room, clientId, isHost, meReady, onSend }: RoomLobbyProps) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="rounded border border-neutral-800 bg-neutral-900 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800 pb-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-neutral-400">Private Room Lobby</div>
          <div className="mt-1 flex items-center gap-3">
            <span className="text-2xl font-mono tracking-widest text-neutral-100">{room.code}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(room.code);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-neutral-700 text-xs text-neutral-200 hover:bg-neutral-800"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-neutral-300">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-neutral-800 bg-neutral-950">
            <Users className="w-3.5 h-3.5" /> {room.players.length}/{room.maxPlayers} Drivers
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-neutral-800 bg-neutral-950">
            <Flag className="w-3.5 h-3.5" /> {room.laps} Laps
          </span>
        </div>
      </div>

      <div className="space-y-2">
        {room.players.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded border border-neutral-800 bg-neutral-950 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono text-neutral-500">#{p.slotIndex + 1}</span>
              <span className="font-medium text-neutral-100">{p.name}</span>
              {p.id === room.hostId && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-800 text-neutral-200">
                  <Crown className="w-3 h-3" /> Host
                </span>
              )}
              <span className="text-neutral-400">{p.make} {p.model}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={p.ready ? 'text-neutral-200' : 'text-neutral-500'}>
                {p.ready ? 'Ready' : 'Waiting'}
              </span>
              {isHost && p.id !== clientId && (
                <button
                  type="button"
                  onClick={() => onSend({ type: 'kick', targetId: p.id })}
                  className="px-2 py-1 rounded border border-neutral-800 text-neutral-400 hover:text-neutral-100"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSend({ type: 'set_ready', ready: !meReady })}
            className="px-4 py-2 rounded border border-neutral-700 text-xs font-medium text-neutral-100 hover:bg-neutral-800"
          >
            {meReady ? 'Unready' : 'Mark Ready'}
          </button>
          <button
            type="button"
            onClick={() => onSend({ type: 'leave_room' })}
            className="px-4 py-2 rounded border border-neutral-800 text-xs text-neutral-400 hover:text-neutral-100"
          >
            Leave Room
          </button>
        </div>
        {isHost && (
          <button
            type="button"
            disabled={room.players.length < 2}
            onClick={() => onSend({ type: 'start_race' })}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded bg-neutral-100 text-neutral-950 text-xs font-semibold uppercase tracking-wider hover:bg-white disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            {room.players.length < 2 ? 'Waiting for 2+ Drivers' : 'Start Race'}
          </button>
        )}
      </div>
    </div>
  );
}
