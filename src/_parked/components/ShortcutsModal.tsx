'use client';

import React from 'react';
import { useUIStore } from '../stores/uiStore';
import {
  X,
  Keyboard,
  Compass,
  Layers,
  Camera,
  Play,
  RotateCcw,
  Ruler,
  Eye,
  Sliders,
  Scissors,
  Zap,
} from 'lucide-react';

export function ShortcutsModal() {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useUIStore();

  if (!shortcutsModalOpen) return null;

  const SHORTCUT_GROUPS = [
    {
      category: 'General & Navigation',
      shortcuts: [
        { key: '⌘K / Ctrl+K', desc: 'Open Command Palette (search cars, tiers, tools)' },
        { key: 'Space', desc: 'Play / Pause dynamic longitudinal physics run' },
        { key: 'R / Hold Rev', desc: 'Free-rev engine to redline with acoustic harmonics' },
        { key: 'S', desc: 'Copy Metrology View Permalink to clipboard' },
        { key: 'Esc', desc: 'Exit Component Isolation or deselect active component' },
        { key: '?', desc: 'Toggle this Keyboard Shortcuts Cheatsheet' },
      ],
    },
    {
      category: '3D Camera Presets',
      shortcuts: [
        { key: '1', desc: 'Three-Quarter Dynamic Perspective' },
        { key: '2', desc: 'Direct Front Elevation' },
        { key: '3', desc: 'Direct Rear Elevation' },
        { key: '4', desc: 'Top Plan View (Aerodynamic Planform)' },
        { key: '5', desc: 'Left Side Profile' },
        { key: '6', desc: 'Right Side Profile' },
        { key: '7', desc: 'Underside Aerodynamic Floor & Venturi Tunnels' },
        { key: 'F', desc: 'Fit / Reset Camera to Default ISO Datum' },
        { key: 'O', desc: 'Toggle Orthographic CAD Projection (zero perspective)' },
      ],
    },
    {
      category: 'Metrology Tools & Overlays',
      shortcuts: [
        { key: 'M', desc: 'Toggle 3D Surface Caliper Measurement Tool' },
        { key: 'E', desc: 'Toggle Technical CAD Wireframe Edges' },
        { key: 'A', desc: 'Toggle 3D Engineering Callout Hotspot Pins' },
        { key: 'X', desc: 'Toggle Multi-Axial CAD Section Slicing Metrology HUD (X/Y/Z)' },
        { key: 'K', desc: 'Toggle Kinematic Closures & Aero Controls HUD (Doors, Bonnet, Wing, Steer)' },
        { key: 'U', desc: 'Toggle Engine Acoustics & Mechanical Closures Audio SFX Synthesizer' },
        { key: 'W', desc: 'Toggle Aerodynamic CFD Wind Tunnel Streamlines' },
        { key: 'T', desc: 'Toggle Thermal Heat Dissipation Map' },
        { key: 'P', desc: 'Toggle Torque Driveline Delivery Flow Path' },
        { key: 'C', desc: 'Toggle Coolant Fluid Circuit Flow Overlay' },
        { key: 'V', desc: 'Toggle 360° Cinematic Metrology Turntable Orbit Tour' },
        { key: 'G', desc: 'Inspect WebGL 2.0 & GPU Hardware Diagnostics' },
        { key: '[', desc: 'Toggle Left ADS-2026 Structure Breakdown Dock' },
        { key: ']', desc: 'Toggle Right Component Metrology Inspector Dock' },
        { key: 'Q', desc: 'Cycle Graphics Quality Tier (Ultra → High → Performance)' },
      ],
    },
    {
      category: 'Tabs & Dissection',
      shortcuts: [
        { key: 'L0 - L3', desc: 'Click Dissection Tiers: Real Motion, Cutaway, Explode, Mechanism' },
        { key: 'TI / BR', desc: 'Switch Theme: Titanium Lab (TI) vs Warm Bronze Atelier (BR)' },
        { key: 'Metric / US', desc: 'Toggle Units: Metric (km/h, kg, mm) vs Imperial (mph, lbs, in)' },
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in select-none font-mono text-[11px]">
      <div className="relative w-full max-w-2xl bg-surface border border-surface-border rounded-xl shadow-2xl flex flex-col overflow-hidden text-ivory">
        {/* Header */}
        <div className="p-4 border-b border-surface-border flex justify-between items-center bg-surface-elevated/60">
          <div className="flex items-center gap-2">
            <Keyboard size={15} className="text-titanium-bright" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-titanium">
              KEYBOARD SHORTCUTS CHEATSHEET
            </span>
          </div>

          <button
            onClick={() => setShortcutsModalOpen(false)}
            className="p-1 rounded text-ivory-dim hover:text-ivory hover:bg-surface-elevated transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[75vh] overflow-y-auto space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.category} className="space-y-2">
              <span className="text-[9px] uppercase tracking-widest text-titanium block font-bold border-b border-surface-border/40 pb-1">
                {group.category}
              </span>
              <div className="space-y-1.5">
                {group.shortcuts.map((s) => (
                  <div
                    key={s.key}
                    className="flex justify-between items-center py-1 px-2 rounded hover:bg-surface-elevated/50 transition-colors text-[10px]"
                  >
                    <span className="text-ivory-muted">{s.desc}</span>
                    <kbd className="bg-background border border-surface-border px-2 py-0.5 rounded text-[10px] text-titanium-bright font-mono font-bold shrink-0 ml-3">
                      {s.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-surface-border bg-surface-elevated/40 flex justify-between items-center text-[9px] text-ivory-dim">
          <span>PRESS ESC OR CLICK OUTSIDE TO DISMISS</span>
          <button
            onClick={() => setShortcutsModalOpen(false)}
            className="px-3 py-1 bg-titanium text-background font-bold uppercase tracking-wider rounded hover:bg-white transition-colors"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
