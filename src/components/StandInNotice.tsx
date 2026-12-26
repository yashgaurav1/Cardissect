import React from 'react';
import { getApprovedModel } from '../data/approvedModels';

interface StandInNoticeProps {
  slug: string;
  carName: string;
  /** 'line' for a single sentence, 'panel' for a bordered block with attribution. */
  variant?: 'line' | 'panel';
  className?: string;
}

/**
 * States plainly that the 3D body is stand-in geometry, not the named car.
 * Renders nothing when the car's model is the real car or when it has no model.
 */
export function StandInNotice({ slug, carName, variant = 'line', className = '' }: StandInNoticeProps) {
  const model = getApprovedModel(slug);
  if (!model || !model.standIn) return null;

  if (variant === 'panel') {
    return (
      <div className={`border border-surface-border rounded-sm p-3 space-y-1 ${className}`}>
        <p className="font-mono text-[10px] uppercase tracking-widest text-ivory-muted">Stand-in model</p>
        <p className="text-[13px] leading-snug text-ivory">
          The 3D body is not a {carName}. It is CarConcept ({model.licence}, Darmstadt Graphics Group), scaled to the
          car&apos;s published length. Mechanical systems are drawn from the {carName} record.
        </p>
      </div>
    );
  }

  return (
    <p className={`text-[12px] leading-snug text-ivory-muted ${className}`}>
      <span className="font-mono text-[10px] uppercase tracking-widest text-ivory mr-2">Stand-in model</span>
      The 3D body is CarConcept ({model.licence}), not a {carName}.
    </p>
  );
}
