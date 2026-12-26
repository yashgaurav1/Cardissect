'use client';

import React, { useMemo } from 'react';
import { Box, Compass, Layers } from 'lucide-react';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { getFleetModel } from '../vehicles/fleet/fleetModel';

const XRAY_SYSTEMS: { code: string; label: string; evLabel?: string }[] = [
  { code: '10', label: 'Chassis' },
  { code: '20', label: 'Engine' },
  { code: '25', label: 'Electric' },
  { code: '30', label: 'Drivetrain' },
  { code: '35', label: 'Exhaust' },
  { code: '40', label: 'Suspension' },
  { code: '50', label: 'Brakes' },
  { code: '60', label: 'Cooling' },
];

const TOURS = [
  { id: 'power', label: 'Power path' },
  { id: 'air', label: 'Air & exhaust' },
  { id: 'braking', label: 'Braking' },
  { id: 'aero', label: 'Aero' },
] as const;

/** Selective X-ray system toggles, Engineering Inspection wireframe/axes, and Guided Tours. */
export function ToolsXraySection() {
  const activeSystemFilters = useVehicleStore((s) => s.activeSystemFilters);
  const toggleSystemFilter = useVehicleStore((s) => s.toggleSystemFilter);
  const clearSystemFilters = useVehicleStore((s) => s.clearSystemFilters);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const setDissectionLevel = useVehicleStore((s) => s.setDissectionLevel);
  const vehicleData = useVehicleStore((s) => s.vehicleData);

  const inspectionMode = useUIStore((s) => s.inspectionMode);
  const toggleInspectionMode = useUIStore((s) => s.toggleInspectionMode);
  const guidedTourId = useUIStore((s) => s.guidedTourId);
  const setGuidedTour = useUIStore((s) => s.setGuidedTour);

  const { hasEngine, hasEv } = useMemo(() => {
    if (!vehicleData) return { hasEngine: true, hasEv: false };
    const parts = getFleetModel(vehicleData).parts;
    return {
      hasEngine: parts.some((p) => p.system === '20'),
      hasEv: parts.some((p) => p.system === '25'),
    };
  }, [vehicleData]);

  const visibleSystems = XRAY_SYSTEMS.filter((s) => {
    if (s.code === '20' || s.code === '35') return hasEngine;
    if (s.code === '25') return hasEv;
    return true;
  });

  const handleToggle = (code: string) => {
    if (dissectionLevel === 0) setDissectionLevel(1);
    toggleSystemFilter(code);
  };

  return (
    <>
      {/* Selective X-Ray System Reveal */}
      <div className="space-y-1.5 pt-1 border-t border-surface-border">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-ivory-muted flex items-center gap-1.5">
            <Layers size={12} aria-hidden /> X-ray layers
          </span>
          {activeSystemFilters.length > 0 && (
            <button onClick={clearSystemFilters} className="text-[11px] text-stone hover:text-ivory transition-colors">
              Show all
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {visibleSystems.map((sys) => {
            const on = activeSystemFilters.includes(sys.code);
            return (
              <button
                key={sys.code}
                onClick={() => handleToggle(sys.code)}
                aria-pressed={on}
                className={`py-1 px-1 text-[11px] border text-center transition-colors ${
                  on
                    ? 'bg-surface-elevated border-titanium text-ivory font-medium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {sys.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Guided Engineering Walkthroughs */}
      <div className="space-y-1.5 pt-1 border-t border-surface-border">
        <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
          <Compass size={12} aria-hidden /> Guided tours
        </span>
        <div className="grid grid-cols-2 gap-1">
          {TOURS.map((tour) => {
            const on = guidedTourId === tour.id;
            return (
              <button
                key={tour.id}
                onClick={() => setGuidedTour(on ? null : tour.id, 0)}
                aria-pressed={on}
                className={`py-1 px-2 text-[11px] border text-center transition-colors ${
                  on
                    ? 'bg-surface-elevated border-titanium text-ivory font-medium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {tour.id === 'air' && !hasEngine ? 'Thermal & battery' : tour.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Engineering Inspection Mode (Wireframe + Axes + Envelope) */}
      <div className="flex items-center justify-between pt-1 border-t border-surface-border">
        <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
          <Box size={12} aria-hidden /> Wireframe &amp; axes
        </span>
        <button
          onClick={toggleInspectionMode}
          aria-pressed={inspectionMode}
          className={`px-2.5 py-1 text-[11px] border transition-colors ${
            inspectionMode
              ? 'bg-surface-elevated border-titanium text-ivory font-medium'
              : 'border-surface-border text-ivory-muted hover:text-ivory'
          }`}
        >
          {inspectionMode ? 'On' : 'Off'}
        </button>
      </div>
    </>
  );
}
