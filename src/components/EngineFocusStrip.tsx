'use client';

import React from 'react';
import { ENGINE_FOCUS_PRESETS } from '../scene/focusTargets';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';

const REFERENCE_SLUGS = new Set(['porsche-911-gt3-rs-992']);

interface EngineFocusStripProps {
  compact?: boolean;
}

/**
 * Six subsystem camera presets for the Porsche 911 GT3 RS Flat-6 reference engine.
 * Auto-reveals Moving mode when clicking internal views so translucent casings expose the mechanism.
 */
export function EngineFocusStrip({ compact = false }: EngineFocusStripProps) {
  const slug = useVehicleStore((s) => s.activeVehicleId ?? s.vehicleData?.id ?? '');
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const setDissectionLevel = useVehicleStore((s) => s.setDissectionLevel);
  const cameraPreset = useUIStore((s) => s.cameraPreset);
  const setCameraPreset = useUIStore((s) => s.setCameraPreset);

  if (!slug || !REFERENCE_SLUGS.has(slug)) return null;

  const selectView = (preset: (typeof ENGINE_FOCUS_PRESETS)[number]['preset']) => {
    const internalView =
      preset === 'engine_crankshaft' ||
      preset === 'engine_pistons' ||
      preset === 'engine_valvetrain';
    if (internalView && dissectionLevel < 4) {
      setDissectionLevel(4);
    } else if (!internalView && dissectionLevel === 0) {
      setDissectionLevel(1);
    }
    useVehicleStore.getState().selectPart(null);
    setCameraPreset(preset);
  };

  return (
    <div className={compact ? 'space-y-1.5 pt-2 border-t border-surface-border' : 'space-y-1.5 pt-1 border-t border-surface-border'}>
      <div className="flex items-center justify-between text-[11px] text-stone">
        <span>Flat-6 views</span>
        <span className="font-mono text-[10px]">Illustrative kinematics</span>
      </div>
      <div className={compact ? 'flex flex-wrap gap-1' : 'grid grid-cols-3 gap-1'}>
        {ENGINE_FOCUS_PRESETS.map((opt) => {
          const active = cameraPreset === opt.preset;
          return (
            <button
              key={opt.preset}
              onClick={() => selectView(opt.preset)}
              aria-pressed={active}
              className={`border px-2 py-0.5 text-[10px] transition-colors ${
                active
                  ? 'border-titanium bg-surface-elevated text-ivory font-medium'
                  : 'border-surface-border text-ivory-muted hover:text-ivory'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
