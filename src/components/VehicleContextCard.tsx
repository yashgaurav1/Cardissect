'use client';

import React, { useMemo } from 'react';
import { getVehiclePartContext } from '../data/vehiclePartContext';

interface VehicleContextCardProps {
  vehicle: any | null;
  partName: string;
  systemCode: string;
}

/** Displays truthful vehicle-specific engineering specs tied to the selected part. */
export function VehicleContextCard({ vehicle, partName, systemCode }: VehicleContextCardProps) {
  const ctx = useMemo(() => getVehiclePartContext(vehicle, partName, systemCode), [vehicle, partName, systemCode]);
  if (!ctx) return null;

  return (
    <div className="space-y-2 border-t border-surface-border pt-4">
      <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">
        {ctx.heading}
      </h3>
      {ctx.lines.length > 0 && (
        <dl className="space-y-1 text-[12px]">
          {ctx.lines.map((line) => (
            <div key={line.label} className="flex items-start justify-between gap-3 border-b border-surface-border/60 pb-1">
              <dt className="text-stone shrink-0">{line.label}</dt>
              <dd className="text-right font-mono text-ivory leading-snug">
                {line.value}
                {line.confidence && (
                  <span className="ml-1.5 text-[10px] text-stone lowercase">({line.confidence})</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-[12px] leading-[18px] text-ivory-muted">{ctx.note}</p>
    </div>
  );
}
