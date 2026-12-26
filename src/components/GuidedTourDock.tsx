'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import { getGuidedTour } from '../data/guidedTours';
import { getFleetModel } from '../vehicles/fleet/fleetModel';

const REFERENCE_SLUGS = new Set(['porsche-911-gt3-rs-992']);

/**
 * Interactive Guided Engineering Tour & 8-Stage Power-Flow Dock.
 * Supports Pause/Resume auto-stepping, step forward/back, clickable stage pills,
 * exact 911 GLB node highlighting, camera preset transitions, and Beginner/Engineering copy.
 */
export function GuidedTourDock() {
  const tourId = useUIStore((s) => s.guidedTourId);
  const stepIndex = useUIStore((s) => s.guidedTourStep);
  const setGuidedTour = useUIStore((s) => s.setGuidedTour);
  const setCameraPreset = useUIStore((s) => s.setCameraPreset);
  const vehicle = useVehicleStore((s) => s.vehicleData);
  const activeVehicleId = useVehicleStore((s) => s.activeVehicleId);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const setDissectionLevel = useVehicleStore((s) => s.setDissectionLevel);

  const [autoPlay, setAutoPlay] = useState(false);

  const isRef911 = REFERENCE_SLUGS.has(activeVehicleId ?? vehicle?.id ?? '');
  const hasEngine = !!(vehicle as any)?.engine;
  const tour = useMemo(() => getGuidedTour(tourId, hasEngine, vehicle), [tourId, hasEngine, vehicle]);
  const fleetModel = useMemo(() => (vehicle ? getFleetModel(vehicle) : null), [vehicle]);

  const step = tour ? tour.steps[Math.max(0, Math.min(tour.steps.length - 1, stepIndex))] : null;

  // Pause auto-step cleanly when tour ends or switches
  useEffect(() => {
    setAutoPlay(false);
  }, [tourId]);

  useEffect(() => {
    if (!autoPlay || !tour) return;
    const id = window.setInterval(() => {
      const cur = useUIStore.getState().guidedTourStep;
      if (cur >= tour.steps.length - 1) {
        setAutoPlay(false);
      } else {
        setGuidedTour(tour.id, cur + 1);
      }
    }, 3800);
    return () => window.clearInterval(id);
  }, [autoPlay, tour, setGuidedTour]);

  useEffect(() => {
    if (!tour || !step) return;
    if (tour.id === 'power' && isRef911 && dissectionLevel < 4) {
      setDissectionLevel(4);
      useSimulationStore.getState().setPlaying(true);
    } else if (dissectionLevel === 0) {
      setDissectionLevel(1);
    }

    if (isRef911 && step.partId911) {
      selectPart(step.partId911);
      if (step.cameraPreset911) setCameraPreset(step.cameraPreset911);
    } else if (fleetModel) {
      const hit = fleetModel.parts.find(
        (fp) =>
          fp.system === step.system &&
          `${fp.name} ${fp.baseName ?? ''}`.toLowerCase().includes(step.keyword.toLowerCase())
      );
      if (hit) selectPart(hit.recordId ?? hit.id);
    }

    if (step.overlay) {
      const ui = useUIStore.getState();
      if (!ui.activeOverlays[step.overlay]) ui.toggleOverlay(step.overlay);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync camera & part only when tour step changes
  }, [tourId, stepIndex, isRef911, fleetModel]);

  if (!tour || !step) return null;

  const isFirst = stepIndex <= 0;
  const isLast = stepIndex >= tour.steps.length - 1;
  const mode = typeof window !== 'undefined' && window.localStorage.getItem('cardissect.explanationMode') === 'engineering'
    ? 'engineering'
    : 'beginner';

  return (
    <div
      className="pointer-events-auto absolute bottom-full mb-3 left-3 w-[calc(100%-24px)] max-w-md border border-titanium bg-surface p-3.5 font-sans text-ivory animate-rise z-30"
      role="region"
      aria-label={`Guided tour: ${tour.title}`}
    >
      <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-surface-border">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-wider text-stone">
            Stage {stepIndex + 1} of {tour.steps.length} · {tour.subtitle}
          </div>
          <div className="font-serif text-[20px] leading-tight text-ivory">{step.title}</div>
        </div>
        <button
          onClick={() => {
            setAutoPlay(false);
            setGuidedTour(null, 0);
            selectPart(null);
          }}
          className="p-1 text-stone hover:text-ivory transition-colors"
          aria-label="Exit guided tour"
        >
          <X size={14} />
        </button>
      </div>

      {/* Clickable stage sequence rail */}
      <div className="flex flex-wrap gap-1 pt-2" role="tablist" aria-label="Tour stages">
        {tour.steps.map((s, idx) => (
          <button
            key={s.title}
            role="tab"
            aria-selected={idx === stepIndex}
            onClick={() => {
              setAutoPlay(false);
              setGuidedTour(tour.id, idx);
            }}
            className={`px-1.5 py-0.5 text-[10px] border transition-colors ${
              idx === stepIndex
                ? 'border-titanium bg-surface-elevated text-ivory font-medium'
                : 'border-surface-border text-stone hover:text-ivory'
            }`}
          >
            {idx + 1}. {s.title}
          </button>
        ))}
      </div>

      <p className="py-2 text-[13px] leading-[19px] text-ivory-muted">
        {mode === 'engineering' ? step.engineering : step.summary}
      </p>

      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <button
            disabled={isFirst}
            onClick={() => {
              setAutoPlay(false);
              setGuidedTour(tour.id, Math.max(0, stepIndex - 1));
            }}
            className="inline-flex items-center gap-1 border border-surface-border px-2.5 py-1 text-[11px] text-ivory disabled:opacity-35 hover:border-ivory transition-colors"
          >
            <ChevronLeft size={12} aria-hidden /> Prev
          </button>
          <button
            onClick={() => setAutoPlay((p) => !p)}
            aria-pressed={autoPlay}
            className="inline-flex items-center gap-1 border border-surface-border bg-surface-elevated px-2.5 py-1 text-[11px] text-ivory hover:border-titanium transition-colors"
          >
            {autoPlay ? <Pause size={11} aria-hidden /> : <Play size={11} aria-hidden />}
            <span>{autoPlay ? 'Pause' : 'Auto'}</span>
          </button>
        </div>

        <button
          onClick={() => {
            setAutoPlay(false);
            if (isLast) {
              setGuidedTour(null, 0);
              selectPart(null);
            } else {
              setGuidedTour(tour.id, stepIndex + 1);
            }
          }}
          className="inline-flex items-center gap-1 border border-titanium px-2.5 py-1 text-[11px] text-ivory hover:bg-surface-elevated transition-colors"
        >
          <span>{isLast ? 'Finish' : 'Next'}</span>
          {!isLast && <ChevronRight size={12} aria-hidden />}
        </button>
      </div>
    </div>
  );
}
