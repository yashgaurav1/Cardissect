'use client';

import { useEffect } from 'react';
import { useSimulationStore } from '../stores/simulationStore';

/** Seconds a full run takes at 1x playback. */
export const RUN_SECONDS = 12;

/**
 * The single clock for runs. Advances the run model's timeline while playing, so the cluster,
 * the timeline scrubber and the L3 engine all read the same values. Stops at the end of the run.
 * Runs rAF only while isPlaying is true (P4).
 */
export function RunTicker() {
  const isPlaying = useSimulationStore((s) => s.isPlaying);

  useEffect(() => {
    if (!isPlaying) return;

    let id = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = useSimulationStore.getState();
      if (!s.isPlaying) return;

      const next = s.timelineT + (dt * (s.playbackSpeed || 1)) / RUN_SECONDS;
      if (next >= 1) {
        s.setTimelineT(1);
        s.setPlaying(false);
      } else {
        s.setTimelineT(next);
        id = requestAnimationFrame(tick);
      }
    };

    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [isPlaying]);

  return null;
}
