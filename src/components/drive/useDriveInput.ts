import { useCallback, useEffect, useRef } from 'react';
import type { VehicleControlInput, VehicleDynamicState } from '../../driving/vehicleState';
import { findPad, phoneRoll, readPad, shaped, tiltSteer } from '../../driving/steering';

export type TouchPatch = Partial<Pick<VehicleControlInput, 'throttle' | 'brake' | 'steer' | 'handbrake'>>;
/** What turns the car. Keys and a controller always work as well. */
export type SteerWith = 'keys' | 'mouse' | 'wheel' | 'tilt';
const towards = (v: number, goal: number, step: number) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));

type AskingOrientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Asks an iPhone for its tilt sensor; must run inside a tap. Resolves to whether readings really arrive. */
export async function askForTilt(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
  const kind = DeviceOrientationEvent as AskingOrientation;
  try {
    if (kind.requestPermission && (await kind.requestPermission()) !== 'granted') return false;
  } catch { return false; }
  return new Promise((done) => {
    const heard = (e: DeviceOrientationEvent) => { if (e.gamma !== null) finish(true); };
    const finish = (ok: boolean) => { window.removeEventListener('deviceorientation', heard); clearTimeout(late); done(ok); };
    const late = setTimeout(() => finish(false), 1200);
    window.addEventListener('deviceorientation', heard);
  });
}

/** Keyboard, mouse, controller, touch and tilt in one place. Keys act like a hand on a wheel and a foot on a pedal: quick, but never instant. */
export function useDriveInput(onKey: (key: string) => void, steerWith: SteerWith = 'keys') {
  const input = useRef<VehicleControlInput>({ throttle: 0, brake: 0, steer: 0, handbrake: false });
  const keys = useRef(new Set<string>());
  const touch = useRef<TouchPatch>({});
  const shift = useRef<-1 | 0 | 1>(0);
  const pressed = useRef<boolean[]>([]);
  /** Where the mouse or the phone points the wheel. */
  const aim = useRef(0);
  const buzzAt = useRef(0);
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
    const clear = () => { keys.current.clear(); touch.current = {}; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  useEffect(() => {
    aim.current = 0;
    if (steerWith === 'mouse') {
      // The middle of the window is straight ahead; a third of the width to either side is full lock
      const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') aim.current = -shaped(Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 3)), 0.04, 1.3) || 0; };
      window.addEventListener('pointermove', move);
      return () => window.removeEventListener('pointermove', move);
    }
    if (steerWith === 'tilt') {
      const tilt = (e: DeviceOrientationEvent) => {
        if (e.beta === null || e.gamma === null) return;
        aim.current = tiltSteer(phoneRoll(e.beta, e.gamma, window.screen.orientation?.angle ?? Number(window.orientation ?? 0)));
      };
      window.addEventListener('deviceorientation', tilt);
      return () => window.removeEventListener('deviceorientation', tilt);
    }
  }, [steerWith]);

  /** Reads everything once a frame and eases the result into `input`. */
  const read = useCallback((dt: number) => {
    const has = (...k: string[]) => k.some((x) => keys.current.has(x));
    const t = touch.current;
    let steer = (has('a', 'arrowleft') ? 1 : 0) - (has('d', 'arrowright') ? 1 : 0);
    let throttle = has('w', 'arrowup') ? 1 : 0;
    let brake = has('s', 'arrowdown') ? 1 : 0;
    let handbrake = has(' ') || !!t.handbrake;
    let analog = false;
    if (!steer && (t.steer || aim.current)) { steer = t.steer || aim.current; analog = true; }
    throttle = Math.max(throttle, t.throttle ?? 0);
    brake = Math.max(brake, t.brake ?? 0);
    const g = findPad();
    if (g) {
      const p = readPad(g);
      if (p.steer) { steer = p.steer; analog = true; }
      throttle = Math.max(throttle, p.throttle);
      brake = Math.max(brake, p.brake);
      handbrake = handbrake || p.handbrake;
      const press = (b: number, run: () => void) => {
        const now = !!g.buttons[b]?.pressed;
        if (now && !pressed.current[b]) run();
        pressed.current[b] = now;
      };
      press(4, () => { shift.current = -1; });
      press(5, () => { shift.current = 1; });
      press(3, () => handler.current('c'));
      press(2, () => handler.current('r'));
      press(9, () => handler.current('menu'));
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

  /** Lets the hands feel the road: kerbs, slides and knocks through a controller, knocks through a phone. */
  const feel = useCallback((s: VehicleDynamicState) => {
    const now = performance.now();
    const knock = Math.min(1, s.damage.lastImpactMS / 12);
    if (now - buzzAt.current < 90 && knock < 0.3) return;
    const rough = s.speedMS < 4 ? 0 : s.surface === 'grass' ? 0.45 : s.surface === 'kerb' ? 0.3 : 0;
    const slide = Math.min(0.35, Math.max(0, Math.max(s.slipFront, s.slipRear) - 1) * 0.3);
    const strong = Math.max(knock, rough, s.scrapeMS > 1 ? 0.35 : 0);
    if (strong < 0.05 && slide < 0.05) return;
    buzzAt.current = now;
    void findPad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: knock > 0.3 ? 220 : 100, strongMagnitude: strong, weakMagnitude: Math.max(slide, strong * 0.5) }).catch(() => undefined);
    if (knock > 0.3 && window.matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(Math.round(40 + knock * 60));
  }, []);

  const onTouch = useCallback((patch: TouchPatch) => { touch.current = { ...touch.current, ...patch }; }, []);
  return { input, read, onTouch, feel };
}
