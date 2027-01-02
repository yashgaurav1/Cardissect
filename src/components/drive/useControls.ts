import { useEffect, useState } from 'react';
import type { DriveSettings } from './DrivePanels';
import { findPad } from '../../driving/steering';

/** What the driver has to hand: a touch screen, a controller, or neither. */
export function useControls(): { touch: boolean; pad: boolean } {
  const [touch, setTouch] = useState(false);
  const [pad, setPad] = useState(false);
  useEffect(() => {
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    const look = () => setPad(findPad() !== null);
    look();
    window.addEventListener('gamepadconnected', look);
    window.addEventListener('gamepaddisconnected', look);
    return () => {
      window.removeEventListener('gamepadconnected', look);
      window.removeEventListener('gamepaddisconnected', look);
    };
  }, []);
  return { touch, pad };
}

const KEY = 'cardissect.drive';
/** Choices worth keeping from one visit to the next. */
const KEPT = ['handling', 'steerWith', 'guide', 'unit', 'sound', 'level'] as const;
type Kept = Partial<Pick<DriveSettings, (typeof KEPT)[number]>>;
const ALLOWED: Record<(typeof KEPT)[number], readonly unknown[]> = {
  handling: ['assisted', 'sport', 'real'], steerWith: ['keys', 'mouse', 'wheel', 'tilt'], guide: [true, false],
  unit: ['kmh', 'mph'], sound: [true, false], level: ['beginner', 'intermediate', 'expert'],
};

export function savedChoices(touch: boolean): Kept {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    const out = Object.fromEntries(KEPT.filter((k) => ALLOWED[k].includes(saved[k])).map((k) => [k, saved[k]])) as Kept;
    // A phone has no mouse and a desk has no tilt
    if (out.steerWith && (out.steerWith === 'wheel' || out.steerWith === 'tilt') !== touch) delete out.steerWith;
    return out;
  } catch { return {}; }
}

export function keepChoices(patch: Partial<DriveSettings>): void {
  const some = Object.fromEntries(KEPT.filter((k) => k in patch).map((k) => [k, patch[k]]));
  if (!Object.keys(some).length) return;
  try { localStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(KEY) ?? '{}'), ...some })); } catch { /* private window: asked again next time */ }
}
