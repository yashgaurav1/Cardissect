'use client';

import React from 'react';
import { useUIStore } from '../stores/uiStore';
import { AeroDynamicsHUD } from './AeroDynamicsHUD';
import { ThermalDynamicsHUD } from './ThermalDynamicsHUD';
import { SuspensionMetrologyHUD } from './SuspensionMetrologyHUD';
import { PowertrainMetrologyHUD } from './PowertrainMetrologyHUD';
import { DriverTelemetryHUD } from './DriverTelemetryHUD';
import { AvionicsMetrologyHUD } from './AvionicsMetrologyHUD';
import { InteriorCoachworkHUD } from './InteriorCoachworkHUD';
import { Wind, Flame, Sliders, Zap, X, ChevronRight, Activity, Gauge, Cpu, User } from 'lucide-react';

export function WorkbenchTelemetryDrawer() {
  const {
    workbenchTelemetryTab,
    setWorkbenchTelemetryTab,
    activeOverlays,
    toggleOverlay,
  } = useUIStore();

  // If set to none but an overlay is explicitly active, default to that overlay's telemetry
  const effectiveTab =
    workbenchTelemetryTab !== 'none'
      ? workbenchTelemetryTab
      : activeOverlays.airflowParticles
      ? 'aero'
      : activeOverlays.thermalMap
      ? 'thermal'
      : activeOverlays.torquePath
      ? 'powertrain'
      : null;

  if (!effectiveTab) return null;

  return (
    <aside
      className="absolute top-14 right-3 z-30 w-80 sm:w-[480px] md:w-[560px] max-h-[85vh] flex flex-col bg-surface/95 backdrop-blur-xl border border-surface-border rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-right-3 select-none font-mono"
      aria-label="Metrology Workbench Telemetry Drawer"
    >
      {/* Drawer Header & Tab Selector */}
      <div className="p-2.5 border-b border-surface-border bg-surface-elevated/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <Activity size={13} className="text-titanium-bright animate-pulse" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-titanium hidden sm:inline">
            METROLOGY HUD
          </span>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center bg-surface border border-surface-border rounded-lg p-0.5 text-[9px] flex-wrap gap-0.5">
          <button
            onClick={() => {
              setWorkbenchTelemetryTab('aero');
              if (!activeOverlays.airflowParticles) toggleOverlay('airflowParticles');
            }}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'aero'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Aero CFD Dynamics Telemetry (W)"
          >
            <Wind size={11} className={effectiveTab === 'aero' ? 'text-background' : 'text-sky-400'} />
            <span>Aero</span>
          </button>

          <button
            onClick={() => {
              setWorkbenchTelemetryTab('thermal');
              if (!activeOverlays.thermalMap) toggleOverlay('thermalMap');
            }}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'thermal'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Thermal Heat Dissipation & Multi-Circuit Telemetry (T)"
          >
            <Flame size={11} className={effectiveTab === 'thermal' ? 'text-background' : 'text-amber-400'} />
            <span>Thermal</span>
          </button>

          <button
            onClick={() => setWorkbenchTelemetryTab('chassis')}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'chassis'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Chassis, Suspension & Tyre Kinematics Telemetry"
          >
            <Sliders size={11} className={effectiveTab === 'chassis' ? 'text-background' : 'text-emerald-400'} />
            <span>Chassis</span>
          </button>

          <button
            onClick={() => {
              setWorkbenchTelemetryTab('powertrain');
              if (!activeOverlays.torquePath) toggleOverlay('torquePath');
            }}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'powertrain'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Powertrain, Transmission & 800V HV Architecture Telemetry"
          >
            <Zap size={11} className={effectiveTab === 'powertrain' ? 'text-background' : 'text-amber-400'} />
            <span>Power</span>
          </button>

          <button
            onClick={() => setWorkbenchTelemetryTab('driver')}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'driver'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Virtual Driver Telemetry & MoTeC Data Acquisition"
          >
            <Gauge size={11} className={effectiveTab === 'driver' ? 'text-background' : 'text-purple-400'} />
            <span>Driver</span>
          </button>

          <button
            onClick={() => setWorkbenchTelemetryTab('avionics')}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'avionics'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Avionics, Bus Topology & 48V/12V Network Telemetry (ADS-2026 Ch. 70)"
          >
            <Cpu size={11} className={effectiveTab === 'avionics' ? 'text-background' : 'text-cyan-400'} />
            <span>Avionics</span>
          </button>

          <button
            onClick={() => setWorkbenchTelemetryTab('interior')}
            className={`flex items-center gap-1 px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
              effectiveTab === 'interior'
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'text-ivory-dim hover:text-ivory hover:bg-surface-elevated'
            }`}
            title="Cockpit Ergonomics, H-Point & 60G Crash Safety (ADS-2026 Ch. 80)"
          >
            <User size={11} className={effectiveTab === 'interior' ? 'text-background' : 'text-rose-400'} />
            <span>Cockpit</span>
          </button>
        </div>

        {/* Close Button */}
        <button
          onClick={() => setWorkbenchTelemetryTab('none')}
          className="p-1 rounded text-ivory-dim hover:text-ivory hover:bg-surface-elevated transition-colors shrink-0"
          title="Close Telemetry Drawer"
        >
          <X size={14} />
        </button>
      </div>

      {/* Drawer Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {effectiveTab === 'aero' && <AeroDynamicsHUD />}
        {effectiveTab === 'thermal' && <ThermalDynamicsHUD />}
        {effectiveTab === 'chassis' && <SuspensionMetrologyHUD />}
        {effectiveTab === 'powertrain' && <PowertrainMetrologyHUD />}
        {effectiveTab === 'driver' && <DriverTelemetryHUD />}
        {effectiveTab === 'avionics' && <AvionicsMetrologyHUD />}
        {effectiveTab === 'interior' && <InteriorCoachworkHUD />}
      </div>
    </aside>
  );
}
