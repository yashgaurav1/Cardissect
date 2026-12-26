'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import benchmarkVehicle from '../data/vehicles/porsche-911-gt3-rs-992.json';
import {
  generateSectorTelemetryProfiles,
  TrackSectorProfile,
} from '../simulation/driverTelemetryDynamics';
import { Activity, Gauge, Sliders, Wind, Flame, Zap, Play, Pause, ChevronRight } from 'lucide-react';

export function DriverTelemetryHUD() {
  const [sectorProfile, setSectorProfile] = useState<TrackSectorProfile>('MONZA_T1_PARABOLICA');
  const [manualScrubberPct, setManualScrubberPct] = useState<number | null>(null);
  const [followPlayback, setFollowPlayback] = useState<boolean>(true);

  const { timelineT, isPlaying, togglePlay } = useSimulationStore();
  const { vehicleData } = useVehicleStore();
  const currentVehicle = vehicleData || (benchmarkVehicle as any);

  // Generate continuous multi-channel profile
  const { samples, summary } = useMemo(() => {
    return generateSectorTelemetryProfiles(sectorProfile);
  }, [sectorProfile]);

  // Determine active scrubber position (0 to 100%)
  const activeDistancePct = useMemo(() => {
    if (manualScrubberPct !== null) return manualScrubberPct;
    if (followPlayback) {
      // Loop timelineT (0 to 1) across sector distance
      return Number(((timelineT % 1.0) * 100).toFixed(1));
    }
    return 50.0;
  }, [manualScrubberPct, followPlayback, timelineT]);

  // Find active sample point closest to scrubber
  const activeSample = useMemo(() => {
    const idx = Math.min(
      samples.length - 1,
      Math.max(0, Math.round((activeDistancePct / 100) * (samples.length - 1)))
    );
    return samples[idx] || samples[0];
  }, [samples, activeDistancePct]);

  // SVG dimensions for multi-channel oscilloscopes
  const svgWidth = 540;
  const svgHeight = 280;
  const plotWidth = 470;
  const plotLeft = 45;

  // Generate SVG polyline path strings for each channel
  const pathSpeed = useMemo(() => {
    return samples
      .map((s, i) => {
        const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
        // Speed range 0 - 320 km/h -> Y from 85 down to 15
        const y = 85 - (s.speedKMH / 320) * 70;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  const pathThrottle = useMemo(() => {
    // Area polygon for throttle (green)
    const points = samples.map((s, i) => {
      const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
      const y = 85 - (s.throttlePct / 100) * 65;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `${plotLeft},85 ${points.join(' ')} ${plotLeft + plotWidth},85`;
  }, [samples]);

  const pathBrake = useMemo(() => {
    // Area polygon for brake pressure (red)
    const points = samples.map((s, i) => {
      const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
      const y = 85 - (s.brakeLinePressureBar / 180) * 65;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `${plotLeft},85 ${points.join(' ')} ${plotLeft + plotWidth},85`;
  }, [samples]);

  const pathSteering = useMemo(() => {
    return samples
      .map((s, i) => {
        const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
        // Steering -90° to +90° -> Y centered at 145 (range 110 to 180)
        const y = 145 - (s.steeringAngleDeg / 90) * 32;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  const pathLateralG = useMemo(() => {
    return samples
      .map((s, i) => {
        const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
        // Lat G 0 to 1.8G -> Y from 175 down to 115
        const y = 175 - (Math.abs(s.accelGy) / 1.8) * 55;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  const pathRPM = useMemo(() => {
    return samples
      .map((s, i) => {
        const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
        // RPM 2000 - 9000 -> Y from 265 down to 205
        const y = 265 - ((s.engineRPM - 2000) / 7000) * 55;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  const pathWingAngle = useMemo(() => {
    return samples
      .map((s, i) => {
        const x = plotLeft + (i / (samples.length - 1)) * plotWidth;
        // Wing Flap 0° - 38° -> Y from 265 down to 205
        const y = 265 - (s.activeWingDeg / 38) * 55;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  // Cursor X position on SVG
  const cursorX = plotLeft + (activeDistancePct / 100) * plotWidth;

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-3 font-mono select-none space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/60 pb-2">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-cyan-400 animate-pulse" />
          <div>
            <span className="text-[10px] text-titanium uppercase tracking-widest block font-bold">
              VIRTUAL DRIVER TELEMETRY STUDIO (ADS-2026 CH 45/50)
            </span>
            <span className="text-[8px] text-ivory-dim">
              Synchronized Multi-Channel MoTeC / Bosch Motorsport Telemetry: Speed, Pedal Overlap, Steering, Gx/Gy & Wing Pitch
            </span>
          </div>
        </div>

        {/* Playback & Follow Toggle */}
        <div className="flex items-center gap-1.5 text-[8px]">
          <button
            onClick={() => togglePlay()}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-surface border border-surface-border hover:bg-surface-elevated text-ivory transition-all"
            title="Toggle Continuous Sector Replay"
          >
            {isPlaying ? <Pause size={10} className="text-amber-400" /> : <Play size={10} className="text-emerald-400" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            onClick={() => {
              setFollowPlayback(!followPlayback);
              if (!followPlayback) setManualScrubberPct(null);
            }}
            className={`px-2 py-0.5 rounded border transition-all ${
              followPlayback && manualScrubberPct === null
                ? 'bg-titanium text-background font-bold border-titanium'
                : 'bg-surface text-ivory-dim border-surface-border'
            }`}
          >
            Follow Scrubber
          </button>
        </div>
      </div>

      {/* Sector Profile Selection Tabs */}
      <div className="flex items-center bg-surface border border-surface-border rounded p-0.5 text-[8.5px] flex-wrap gap-1">
        {[
          { id: 'MONZA_T1_PARABOLICA' as TrackSectorProfile, label: 'Monza T1 (Heavy Trail-Brk)' },
          { id: 'SPA_EAU_ROUGE' as TrackSectorProfile, label: 'Spa Eau Rouge (High-Speed)' },
          { id: 'NURBURGRING_HATZENBACH' as TrackSectorProfile, label: 'Nordschleife Hatzenbach' },
          { id: 'SILVERSTONE_COPSE' as TrackSectorProfile, label: 'Silverstone Copse' },
        ].map((sec) => (
          <button
            key={sec.id}
            onClick={() => {
              setSectorProfile(sec.id);
              setManualScrubberPct(null);
            }}
            className={`px-2 py-1 rounded transition-all text-center flex-1 ${
              sectorProfile === sec.id
                ? 'bg-titanium text-background font-bold shadow'
                : 'text-ivory-dim hover:text-ivory'
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* Interactive Telemetry Scrubber Bar */}
      <div className="bg-surface p-2 rounded border border-surface-border space-y-1">
        <div className="flex justify-between items-center text-[8.5px]">
          <span className="text-titanium uppercase font-bold flex items-center gap-1">
            <Gauge size={11} className="text-cyan-400" />
            Sector Distance Cursor
          </span>
          <span className="font-mono text-cyan-400 font-bold">
            {activeDistancePct.toFixed(1)}% ({activeSample.timeSec.toFixed(2)}s / {summary.sectorDurationSec}s)
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          step="0.5"
          value={activeDistancePct}
          onChange={(e) => {
            setManualScrubberPct(parseFloat(e.target.value));
            setFollowPlayback(false);
          }}
          className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-surface-border rounded-lg"
        />
        <div className="flex justify-between text-[7px] text-ivory-dim">
          <span>0% (Straight Entry)</span>
          <span>30% (Threshold Braking)</span>
          <span>55% (Trail-Braking Apex)</span>
          <span>80% (Exit WOT)</span>
          <span>100% (Straight)</span>
        </div>
      </div>

      {/* Multi-Channel Oscilloscope SVG Traces */}
      <div className="bg-black/60 p-2.5 rounded border border-surface-border/80 overflow-x-auto space-y-1">
        <div className="flex justify-between items-center text-[7.5px] text-ivory-dim pb-1 border-b border-white/10">
          <span>CH1: Speed (Cyan), Throttle (Green Area), Brake (Red Area)</span>
          <span>CH2: Steering Angle (Amber), Lat G (Purple)</span>
          <span>CH3: Engine RPM (White), PDK Gear, DRS Flap (Cyan)</span>
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full max-w-[540px] h-auto select-none font-mono text-[8px]"
        >
          {/* Background horizontal tier division lines */}
          <line x1={plotLeft} y1="90" x2={plotLeft + plotWidth} y2="90" stroke="#334155" strokeWidth="1" strokeDasharray="4,2" />
          <line x1={plotLeft} y1="180" x2={plotLeft + plotWidth} y2="180" stroke="#334155" strokeWidth="1" strokeDasharray="4,2" />

          {/* CHANNEL 1: SPEED & PEDALS (Y: 15 to 85) */}
          <g>
            {/* Grid references */}
            <text x="38" y="22" fill="#64748b" fontSize="6.5" textAnchor="end">300 km/h</text>
            <text x="38" y="55" fill="#64748b" fontSize="6.5" textAnchor="end">150 km/h</text>
            <text x="38" y="85" fill="#64748b" fontSize="6.5" textAnchor="end">0</text>

            {/* Throttle Area (Green) */}
            <polygon points={pathThrottle} fill="#10b981" fillOpacity="0.22" />

            {/* Brake Area (Red) */}
            <polygon points={pathBrake} fill="#ef4444" fillOpacity="0.32" />

            {/* Speed Line (Cyan) */}
            <polyline points={pathSpeed} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
            <text x={plotLeft + 6} y="22" fill="#38bdf8" fontSize="7" fontWeight="bold">CH1: SPEED & PEDALS</text>
          </g>

          {/* CHANNEL 2: STEERING & LATERAL G (Y: 105 to 175) */}
          <g>
            {/* Grid references */}
            <text x="38" y="118" fill="#64748b" fontSize="6.5" textAnchor="end">+1.5G</text>
            <text x="38" y="147" fill="#64748b" fontSize="6.5" textAnchor="end">0°</text>
            <text x="38" y="176" fill="#64748b" fontSize="6.5" textAnchor="end">-70°</text>

            {/* Steering Line (Amber) */}
            <polyline points={pathSteering} fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" />

            {/* Lateral G Line (Purple) */}
            <polyline points={pathLateralG} fill="none" stroke="#a855f7" strokeWidth="1.6" strokeDasharray="4,2" />
            <text x={plotLeft + 6} y="112" fill="#f59e0b" fontSize="7" fontWeight="bold">CH2: STEERING (AMBER) & LAT G (PURPLE)</text>
          </g>

          {/* CHANNEL 3: RPM, GEAR & DRS FLAP (Y: 195 to 265) */}
          <g>
            {/* Grid references */}
            <text x="38" y="210" fill="#64748b" fontSize="6.5" textAnchor="end">9k RPM</text>
            <text x="38" y="240" fill="#64748b" fontSize="6.5" textAnchor="end">5k</text>
            <text x="38" y="265" fill="#64748b" fontSize="6.5" textAnchor="end">Gear/Wing</text>

            {/* RPM Line (White) */}
            <polyline points={pathRPM} fill="none" stroke="#f8fafc" strokeWidth="1.5" strokeLinecap="round" />

            {/* Wing Flap Line (Cyan) */}
            <polyline points={pathWingAngle} fill="none" stroke="#06b6d4" strokeWidth="1.6" strokeDasharray="3,2" />
            <text x={plotLeft + 6} y="202" fill="#f8fafc" fontSize="7" fontWeight="bold">CH3: RPM (WHITE) & WING PITCH (CYAN)</text>
          </g>

          {/* DYNAMIC VERTICAL SCRUBBER CURSOR */}
          <line
            x1={cursorX}
            y1="10"
            x2={cursorX}
            y2="270"
            stroke="#f59e0b"
            strokeWidth="1.5"
            strokeDasharray="3,2"
          />
          <circle cx={cursorX} cy="10" r="3" fill="#f59e0b" />
          <circle cx={cursorX} cy="270" r="3" fill="#f59e0b" />
        </svg>
      </div>

      {/* Synchronized Telemetry Cursor Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[8.5px]">
        {/* Card 1: Speed & Gear */}
        <div className="bg-surface p-2 rounded border border-surface-border">
          <span className="text-ivory-dim text-[7.5px] block">Velocity & Gearbox</span>
          <div className="text-xs font-bold text-cyan-400">
            {activeSample.speedKMH} km/h (G{activeSample.gear})
          </div>
          <span className="text-[7.5px] text-ivory-dim">
            Engine: <span className="text-ivory font-bold">{activeSample.engineRPM} RPM</span>
          </span>
        </div>

        {/* Card 2: Throttle & Brake Overlap */}
        <div className="bg-surface p-2 rounded border border-surface-border">
          <span className="text-ivory-dim text-[7.5px] block">Pedal Inputs (Overlap)</span>
          <div className="text-xs font-bold flex items-center gap-1.5">
            <span className="text-emerald-400">{activeSample.throttlePct}% WOT</span>
            <span className="text-ivory-dim">/</span>
            <span className="text-rose-400">{activeSample.brakeLinePressureBar} bar</span>
          </div>
          <span className="text-[7.5px] text-ivory-dim">
            {activeSample.throttlePct > 0 && activeSample.brakeLinePressureBar > 0
              ? 'Trail-Braking Overlap Active'
              : activeSample.brakeLinePressureBar > 50
              ? 'Threshold Deceleration'
              : 'Full Acceleration'}
          </span>
        </div>

        {/* Card 3: Steering & Coupled Acceleration */}
        <div className="bg-surface p-2 rounded border border-surface-border">
          <span className="text-ivory-dim text-[7.5px] block">Steering & G-Forces</span>
          <div className="text-xs font-bold text-amber-400">
            {activeSample.steeringAngleDeg}° Wheel Lock
          </div>
          <span className="text-[7.5px] text-ivory-dim">
            Gx: <span className="text-ivory">{activeSample.accelGx}G</span> · Gy: <span className="text-purple-400">{activeSample.accelGy}G</span>
          </span>
        </div>

        {/* Card 4: Aero Flap & Friction Utilization */}
        <div className="bg-surface p-2 rounded border border-surface-border">
          <span className="text-ivory-dim text-[7.5px] block">Aero Flap & Traction</span>
          <div className="text-xs font-bold text-emerald-400">
            {activeSample.activeWingDeg}° ({activeSample.activeWingDeg === 0 ? 'DRS Active' : activeSample.activeWingDeg >= 30 ? 'Airbrake' : 'Track Downforce'})
          </div>
          <span className="text-[7.5px] text-ivory-dim">
            Friction Circle: <span className="text-cyan-400 font-bold">{activeSample.frictionCircleUtilPct}%</span>
          </span>
        </div>
      </div>

      {/* Sector Performance Summary & Telemetry Analytics */}
      <div className="bg-surface p-2.5 rounded border border-surface-border text-[8px] space-y-1.5">
        <div className="flex justify-between items-center text-titanium font-bold uppercase border-b border-surface-border/50 pb-1">
          <span>Track Sector Performance Analysis</span>
          <span className="text-cyan-400 font-mono">Trail-Braking Overlap: {summary.trailBrakingEfficiencyPct}%</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-ivory pt-0.5">
          <div>
            <span className="text-ivory-dim block">Entry Speed:</span>
            <span className="font-bold">{summary.entrySpeedKMH} km/h</span>
          </div>
          <div>
            <span className="text-ivory-dim block">Apex Minimum:</span>
            <span className="font-bold text-cyan-400">{summary.apexSpeedKMH} km/h</span>
          </div>
          <div>
            <span className="text-ivory-dim block">Exit Speed:</span>
            <span className="font-bold text-emerald-400">{summary.exitSpeedKMH} km/h</span>
          </div>
          <div>
            <span className="text-ivory-dim block">Peak Decel:</span>
            <span className="font-bold text-rose-400">{summary.peakBrakingG}G ({summary.peakBrakePressureBar} bar)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
