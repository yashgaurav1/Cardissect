'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import {
  calculateAvionicsDynamics,
  AvionicsCalculationResult,
  AVIONICS_PRESETS,
  AVIONICS_CONSTANTS,
} from '../simulation/avionicsBusDynamics';
import { Cpu, Network, Zap, Activity, ShieldCheck, Layers, Gauge, Wifi } from 'lucide-react';

export function AvionicsMetrologyHUD() {
  const { telemetry } = useSimulationStore();

  const [avionicsView, setAvionicsView] = useState<'topology' | 'bus_dyno'>('topology');
  const [presetId, setPresetId] = useState<string>('track_telemetry');
  const [liveSync, setLiveSync] = useState<boolean>(true);
  const [manualRpm, setManualRpm] = useState<number>(8500);
  const [manualSpeedKmh, setManualSpeedKmh] = useState<number>(240);
  const [manualLatG, setManualLatG] = useState<number>(1.45);
  const [manualTelemetryStream, setManualTelemetryStream] = useState<boolean>(true);
  const [manualDiagSession, setManualDiagSession] = useState<boolean>(false);
  const [operatingProfile, setOperatingProfile] = useState<'track_telemetry' | 'launch_sync' | 'diagnostic_scan' | 'highway_cruise' | 'low_power_sleep'>('track_telemetry');

  const effectiveRpm = liveSync ? (telemetry.engineRPM || 0) : manualRpm;
  const effectiveSpeed = liveSync ? (telemetry.speedKMH || 0) : manualSpeedKmh;
  const effectiveLatG = liveSync ? Math.abs(telemetry.lateralG || 0) : manualLatG;

  const avionicsData: AvionicsCalculationResult = useMemo(() => {
    return calculateAvionicsDynamics({
      engineRPM: effectiveRpm,
      vehicleSpeedKmh: effectiveSpeed,
      lateralG: effectiveLatG,
      telemetryStreamActive: liveSync ? (effectiveSpeed > 10) : manualTelemetryStream,
      diagnosticSessionActive: liveSync ? false : manualDiagSession,
      operatingProfile,
    });
  }, [effectiveRpm, effectiveSpeed, effectiveLatG, liveSync, manualTelemetryStream, manualDiagSession, operatingProfile]);

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-4 font-mono select-none space-y-4">
      {/* Studio Header & Controls */}
      <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-cyan-400" />
            <div>
              <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                ELECTRICAL & AVIONICS DOMAIN NETWORK METROLOGY STUDIO
              </span>
              <span className="text-[8px] text-ivory-dim">
                Zonal Controller Topology, Multi-Protocol Multiplexing (Ethernet/CAN-FD/FlexRay) & 48V/12V PDU (ADS-2026 Ch. 70)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Switcher */}
            <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8.5px]">
              <button
                onClick={() => setAvionicsView('topology')}
                className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                  avionicsView === 'topology'
                    ? 'bg-titanium text-background font-bold shadow'
                    : 'text-ivory-dim hover:text-ivory'
                }`}
              >
                CAD Zonal Topology Schematic
              </button>
              <button
                onClick={() => setAvionicsView('bus_dyno')}
                className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                  avionicsView === 'bus_dyno'
                    ? 'bg-titanium text-background font-bold shadow'
                    : 'text-ivory-dim hover:text-ivory'
                }`}
              >
                Throughput & Latency Dyno Plot
              </button>
            </div>

            {/* Live Telemetry Toggle */}
            <button
              onClick={() => setLiveSync(!liveSync)}
              className={`px-2 py-0.5 text-[8px] rounded border transition-all uppercase tracking-wider ${
                liveSync
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 font-bold'
                  : 'bg-surface-elevated text-ivory-dim border-surface-border hover:text-ivory'
              }`}
            >
              {liveSync ? '● Live Bus Telemetry' : '○ Manual Test Rig'}
            </button>
          </div>
        </div>

        {/* 5 Curated Motorsport Presets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[8px] text-ivory-dim uppercase tracking-wider mr-1">Load Presets:</span>
          {AVIONICS_PRESETS.map((p) => {
            const isSelected = presetId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setLiveSync(false);
                  setManualRpm(p.state.engineRPM);
                  setManualSpeedKmh(p.state.vehicleSpeedKmh);
                  setManualLatG(p.state.lateralG);
                  setManualTelemetryStream(p.state.telemetryStreamActive);
                  setManualDiagSession(p.state.diagnosticSessionActive);
                  setOperatingProfile(p.state.operatingProfile);
                }}
                className={`px-2 py-0.5 text-[8px] rounded border transition-all ${
                  isSelected
                    ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 font-bold shadow-sm'
                    : 'bg-surface-elevated text-ivory-dim border-surface-border hover:border-ivory-dim/40 hover:text-ivory'
                }`}
                title={p.description}
              >
                {p.name.split('(')[0].trim()}
              </button>
            );
          })}
        </div>

        {/* Manual Sliders when not in live sync */}
        {!liveSync && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-1 text-[8px] border-t border-surface-border/40">
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Engine Speed:</span>
                <span className="text-cyan-400 font-mono font-bold">{manualRpm} RPM</span>
              </div>
              <input
                type="range"
                min="0"
                max="9000"
                step="100"
                value={manualRpm}
                onChange={(e) => setManualRpm(parseInt(e.target.value))}
                className="w-full accent-cyan-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Vehicle Speed:</span>
                <span className="text-amber-400 font-mono font-bold">{manualSpeedKmh} km/h</span>
              </div>
              <input
                type="range"
                min="0"
                max="320"
                step="5"
                value={manualSpeedKmh}
                onChange={(e) => setManualSpeedKmh(parseInt(e.target.value))}
                className="w-full accent-amber-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Lateral G-Force:</span>
                <span className="text-emerald-400 font-mono font-bold">{manualLatG.toFixed(2)} G</span>
              </div>
              <input
                type="range"
                min="0"
                max="1.8"
                step="0.05"
                value={manualLatG}
                onChange={(e) => setManualLatG(parseFloat(e.target.value))}
                className="w-full accent-emerald-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>100Hz Telemetry Stream:</span>
                <span className="text-cyan-400 font-mono font-bold">{manualTelemetryStream ? 'ACTIVE' : 'IDLE'}</span>
              </div>
              <button
                onClick={() => setManualTelemetryStream(!manualTelemetryStream)}
                className={`w-full py-0.5 text-[7.5px] rounded border ${manualTelemetryStream ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400' : 'bg-surface-elevated text-ivory-dim'}`}
              >
                Toggle Telemetry Stream
              </button>
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>DoIP Diagnostic Session:</span>
                <span className="text-rose-400 font-mono font-bold">{manualDiagSession ? 'ACTIVE' : 'IDLE'}</span>
              </div>
              <button
                onClick={() => setManualDiagSession(!manualDiagSession)}
                className={`w-full py-0.5 text-[7.5px] rounded border ${manualDiagSession ? 'bg-rose-500/20 text-rose-300 border-rose-400' : 'bg-surface-elevated text-ivory-dim'}`}
              >
                Toggle UDS ISO 14229 Dump
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View 1: CAD Zonal Topology Schematic */}
      {avionicsView === 'topology' && (
        <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
          <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
            <span className="text-titanium font-bold uppercase tracking-wider">
              2D CAD Zonal Avionics Architecture & Multi-Domain Gateway Routing
            </span>
            <span className="text-ivory-dim font-mono">
              Backbone: <span className="text-cyan-400 font-bold">1 Gbps Ethernet</span> • Throughput: <span className="text-amber-400 font-bold">{avionicsData.totalNetworkThroughputMbps} Mbps</span> • Latency: <span className="text-emerald-400 font-bold">{avionicsData.averageBusLatencyMs} ms</span>
            </span>
          </div>

          <div className="relative w-full h-[320px] bg-background/80 rounded border border-surface-border/60 overflow-hidden flex items-center justify-center">
            <svg viewBox="0 0 800 320" className="w-full h-full">
              <defs>
                <pattern id="avionicsGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="20" y2="0" stroke="#27272a" strokeWidth="0.5" />
                  <line x1="0" y1="0" x2="0" y2="20" stroke="#27272a" strokeWidth="0.5" />
                </pattern>
                <linearGradient id="busGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="50%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>

              <rect width="800" height="320" fill="url(#avionicsGrid)" />

              {/* Vehicle Silhouette Outline */}
              <path
                d="M 60 220 Q 90 200 130 190 L 250 180 Q 320 120 440 120 L 560 130 Q 660 170 720 195 L 745 220 Z"
                fill="none"
                stroke="#27272a"
                strokeWidth="2"
                strokeDasharray="6 4"
              />

              {/* Central 1Gbps Gigabit Ethernet Backbone Bus Line */}
              <line x1="160" y1="170" x2="640" y2="170" stroke="url(#busGrad)" strokeWidth="6" strokeLinecap="round" />
              <line x1="160" y1="170" x2="640" y2="170" stroke="#f5f5f4" strokeWidth="1.5" strokeDasharray="8 6" />
              <text x="400" y="162" fill="#06b6d4" fontSize="7.5" textAnchor="middle" fontWeight="bold">
                1000BASE-T1 GIGABIT ETHERNET BACKBONE ({avionicsData.totalNetworkThroughputMbps} Mbps)
              </text>

              {/* Node 1: Central Compute Gateway (CCG-01) - Mid Chassis */}
              <g transform="translate(400, 170)">
                <circle cx="0" cy="0" r="28" fill="#18181b" stroke="#06b6d4" strokeWidth="2.5" />
                <rect x="-18" y="-18" width="36" height="36" rx="4" fill="#27272a" stroke="#06b6d4" strokeWidth="1" />
                <text x="0" y="-3" fill="#f5f5f4" fontSize="7" textAnchor="middle" fontWeight="bold">CCG-01</text>
                <text x="0" y="8" fill="#06b6d4" fontSize="6" textAnchor="middle">GATEWAY</text>

                {/* Status Box */}
                <rect x="-60" y="34" width="120" height="38" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x="-54" y="46" fill="#06b6d4" fontSize="7" fontWeight="bold">CENTRAL GATEWAY</text>
                <text x="-54" y="56" fill="#a1a1aa" fontSize="6.5">Load: {avionicsData.domainControllers[0].powerConsumptionWatts}W • {avionicsData.domainControllers[0].temperatureC}°C</text>
                <text x="-54" y="66" fill="#34d399" fontSize="6.5">Cortex-A78AE + Dual R52</text>
              </g>

              {/* Node 2: Powertrain Domain Controller (PDC-02) - Rear Engine Bay */}
              <g transform="translate(640, 170)">
                <line x1="0" y1="0" x2="0" y2="-55" stroke="#f59e0b" strokeWidth="3" />
                <circle cx="0" cy="-55" r="22" fill="#18181b" stroke="#f59e0b" strokeWidth="2" />
                <text x="0" y="-58" fill="#f5f5f4" fontSize="6.5" textAnchor="middle" fontWeight="bold">PDC-02</text>
                <text x="0" y="-48" fill="#f59e0b" fontSize="5.5" textAnchor="middle">ENGINE/PDK</text>

                <rect x="-55" y="-105" width="110" height="34" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x="-48" y="-94" fill="#f59e0b" fontSize="6.5" fontWeight="bold">POWERTRAIN DOMAIN</text>
                <text x="-48" y="-84" fill="#a1a1aa" fontSize="6">AURIX TC397 • {avionicsData.domainControllers[1].temperatureC}°C</text>
                <text x="-48" y="-74" fill="#67e8f9" fontSize="6">Transmit: {avionicsData.domainControllers[1].messageTransmitRateHz} Hz</text>
              </g>

              {/* Node 3: Chassis Control Unit (CCU-03) - Front Axle */}
              <g transform="translate(160, 170)">
                <line x1="0" y1="0" x2="0" y2="-55" stroke="#10b981" strokeWidth="3" />
                <circle cx="0" cy="-55" r="22" fill="#18181b" stroke="#10b981" strokeWidth="2" />
                <text x="0" y="-58" fill="#f5f5f4" fontSize="6.5" textAnchor="middle" fontWeight="bold">CCU-03</text>
                <text x="0" y="-48" fill="#10b981" fontSize="5.5" textAnchor="middle">PASM / 4WS</text>

                <rect x="-55" y="-105" width="110" height="34" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x="-48" y="-94" fill="#10b981" fontSize="6.5" fontWeight="bold">CHASSIS & DYNAMICS</text>
                <text x="-48" y="-84" fill="#a1a1aa" fontSize="6">FlexRay 10M • Latency: 1.0ms</text>
                <text x="-48" y="-74" fill="#fde68a" fontSize="6">Active Aero & Dampers</text>
              </g>

              {/* Node 4: Cockpit Infotainment Domain (CID-04) - Dashboard */}
              <g transform="translate(280, 170)">
                <line x1="0" y1="0" x2="0" y2="55" stroke="#8b5cf6" strokeWidth="2.5" />
                <circle cx="0" cy="55" r="20" fill="#18181b" stroke="#8b5cf6" strokeWidth="1.5" />
                <text x="0" y="52" fill="#f5f5f4" fontSize="6" textAnchor="middle" fontWeight="bold">CID-04</text>
                <text x="0" y="62" fill="#8b5cf6" fontSize="5.5" textAnchor="middle">CLUSTER</text>

                <rect x="-50" y="82" width="100" height="28" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x="-44" y="93" fill="#a78bfa" fontSize="6.5" fontWeight="bold">DIGITAL COCKPIT</text>
                <text x="-44" y="103" fill="#a1a1aa" fontSize="6">60fps Cluster • 80W</text>
              </g>

              {/* Node 5: Smart Solid-State PDU (PDU-05) - Front Bulkhead */}
              <g transform="translate(520, 170)">
                <line x1="0" y1="0" x2="0" y2="55" stroke="#ec4899" strokeWidth="2.5" />
                <circle cx="0" cy="55" r="20" fill="#18181b" stroke="#ec4899" strokeWidth="1.5" />
                <text x="0" y="52" fill="#f5f5f4" fontSize="6" textAnchor="middle" fontWeight="bold">PDU-05</text>
                <text x="0" y="62" fill="#ec4899" fontSize="5.5" textAnchor="middle">48V/12V</text>

                <rect x="-50" y="82" width="100" height="28" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x="-44" y="93" fill="#f472b6" fontSize="6.5" fontWeight="bold">SMART PDU / DC-DC</text>
                <text x="-44" y="103" fill="#a1a1aa" fontSize="6">{avionicsData.dcDcConverterEfficiencyPct}% Eff • {avionicsData.auxiliary48VRailVoltageV}V</text>
              </g>

              {/* Watermark Label */}
              <text x="785" y="305" fill="#3f3f46" fontSize="7" textAnchor="end">
                ADS-2026 CH. 70 · PORSCHE 992 GT3 RS ZONAL AVIONICS ARCHITECTURE
              </text>
            </svg>
          </div>
        </div>
      )}

      {/* View 2: Throughput & Latency Dyno Plot */}
      {avionicsView === 'bus_dyno' && (
        <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
          <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
            <span className="text-titanium font-bold uppercase tracking-wider">
              Network Throughput vs Frame Latency & Signal-to-Noise Ratio (SNR) Dyno
            </span>
            <span className="text-ivory-dim font-mono">
              Peak Bus Load: <span className="text-amber-400 font-bold">{avionicsData.peakBusUtilizationPct}%</span> • Status: <span className="text-emerald-400 font-bold">{avionicsData.pduSolidStateFuseStatus}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {/* Dyno SVG (3 Cols) */}
            <div className="md:col-span-3 relative h-[280px] bg-background/80 rounded border border-surface-border/60 overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 540 280" className="w-full h-full">
                <defs>
                  <pattern id="avionicsDynoGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                    <line x1="0" y1="0" x2="25" y2="0" stroke="#27272a" strokeWidth="0.5" />
                    <line x1="0" y1="0" x2="0" y2="25" stroke="#27272a" strokeWidth="0.5" />
                  </pattern>
                </defs>

                <rect width="540" height="280" fill="url(#avionicsDynoGrid)" />

                {/* Axes */}
                <line x1="60" y1="240" x2="500" y2="240" stroke="#525252" strokeWidth="1.5" />
                <line x1="60" y1="240" x2="60" y2="30" stroke="#525252" strokeWidth="1.5" />

                {/* X-Axis Ticks (Bus Load 0% to 100%) */}
                {[0, 20, 40, 60, 80, 100].map((ld) => {
                  const px = 60 + (ld / 100) * 440;
                  return (
                    <g key={ld}>
                      <line x1={px} y1="240" x2={px} y2="245" stroke="#737373" strokeWidth="1" />
                      <text x={px} y="255" fill="#737373" fontSize="7.5" textAnchor="middle">
                        {ld}%
                      </text>
                    </g>
                  );
                })}
                <text x="280" y="270" fill="#737373" fontSize="8" textAnchor="middle">
                  NETWORK BUS UTILIZATION LOAD (%)
                </text>

                {/* 1. Throughput Curve (Cyan) */}
                <path
                  d={avionicsData.dynoSweep.reduce((acc, pt, idx) => {
                    const px = 60 + (pt.busLoadPct / 100) * 440;
                    const py = 240 - (pt.throughputKbps / 1200000) * 190;
                    return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                  }, '')}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                />

                {/* 2. Latency Curve (Rose Exponential) */}
                <path
                  d={avionicsData.dynoSweep.reduce((acc, pt, idx) => {
                    const px = 60 + (pt.busLoadPct / 100) * 440;
                    const py = 240 - (pt.frameLatencyMs / 7.0) * 190;
                    return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                  }, '')}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />

                {/* 3. Signal-to-Noise Ratio (SNR dB) Curve (Emerald) */}
                <path
                  d={avionicsData.dynoSweep.reduce((acc, pt, idx) => {
                    const px = 60 + (pt.busLoadPct / 100) * 440;
                    const py = 240 - ((pt.signalToNoiseRatioDb - 15) / 40) * 190;
                    return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                  }, '')}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="1.5"
                />

                {/* Operating Point Crosshair */}
                {(() => {
                  const curLoad = Math.min(100, Math.max(5, avionicsData.peakBusUtilizationPct));
                  const curX = 60 + (curLoad / 100) * 440;
                  const curThroughputY = 240 - ((curLoad / 100) * 190);

                  return (
                    <g>
                      <line x1={curX} y1="35" x2={curX} y2="240" stroke="#06b6d4" strokeWidth="1" strokeDasharray="2 2" />
                      <circle cx={curX} cy={curThroughputY} r="5" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
                      
                      <g transform={`translate(${Math.min(360, Math.max(70, curX - 70))}, 40)`}>
                        <rect x="0" y="0" width="140" height="34" rx="3" fill="#18181b" stroke="#06b6d4" strokeWidth="1" opacity="0.95" />
                        <text x="8" y="12" fill="#fde68a" fontSize="7.5" fontWeight="bold">
                          Load: {curLoad.toFixed(1)}% • {avionicsData.totalNetworkThroughputMbps} Mbps
                        </text>
                        <text x="8" y="24" fill="#67e8f9" fontSize="7">
                          Latency: {avionicsData.averageBusLatencyMs} ms • Fuse: {avionicsData.pduSolidStateFuseStatus}
                        </text>
                      </g>
                    </g>
                  );
                })()}

                {/* Legend */}
                <g transform="translate(75, 45)">
                  <line x1="0" y1="0" x2="16" y2="0" stroke="#06b6d4" strokeWidth="2.5" />
                  <text x="22" y="3" fill="#06b6d4" fontSize="7">Throughput (Mbps)</text>
                  
                  <line x1="0" y1="12" x2="16" y2="12" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 2" />
                  <text x="22" y="15" fill="#ef4444" fontSize="7">Queue Latency (ms)</text>

                  <line x1="0" y1="24" x2="16" y2="24" stroke="#10b981" strokeWidth="1.5" />
                  <text x="22" y="27" fill="#10b981" fontSize="7">Signal Margin (SNR dB)</text>
                </g>
              </svg>
            </div>

            {/* Side Metrics Table */}
            <div className="space-y-2 text-[8.5px]">
              <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                Multi-Bus Utilization
              </span>
              {avionicsData.busChannels.map((b, i) => (
                <div key={i} className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                  <div className="flex justify-between">
                    <span className="text-ivory font-bold">{b.name.split('(')[0].trim()}</span>
                    <span className="font-mono text-cyan-400 font-bold">{b.busUtilizationPct}%</span>
                  </div>
                  <div className="w-full h-1 bg-surface-border rounded overflow-hidden">
                    <div
                      className={`h-full ${b.busUtilizationPct > 80 ? 'bg-rose-500' : b.busUtilizationPct > 50 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${Math.min(100, b.busUtilizationPct)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[7px] text-ivory-dim">
                    <span>{b.activePayloadKbps} kbps</span>
                    <span>{b.frameLatencyMs} ms latency</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3 Analytical Metrology Telemetry Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
        {/* Panel 1: Zonal Architecture & Wiring Harness Physics */}
        <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
          <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
            Zonal Harness Mass & Packaging
          </span>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Zonal Harness Run Length:</span>
            <span className="font-mono text-emerald-400 font-bold">{avionicsData.zonalHarnessLengthM} m (-{avionicsData.harnessLengthReductionPct}%)</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Conventional Run Length:</span>
            <span className="font-mono text-ivory-dim">{avionicsData.conventionalHarnessLengthM} m</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Copper Conductor Mass:</span>
            <span className="font-mono text-titanium font-bold">{avionicsData.harnessCopperMassKg} kg</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Net Mass Saved:</span>
            <span className="font-mono text-cyan-400 font-bold">-{avionicsData.harnessMassSavingKg} kg</span>
          </div>
          <div className="flex justify-between py-0.5">
            <span className="text-ivory-dim">Signal Propagation Delay:</span>
            <span className="font-mono text-amber-400 font-bold">{avionicsData.signalPropagationDelayNs} ns</span>
          </div>
        </div>

        {/* Panel 2: Multi-Protocol Network Performance */}
        <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
          <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
            Multi-Protocol Bus Performance
          </span>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Total Data Throughput:</span>
            <span className="font-mono text-cyan-400 font-bold">{avionicsData.totalNetworkThroughputMbps} Mbps</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Mean Frame Latency:</span>
            <span className="font-mono text-emerald-400 font-bold">{avionicsData.averageBusLatencyMs} ms</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Peak Bus Load:</span>
            <span className="font-mono text-amber-400 font-bold">{avionicsData.peakBusUtilizationPct}%</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Ethernet Physical Layer:</span>
            <span className="font-mono text-ivory font-bold">1000BASE-T1 Single-Pair</span>
          </div>
          <div className="flex justify-between py-0.5">
            <span className="text-ivory-dim">Deterministic Bus Protocol:</span>
            <span className="font-mono text-purple-400 font-bold">FlexRay 10M Dual-Channel</span>
          </div>
        </div>

        {/* Panel 3: Power Distribution Unit & 48V/12V DC-DC Converter */}
        <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
          <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
            48V/12V Solid-State PDU
          </span>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">12V LiFePO4 Main Battery:</span>
            <span className="font-mono text-emerald-400 font-bold">{avionicsData.mainBatteryVoltageV} V</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">48V Auxiliary Actuator Rail:</span>
            <span className="font-mono text-cyan-400 font-bold">{avionicsData.auxiliary48VRailVoltageV} V</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">DC-DC Buck/Boost Efficiency:</span>
            <span className="font-mono text-amber-400 font-bold">{avionicsData.dcDcConverterEfficiencyPct}%</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Total Computing Power:</span>
            <span className="font-mono text-titanium font-bold">{avionicsData.totalComputePowerWatts} W</span>
          </div>
          <div className="flex justify-between py-0.5">
            <span className="text-ivory-dim">Parasitic Sleep Quiescent:</span>
            <span className="font-mono text-sky-400 font-bold">{avionicsData.totalQuiescentCurrentMa} mA</span>
          </div>
        </div>
      </div>
    </div>
  );
}
