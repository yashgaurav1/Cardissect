import { useCallback, useEffect, useRef } from 'react';
import type { VehicleControlInput } from '../../driving/vehicleState';

export type TouchPatch = Partial<Pick<VehicleControlInput, 'throttle' | 'brake' | 'steer' | 'handbrake'>>;
const towards = (v: number, goal: number, step: number) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));

/** Keyboard, gamepad and touch in one place. Keys act like a hand on a wheel and a foot on a pedal: quick, but never instant. */
export function useDriveInput(onKey: (key: string) => void) {
  const input = useRef<VehicleControlInput>({ throttle: 0, brake: 0, steer: 0, handbrake: false });
  const keys = useRef(new Set<string>());
  const touch = useRef<TouchPatch>({});
  const shift = useRef<-1 | 0 | 1>(0);
  const pad = useRef<boolean[]>([]);
  const handler = useRef(onKey);
  handler.current = onKey;

  useEffect(() => {
    const field = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      if (field(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === ' ' && e.target instanceof HTMLButtonElement) return; // the space bar presses a focused button
      if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
      if (!e.repeat) {
        if (k === 'x') shift.current = 1;
        if (k === 'z') shift.current = -1;
        handler.current(k);
      }
      keys.current.add(k);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  /** Reads everything once a frame and eases the result into `input`. */
  const read = useCallback((dt: number) => {
    const has = (...k: string[]) => k.some((x) => keys.current.has(x));
    const t = touch.current;
    let steer = (has('a', 'arrowleft') ? 1 : 0) - (has('d', 'arrowright') ? 1 : 0);
    let throttle = has('w', 'arrowup') ? 1 : 0;
    let brake = has('s', 'arrowdown') ? 1 : 0;
    let handbrake = has(' ') || !!t.handbrake;
    let analog = false;
    if (t.steer) { steer = t.steer; analog = true; }
    throttle = Math.max(throttle, t.throttle ?? 0);
    brake = Math.max(brake, t.brake ?? 0);
    const g = typeof navigator !== 'undefined' ? navigator.getGamepads?.()[0] : null;
    if (g) {
      const x = g.axes[0] ?? 0;
      if (Math.abs(x) > 0.08) { steer = -Math.sign(x) * ((Math.abs(x) - 0.08) / 0.92) ** 1.5; analog = true; }
      throttle = Math.max(throttle, g.buttons[7]?.value ?? 0);
      brake = Math.max(brake, g.buttons[6]?.value ?? 0);
      handbrake = handbrake || !!g.buttons[0]?.pressed;
      const press = (b: number, run: () => void) => {
        const now = !!g.buttons[b]?.pressed;
        if (now && !pad.current[b]) run();
        pad.current[b] = now;
      };
      press(4, () => { shift.current = -1; });
      press(5, () => { shift.current = 1; });
      press(3, () => handler.current('c'));
      press(2, () => handler.current('r'));
      press(9, () => handler.current('escape'));
    }
    const was = input.current;
    const back = steer === 0 || Math.sign(steer) !== Math.sign(was.steer);
    input.current = {
      steer: analog ? was.steer + (steer - was.steer) * Math.min(1, dt * 22) : towards(was.steer, steer, dt / (back ? 0.1 : 0.2)),
      throttle: towards(was.throttle, throttle, dt / (throttle > was.throttle ? 0.12 : 0.07)),
      brake: towards(was.brake, brake, dt / (brake > was.brake ? 0.1 : 0.06)),
      handbrake,
      gearShift: shift.current,
    };
    shift.current = 0;
  }, []);

  const onTouch = useCallback((patch: TouchPatch) => { touch.current = { ...touch.current, ...patch }; }, []);
  return { input, read, onTouch };
}
