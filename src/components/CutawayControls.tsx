'use client';

import React from 'react';
import { RotateCcw, Scissors, Play, Pause } from 'lucide-react';
import { useVehicleStore, type SectionAxis } from '../stores/vehicleStore';

const AXIS_OPTIONS: { axis: SectionAxis; label: string; min: number; max: number }[] = [
  { axis: 'x', label: 'Length', min: -1.1, max: 1.1 },
  { axis: 'z', label: 'Across', min: -2.4, max: 2.4 },
  { axis: 'y', label: 'Height', min: -0.7, max: 0.7 },
];

/** Interactive cutaway plane controls exposing SectionController's axis, position, flip & sweep. */
export function CutawayControls() {
  const sectionPlanes = useVehicleStore((s) => s.sectionPlanes);
  const setSectionPlanes = useVehicleStore((s) => s.setSectionPlanes);
  const cur = AXIS_OPTIONS.find((a) => a.axis === sectionPlanes.axis) ?? AXIS_OPTIONS[2];

  return (
    <div className="space-y-2 pt-1 border-t border-surface-border">
      <div className="flex items-center justify-between">
        <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
          <Scissors size={12} aria-hidden /> Cut through the car
        </span>
        <button
          onClick={() => setSectionPlanes({ enabled: !sectionPlanes.enabled, autoScan: false })}
          className={`px-2.5 py-1 text-[11px] border transition-colors ${
            sectionPlanes.enabled
              ? 'bg-surface-elevated border-titanium text-ivory font-medium'
              : 'border-surface-border text-ivory-muted hover:text-ivory'
          }`}
        >
          {sectionPlanes.enabled ? 'On' : 'Off'}
        </button>
      </div>

      {sectionPlanes.enabled && (
        <div className="space-y-2 pl-0.5">
          <div className="grid grid-cols-3 gap-1">
            {AXIS_OPTIONS.map((opt) => (
              <button
                key={opt.axis}
                onClick={() => setSectionPlanes({ axis: opt.axis, offset: 0, autoScan: false })}
                className={`py-1 text-[11px] border text-center transition-colors ${
                  sectionPlanes.axis === opt.axis
                    ? 'bg-surface-elevated border-surface-active text-ivory font-medium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            min={cur.min}
            max={cur.max}
            step={0.02}
            value={Math.max(cur.min, Math.min(cur.max, sectionPlanes.offset))}
            onChange={(e) => setSectionPlanes({ offset: parseFloat(e.target.value), autoScan: false })}
            className="w-full"
            aria-label="Cutaway position"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setSectionPlanes({ inverted: !sectionPlanes.inverted })}
              className={`py-1 text-[11px] border inline-flex items-center justify-center gap-1 transition-colors ${
                sectionPlanes.inverted
                  ? 'bg-surface-elevated border-titanium text-ivory'
                  : 'border-surface-border text-ivory-muted hover:text-ivory'
              }`}
            >
              <RotateCcw size={10} aria-hidden /> Flip side
            </button>
            <button
              onClick={() => setSectionPlanes({ autoScan: !sectionPlanes.autoScan })}
              aria-pressed={sectionPlanes.autoScan}
              className={`py-1 text-[11px] border inline-flex items-center justify-center gap-1 transition-colors ${
                sectionPlanes.autoScan
                  ? 'bg-surface-elevated border-titanium text-ivory font-medium'
                  : 'border-surface-border text-ivory-muted hover:text-ivory'
              }`}
            >
              {sectionPlanes.autoScan ? <Pause size={10} aria-hidden /> : <Play size={10} aria-hidden />}
              <span>{sectionPlanes.autoScan ? 'Stop sweep' : 'Auto sweep'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
