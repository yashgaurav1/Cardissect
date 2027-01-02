'use client';

import React, { useRef } from 'react';
import type { TouchPatch } from './useDriveInput';
import { turnBetween, WHEEL_LOCK_DEG, wheelSteer } from '../../driving/steering';

const glass = 'pointer-events-auto touch-none select-none bg-[rgba(14,13,11,0.45)] font-sans text-[14px] text-ivory backdrop-blur-sm [-webkit-touch-callout:none]';
const pedal = `${glass} border border-[rgba(241,239,232,0.28)] transition-transform duration-75 active:scale-95 active:border-ivory active:bg-[rgba(241,239,232,0.22)]`;

/** A wheel that turns with the finger, wherever on it the finger lands, and runs back to straight when let go. */
function SteeringWheel({ onTouch }: { onTouch: (patch: TouchPatch) => void }) {
  const rim = useRef<SVGSVGElement>(null);
  const hand = useRef({ angle: 0, turn: 0 });
  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
  };
  const show = (deg: number, ms: number) => {
    if (!rim.current) return;
    rim.current.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.2, 0.7, 0.2, 1)` : 'none';
    rim.current.style.transform = `rotate(${deg}deg)`;
  };
  const letGo = () => {
    hand.current.turn = 0;
    show(0, 220);
    onTouch({ steer: 0 });
  };
  return (
    <div
      role="slider" aria-label="Steering wheel" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={0}
      className={`${glass} h-[172px] w-[172px] rounded-full [@media(max-height:420px)]:h-[150px] [@media(max-height:420px)]:w-[150px]`}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hand.current.angle = at(e); }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const now = at(e);
        const h = hand.current;
        h.turn = Math.max(-WHEEL_LOCK_DEG, Math.min(WHEEL_LOCK_DEG, h.turn + turnBetween(h.angle, now)));
        h.angle = now;
        show(h.turn, 0);
        onTouch({ steer: wheelSteer(h.turn) });
      }}
      onPointerUp={letGo} onPointerCancel={letGo}
    >
      <svg ref={rim} viewBox="-100 -100 200 200" className="h-full w-full" aria-hidden>
        <circle r={86} fill="none" stroke="#1a1815" strokeWidth={24} />
        <circle r={86} fill="none" stroke="rgba(241,239,232,0.34)" strokeWidth={1.5} />
        <circle r={97.5} fill="none" stroke="rgba(241,239,232,0.5)" strokeWidth={1} />
        <circle r={74.5} fill="none" stroke="rgba(241,239,232,0.22)" strokeWidth={1} />
        {/* Straight-ahead mark, as on a racing wheel */}
        <path d="M-7 -97 A97 97 0 0 1 7 -97 L5.4 -75 A75 75 0 0 0 -5.4 -75 Z" fill="var(--accent-metal-bright)" />
        <path d="M-75 -9 L-22 -14 Q0 -22 22 -14 L75 -9 L75 8 L24 12 Q16 26 9 34 L9 74 L-9 74 L-9 34 Q-16 26 -24 12 L-75 8 Z" fill="#23201c" stroke="rgba(241,239,232,0.3)" strokeWidth={1.2} strokeLinejoin="round" />
        <circle cy={2} r={15} fill="#14120f" stroke="rgba(241,239,232,0.35)" strokeWidth={1.2} />
      </svg>
    </div>
  );
}

/** Thumb controls for touch screens. With tilt, the phone is the wheel: the brake moves under the left thumb. */
export function TouchControls({ onTouch, tilt = false }: { onTouch: (patch: TouchPatch) => void; tilt?: boolean }) {
  const hold = (on: TouchPatch, off: TouchPatch) => ({
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); onTouch(on); },
    onPointerUp: () => onTouch(off),
    onPointerCancel: () => onTouch(off),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const brake = <button type="button" className={`${pedal} h-24 w-[76px] rounded-[20px]`} {...hold({ brake: 1 }, { brake: 0 })}>Brake</button>;
  const slide = <button type="button" className={`${pedal} h-12 w-[76px] rounded-full text-[13px]`} {...hold({ handbrake: true }, { handbrake: false })}>Slide</button>;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 hidden items-end justify-between p-4 [@media(pointer:coarse)]:flex" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))', paddingLeft: 'max(1rem, env(safe-area-inset-left))', paddingRight: 'max(1rem, env(safe-area-inset-right))' }}>
      {tilt ? <div className="flex flex-col gap-3">{slide}{brake}</div> : <SteeringWheel onTouch={onTouch} />}
      <div className="flex items-end gap-3">
        {!tilt && <div className="flex flex-col gap-3">{slide}{brake}</div>}
        <button type="button" className={`${pedal} h-32 w-[76px] rounded-[20px] !border-titanium`} {...hold({ throttle: 1 }, { throttle: 0 })}>Go</button>
      </div>
    </div>
  );
}
