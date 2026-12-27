'use client';

import React, { useState } from 'react';
import { Check, Copy, Crown, Flag, Play, Users } from 'lucide-react';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import type { Silhouette } from '../../vehicles/fleet/silhouette';
import { CarSilhouette } from '../CarSilhouette';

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
  silhouettesBySlug: Record<string, Silhouette>;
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
  silhouettesBySlug,
  fleetSummary,
  onDriverName,
  onSelectedSlug,
  onMaxPlayers,
  onLaps,
  onJoinCode,
  onCreate,
  onJoin,
}: LobbyFormsProps) {
  const selectedCfg = vehicleConfigs.find((v) => v.slug === selectedSlug) ?? vehicleConfigs[0];
  const selectedSil = silhouettesBySlug[selectedSlug];

  return (
    <div className="space-y-6">
      {/* Selected Vehicle Paddock Preview */}
      {selectedCfg && selectedSil && (
        <div className="border border-surface-border bg-surface p-5 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="md:col-span-1">
            <CarSilhouette s={selectedSil} label={`${selectedCfg.make} ${selectedCfg.model}`} />
          </div>
          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-stone">Selected Paddock Entry</div>
              <div className="mt-1 font-serif text-2xl text-ivory">
                {selectedCfg.make} <em className="italic">{selectedCfg.model}</em>
              </div>
              <div className="mt-1 font-mono text-xs text-ivory-muted">
                {selectedCfg.year ?? '—'} · {selectedCfg.powertrain} · {selectedCfg.drivetrain} · {selectedCfg.peakPowerKW} kW · {selectedCfg.massKG} kg
              </div>
            </div>
            <div className="border border-surface-border bg-background px-3 py-1.5 font-mono text-[11px] text-stone">
              {selectedCfg.slug === 'porsche-911-gt3-rs-992' ? 'Stand-in GLB · Benchmarked' : 'Illustrative · Estimated handling'}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-surface-border border border-surface-border">
        <div className="bg-surface p-6 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-stone">Host Session</div>
          <h2 className="text-2xl font-serif text-ivory">Create Private Room</h2>

          <label className="block text-xs text-ivory-muted">
            Driver Name
            <input
              value={driverName}
              onChange={(e) => onDriverName(e.target.value)}
              maxLength={24}
              className="mt-1 w-full border border-surface-border bg-background px-3 py-2 text-sm text-ivory outline-none focus:border-ivory"
            />
          </label>

          <label className="block text-xs text-ivory-muted">
            Vehicle
            <select
              value={selectedSlug}
              onChange={(e) => onSelectedSlug(e.target.value)}
              className="mt-1 w-full border border-surface-border bg-background px-3 py-2 text-sm text-ivory outline-none focus:border-ivory cursor-pointer"
            >
              {vehicleConfigs.map((v) => (
                <option key={v.slug} value={v.slug}>
                  {v.make} {v.model} ({v.year ?? '—'}) · {v.peakPowerKW} kW
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-ivory-muted">
              Max Drivers (2–8)
              <select
                value={maxPlayers}
                onChange={(e) => onMaxPlayers(Number(e.target.value))}
                className="mt-1 w-full border border-surface-border bg-background px-3 py-2 text-sm text-ivory cursor-pointer"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>{n} Drivers</option>
                ))}
              </select>
            </label>

            <label className="block text-xs text-ivory-muted">
              Laps
              <select
                value={laps}
                onChange={(e) => onLaps(Number(e.target.value))}
                className="mt-1 w-full border border-surface-border bg-background px-3 py-2 text-sm text-ivory cursor-pointer"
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
            className="w-full py-2.5 bg-ivory text-background text-xs font-semibold uppercase tracking-wider hover:bg-white disabled:opacity-40 transition-colors"
          >
            Create CAR-XXXXXX Room
          </button>
        </div>

        <div className="bg-surface p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="font-mono text-[11px] uppercase tracking-widest text-stone">Guest Entry</div>
            <h2 className="text-2xl font-serif text-ivory">Join with Room Code</h2>

            <label className="block text-xs text-ivory-muted">
              Room Code
              <input
                value={joinCode}
                onChange={(e) => onJoinCode(e.target.value.toUpperCase())}
                placeholder="CAR-XXXXXX"
                maxLength={10}
                className="mt-1 w-full border border-surface-border bg-background px-3 py-2 text-sm font-mono uppercase tracking-widest text-ivory outline-none focus:border-ivory"
              />
            </label>

            <button
              type="button"
              disabled={connStatus !== 'open' || !joinCode.trim()}
              onClick={onJoin}
              className="w-full py-2.5 border border-titanium bg-surface-elevated text-ivory text-xs font-semibold uppercase tracking-wider hover:border-ivory disabled:opacity-40 transition-colors"
            >
              Join Room
            </button>
          </div>

          <div className="pt-4 border-t border-surface-border text-xs text-ivory-muted space-y-1">
            <div className="font-medium text-ivory">Fleet Readiness ({fleetSummary.total} Vehicles)</div>
            <div>Benchmarked multiplayer trio: {fleetSummary.multiplayerReady} (911 GT3 RS, Huracán STO, Rimac Nevera)</div>
            <div>Drive-ready educational approximations: {fleetSummary.driveReady}</div>
          </div>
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
  silhouettesBySlug: Record<string, Silhouette>;
  onSend: (obj: unknown) => void;
}

export function MultiplayerRoomLobby({ room, clientId, isHost, meReady, silhouettesBySlug, onSend }: RoomLobbyProps) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="border border-surface-border bg-surface p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-border pb-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-stone">Private Paddock · Starting Grid</div>
          <div className="mt-1 flex items-center gap-3">
            <span className="text-2xl sm:text-3xl font-mono tracking-widest text-ivory">{room.code}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(room.code);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-surface-border bg-background text-xs text-ivory-muted hover:text-ivory"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs text-ivory-muted">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-surface-border bg-background">
            <Users className="w-3.5 h-3.5" /> {room.players.length}/{room.maxPlayers} Drivers
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-surface-border bg-background">
            <Flag className="w-3.5 h-3.5" /> {room.laps} Laps
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {room.players.map((p) => {
          const sil = silhouettesBySlug[p.vehicleId];
          return (
            <div key={p.id} className="border border-surface-border bg-background p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-stone">P{p.slotIndex + 1}</span>
                  <span className="font-medium text-ivory">{p.name}</span>
                  {p.id === room.hostId && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-titanium bg-surface text-[10px] text-ivory">
                      <Crown className="w-3 h-3" /> Host
                    </span>
                  )}
                </div>
                <span className={`font-mono text-[11px] ${p.ready ? 'text-ivory' : 'text-stone'}`}>
                  {p.ready ? 'Ready' : 'Waiting'}
                </span>
              </div>
              {sil && <CarSilhouette s={sil} label={`${p.make} ${p.model}`} />}
              <div className="flex items-center justify-between text-xs text-ivory-muted pt-1">
                <span className="font-serif italic text-base text-ivory">{p.make} {p.model}</span>
                {isHost && p.id !== clientId && (
                  <button
                    type="button"
                    onClick={() => onSend({ type: 'kick', targetId: p.id })}
                    className="px-2 py-0.5 border border-surface-border text-stone hover:text-ivory"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-surface-border">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSend({ type: 'set_ready', ready: !meReady })}
            className="px-4 py-2 border border-surface-border bg-background text-xs font-medium text-ivory hover:border-titanium"
          >
            {meReady ? 'Unready' : 'Mark Ready'}
          </button>
          <button
            type="button"
            onClick={() => onSend({ type: 'leave_room' })}
            className="px-4 py-2 border border-surface-border text-xs text-stone hover:text-ivory"
          >
            Leave Room
          </button>
        </div>
        {isHost && (
          <button
            type="button"
            disabled={room.players.length < 2}
            onClick={() => onSend({ type: 'start_race' })}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-ivory text-background text-xs font-semibold uppercase tracking-wider hover:bg-white disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            {room.players.length < 2 ? 'Waiting for 2+ Drivers' : 'Start Race'}
          </button>
        )}
      </div>
    </div>
  );
}
