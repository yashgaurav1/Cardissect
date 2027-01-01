'use client';

import React from 'react';
import { useProgress } from '@react-three/drei';
import { useUIStore } from '../stores/uiStore';

/**
 * Loading and error states for the 3D viewport, drawn in the DOM above the canvas.
 * Loading: a hairline progress bar and percentage while the model streams.
 * Error: what failed and a way to retry; the data panels keep working without 3D.
 */
export function ModelStatusOverlay({ interactive }: { interactive: boolean }) {
  const { active, progress } = useProgress();
  const modelLoadError = useUIStore((s) => s.modelLoadError);

  if (modelLoadError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
        <div role="alert" className="max-w-sm border border-surface-border bg-surface rounded-xs p-4 space-y-3 pointer-events-auto">
          <p className="font-mono text-[12px] uppercase tracking-widest text-ivory-muted">3D model unavailable</p>
          <p className="text-[13px] leading-snug text-ivory">
            {modelLoadError === 'webgl'
              ? 'This browser cannot show 3D (WebGL is off or unsupported). The parts list, component details and sources still work.'
              : modelLoadError === 'context-lost'
              ? 'The 3D graphics context was interrupted (GPU reset). The parts list, component details and sources still work.'
              : 'The model could not be loaded. The parts list, component details and sources still work.'}
          </p>
          {interactive && modelLoadError !== 'webgl' && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-mono text-[12px] uppercase tracking-wider text-ivory border border-surface-border hover:border-surface-active rounded-xs px-3 py-1.5 transition-colors"
            >
              {modelLoadError === 'context-lost' ? 'Restore 3D view' : 'Retry'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {active && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-live="polite">
          <div className="w-48 space-y-2 text-center">
            <p className="font-mono text-[12px] uppercase tracking-widest text-ivory-muted">Loading model · {Math.round(progress)}%</p>
            <div className="h-px w-full bg-surface-border">
              <div className="h-px bg-titanium" style={{ width: `${Math.round(progress)}%` }} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
