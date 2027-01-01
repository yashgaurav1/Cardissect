import type { VehicleDynamicState } from './vehicleState';

const MARKS = 240;

export interface BestLap { time: number; splits: number[] }

export const formatLap = (sec: number | null | undefined): string => {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '–';
  const m = Math.floor(sec / 60);
  return `${m}:${(sec - m * 60).toFixed(2).padStart(5, '0')}`;
};

/** Keeps the time at 240 places round the lap, so the gap to the best lap is known all the way round. */
export class LapTimer {
  best: BestLap | null = null;
  /** Set when a lap beats the best; the display clears it. */
  fresh: { time: number; gain: number | null } | null = null;
  private splits: number[] = [];
  private lapStart = -1;

  constructor(private readonly key: string) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as BestLap | null;
      if (saved && saved.time > 0 && saved.splits?.length === MARKS) this.best = saved;
    } catch { /* private window or damaged entry: start without a best */ }
  }

  /** Forget the lap under way, e.g. after the car was put back on the track. */
  drop(): void {
    this.splits = [];
    this.lapStart = -1;
  }

  /** Call once a frame. Returns seconds behind (+) or ahead (-) of the best lap here, or null. */
  update(s: VehicleDynamicState, now: number): number | null {
    if (!s.lapStarted) {
      this.drop();
      return null;
    }
    if (s.lapStartSec !== this.lapStart) {
      if (this.lapStart >= 0 && s.lastLapSec && s.lastLapCounts && this.splits.length > MARKS * 0.9) this.finish(s.lastLapSec);
      this.splits = [];
      this.lapStart = s.lapStartSec;
    }
    const mark = Math.min(MARKS - 1, Math.floor(s.trackS * MARKS));
    const t = now - s.lapStartSec;
    // The road just before the line belongs to the lap that has not finished yet
    if (mark < this.splits.length + MARKS / 8) for (let i = this.splits.length; i <= mark; i++) this.splits.push(t);
    return this.best && mark > 1 && mark < this.splits.length ? t - this.best.splits[mark] : null;
  }

  private finish(time: number): void {
    if (this.best && this.best.time <= time) return;
    this.fresh = { time, gain: this.best ? this.best.time - time : null };
    while (this.splits.length < MARKS) this.splits.push(time);
    this.best = { time, splits: this.splits };
    try { localStorage.setItem(this.key, JSON.stringify(this.best)); } catch { /* not kept, still shown */ }
  }
}
