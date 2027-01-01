'use client';

import React, { useRef } from 'react';
import type { TouchPatch } from './useDriveInput';

const pad = 'pointer-events-auto touch-none select-none border border-[rgba(241,239,232,0.25)] bg-[rgba(14,13,11,0.45)] font-sans text-[14px] text-ivory backdrop-blur-sm active:border-titanium';

/** Thumb controls for touch screens: slide the left pad to steer, hold the right ones to go and stop. */
export function TouchControls({ onTouch }: { onTouch: (patch: TouchPatch) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const steer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1));
    onTouch({ steer: -Math.sign(x) * Math.abs(x) ** 1.3 || 0.0001 });
    if (knob.current) knob.current.style.transform = `translateX(${x * (box.width / 2 - 30)}px)`;
  };
  const let_go = () => {
    onTouch({ steer: 0 });
    if (knob.current) knob.current.style.transform = '';
  };
  const hold = (on: TouchPatch, off: TouchPatch) => ({
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); onTouch(on); },
    onPointerUp: () => onTouch(off),
    onPointerCancel: () => onTouch(off),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 hidden items-end justify-between p-4 portrait:bottom-40 [@media(pointer:coarse)]:flex" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
      <div
        role="slider" aria-label="Steering" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={0}
        className={`${pad} relative flex h-24 w-44 items-center justify-center rounded-full`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); steer(e); }}
        onPointerMove={steer} onPointerUp={let_go} onPointerCancel={let_go}
      >
        <span ref={knob} className="h-12 w-12 rounded-full border border-titanium bg-surface-elevated" />
      </div>
      <div className="flex items-end gap-3">
        <button type="button" className={`${pad} h-20 w-20 rounded-full`} {...hold({ brake: 1 }, { brake: 0 })}>Brake</button>
        <button type="button" className={`${pad} h-28 w-20 rounded-full border-titanium`} {...hold({ throttle: 1 }, { throttle: 0 })}>Go</button>
      </div>
    </div>
  );
}
