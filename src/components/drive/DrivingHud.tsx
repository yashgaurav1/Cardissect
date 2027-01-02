'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import { formatLap, type LapTimer } from '../../driving/lapTimer';
import { PROVING_CIRCUIT } from '../../driving/trackModel';

type StateRef = React.MutableRefObject<VehicleDynamicState>;

interface DrivingHudProps {
  cfg: DrivingVehicleConfig;
  stateRef: StateRef;
  timeRef: React.MutableRefObject<number>;
  rivals: { id: string; label: string; stateRef: StateRef }[];
  race: boolean;
  totalLaps: number;
  unit: 'kmh' | 'mph';
  timer?: LapTimer | null;
  /** In the driver's seat the car's own instruments do the reading. */
  ownDials?: boolean;
}

const SWEEP = 0.72; // share of the circle the dial covers
const R = 92;
const ROUND = 2 * Math.PI * R;
const BOX = 130;
/** Track seen from above, north up, drawn to fit. */
const MAP = (() => {
  const s = PROVING_CIRCUIT.samples;
  const [x0, x1] = [Math.min(...s.map((p) => p.x)), Math.max(...s.map((p) => p.x))];
  const [z0, z1] = [Math.min(...s.map((p) => p.z)), Math.max(...s.map((p) => p.z))];
  const k = (BOX - 16) / Math.max(x1 - x0, z1 - z0);
  // Left on the map is the driver's right on the straight, so mirror x
  const at = (x: number, z: number): [number, number] => [8 + (x1 - x) * k, 8 + (z1 - z) * k];
  const path = s.filter((_, i) => i % 4 === 0).map((p, i) => `${i ? 'L' : 'M'}${at(p.x, p.z).map((v) => v.toFixed(1)).join(' ')}`).join('') + 'Z';
  return { at, path, w: (x1 - x0) * k + 16, h: (z1 - z0) * k + 16 };
})();

/** Everything on this display is written straight to the page each frame, so it moves with the car and not behind it. */
export function DrivingHud({ cfg, stateRef, timeRef, rivals, race, totalLaps, unit, timer, ownDials = false }: DrivingHudProps) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef({ rivals, race, totalLaps, unit, timer });
  latest.current = { rivals, race, totalLaps, unit, timer };
  const ticks = useMemo(() => {
    const top = cfg.redlineRPM / 1000;
    const every = top > 12 ? 3 : 1;
    return Array.from({ length: Math.floor(top / every) + 1 }, (_, i) => i * every).map((k) => {
      const a = (0.25 + (1 - SWEEP) / 2 + (k / (top * 1.04)) * SWEEP) * 2 * Math.PI;
      return { k, x: (Math.cos(a) * 75).toFixed(1), y: (Math.sin(a) * 75).toFixed(1) };
    });
  }, [cfg.redlineRPM]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const find = (name: string) => el.querySelector<HTMLElement>(`[data-hud="${name}"]`);
    const ui = Object.fromEntries(['speed', 'unit', 'gear', 'plain', 'arc', 'dial', 'lap', 'last', 'best', 'status', 'gap', 'place', 'count', 'note', 'me', 'ahead', 'behind', 'hurt', 'go', 'stop'].map((n) => [n, find(n)])) as Record<string, HTMLElement | null>;
    const dots = Array.from(el.querySelectorAll<SVGElement>('[data-rival]'));
    const text = (n: string, v: string) => { const e = ui[n]; if (e && e.textContent !== v) e.textContent = v; };
    let frame = 0;
    let noteUntil = 0;
    let slow = 0;
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      const s = stateRef.current;
      const { rivals: others, race: racing, totalLaps: laps, unit: u, timer: clock } = latest.current;
      const now = timeRef.current;
      const gap = clock?.update(s, now) ?? null;
      const share = Math.min(1, s.rpm / (cfg.redlineRPM * 1.04));
      ui.arc?.setAttribute('stroke-dasharray', `${(share * SWEEP * ROUND).toFixed(1)} ${ROUND}`);
      ui.go?.setAttribute('x2', (24 + 38 * s.throttle).toFixed(1));
      ui.stop?.setAttribute('x2', (-24 - 38 * s.brake).toFixed(1));
      const shiftNow = cfg.gearRatios.length > 1 && s.rpm > cfg.redlineRPM * 0.93;
      ui.arc?.setAttribute('stroke', shiftNow ? '#f4efe3' : 'var(--accent-metal)');
      text('speed', String(Math.round(s.speedKMH * (u === 'mph' ? 0.621371 : 1))));
      text('unit', u === 'mph' ? 'mph' : 'km/h');
      text('gear', s.gear === 0 ? 'R' : s.speedMS < 0.3 && s.throttle < 0.05 ? 'N' : cfg.gearRatios.length === 1 ? 'D' : String(s.gear));
      if (ui.plain?.offsetParent) text('plain', `${ui.speed?.textContent} ${ui.unit?.textContent}, gear ${ui.gear?.textContent}`);
      const [x, y] = MAP.at(s.x, s.z);
      ui.me?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      others.forEach((o, i) => {
        const [ox, oy] = MAP.at(o.stateRef.current.x, o.stateRef.current.z);
        dots[i]?.setAttribute('transform', `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`);
      });
      if (t - slow < 60) return;
      slow = t;
      text('lap', s.lapStarted ? formatLap(now - s.lapStartSec) : formatLap(0));
      const status = racing ? '' : !s.lapStarted ? 'Lap starts at the line' : s.lapCounts ? '' : 'Off the road, lap not counted';
      text('status', status);
      text('last', formatLap(s.lastLapSec));
      text('best', formatLap(clock?.best?.time ?? s.bestLapSec));
      const g = ui.gap;
      if (g) {
        text('gap', gap === null || !s.lapCounts ? '' : `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(2)}`);
        g.style.color = gap !== null && gap <= 0 ? 'var(--text-ivory)' : 'var(--text-muted)';
      }
      if (racing) {
        text('place', String(1 + others.filter((o) => o.stateRef.current.progressScore > s.progressScore).length));
        // Time to the car in front and behind, at the speed of whichever is following
        const byGap = others.map((o) => ({ name: o.label, by: o.stateRef.current.progressScore - s.progressScore, v: o.stateRef.current.speedMS })).sort((p, q) => p.by - q.by);
        const secs = (by: number, v: number) => ((Math.abs(by) * PROVING_CIRCUIT.lengthM) / Math.max(12, v)).toFixed(1);
        const front = byGap.find((o) => o.by > 0);
        const back = byGap.filter((o) => o.by <= 0).pop();
        text('ahead', front ? `+${secs(front.by, s.speedMS)}  ${front.name}` : '');
        text('behind', back ? `−${secs(back.by, back.v)}  ${back.name}` : '');
        text('count', `Lap ${Math.min(s.lap, laps)} of ${laps}`);
      }
      const d = s.damage;
      const sides = (['front', 'rear', 'left', 'right'] as const).filter((k) => d[k] > 0.12);
      text('hurt', sides.length ? `Damage: ${sides.join(', ')}. R repairs it` : '');
      const note = ui.note;
      if (note) {
        if (clock?.fresh) {
          note.textContent = clock.fresh.gain === null ? `First lap, ${formatLap(clock.fresh.time)}` : `New best, ${formatLap(clock.fresh.time)}`;
          clock.fresh = null;
          noteUntil = t + 4200;
        }
        const facing = Math.sin(s.yaw) * PROVING_CIRCUIT.samples[Math.floor(s.trackS * PROVING_CIRCUIT.samples.length) % PROVING_CIRCUIT.samples.length].tx
          + Math.cos(s.yaw) * PROVING_CIRCUIT.samples[Math.floor(s.trackS * PROVING_CIRCUIT.samples.length) % PROVING_CIRCUIT.samples.length].tz;
        if (t > noteUntil && facing < -0.5 && s.speedMS > 4 && s.gear > 0) { note.textContent = 'Wrong way'; noteUntil = t + 300; }
        note.style.opacity = t < noteUntil ? '1' : '0';
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [cfg, stateRef, timeRef, rivals.length, race]);

  const shade = { textShadow: '0 1px 14px rgba(14,13,11,0.75), 0 0 2px rgba(14,13,11,0.6)' };
  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-20 select-none text-ivory" style={shade}>
      {/* Lap times, under the buttons: the name on the start gantry passes through the middle of the view */}
      <div className="absolute right-4 top-[72px] rounded-[22px] bg-[rgba(14,13,11,0.5)] px-5 pb-1.5 pt-1 text-right sm:right-5 sm:top-20">
        <p data-hud="plain" className={`hidden whitespace-nowrap pt-1 font-sans text-[20px] tabular-nums ${ownDials ? '[@media(pointer:coarse)]:block' : '[@media(pointer:coarse)_and_(orientation:portrait)]:block'}`}>0 km/h, gear N</p>
        {race && <p className="font-sans text-[13px]"><span data-hud="count">Lap 1</span></p>}
        <p className="font-mono text-[26px] leading-tight tabular-nums sm:text-[32px]" data-hud="lap">0:00.00</p>
        <p className="font-mono text-[17px] leading-6 tabular-nums empty:hidden" data-hud="gap" aria-label="Gap to your best lap" />
        <p className="whitespace-nowrap font-sans text-[14px] leading-6 empty:hidden" data-hud="status" />
        {!race && (
          <p className="mt-0.5 hidden whitespace-nowrap font-sans text-[13px] sm:block">
            Last <span className="font-mono tabular-nums" data-hud="last">–</span>
            <span className="inline-block w-4" />
            Best <span className="font-mono tabular-nums" data-hud="best">–</span>
          </p>
        )}
      </div>
      <p data-hud="note" role="status" className="absolute left-1/2 top-[24%] -translate-x-1/2 whitespace-nowrap font-serif text-4xl transition-opacity duration-500 sm:text-5xl" style={{ opacity: 0 }} />

      {race && (
        <p className="absolute left-5 top-20 font-serif leading-none sm:left-7 sm:top-24">
          <span className="text-6xl sm:text-7xl" data-hud="place">1</span>
          <span className="ml-1 text-2xl text-ivory-muted">/{rivals.length + 1}</span>
          <span className="mt-3 block whitespace-pre font-sans text-[14px] leading-6 tabular-nums" data-hud="ahead" />
          <span className="block whitespace-pre font-sans text-[14px] leading-6 tabular-nums text-ivory-muted" data-hud="behind" />
        </p>
      )}

      <p data-hud="hurt" className="absolute bottom-[148px] left-5 hidden rounded-full bg-[rgba(14,13,11,0.5)] px-4 py-1.5 font-sans text-[14px] empty:!hidden sm:block" />

      {/* Map */}
      <svg width={MAP.w} height={MAP.h} className="absolute bottom-7 left-7 hidden overflow-visible [@media(min-height:520px)_and_(min-width:640px)]:block" aria-hidden>
        <path d={MAP.path} fill="none" stroke="rgba(14,13,11,0.55)" strokeWidth={6} strokeLinejoin="round" />
        <path d={MAP.path} fill="none" stroke="rgba(241,239,232,0.85)" strokeWidth={2} strokeLinejoin="round" />
        {rivals.map((r) => <circle key={r.id} data-rival r={3.2} fill="#8b8778" stroke="#0E0D0B" />)}
        <circle data-hud="me" r={4.6} fill="var(--accent-metal-bright)" stroke="#0E0D0B" strokeWidth={1.4} />
      </svg>

      {/* Speed, gear and revs */}
      <div data-hud="dial" className={`${ownDials ? 'hidden' : '[@media(pointer:coarse)_and_(orientation:portrait)]:hidden'} absolute bottom-3 right-1/2 origin-bottom translate-x-1/2 sm:bottom-6 [@media(max-height:520px)]:bottom-2 [@media(max-height:520px)]:scale-[0.56] [@media(max-height:520px)_and_(pointer:coarse)]:right-[150px] [@media(max-height:520px)_and_(pointer:coarse)]:translate-x-0 [@media(pointer:fine)]:right-7 [@media(pointer:fine)]:translate-x-0`}>
        <div className="relative h-[150px] w-[150px] sm:h-[216px] sm:w-[216px]">
          <svg viewBox="-108 -108 216 216" className="absolute inset-0" aria-hidden>
            <circle r={104} fill="rgba(14,13,11,0.42)" />
            <g transform={`rotate(${90 + ((1 - SWEEP) / 2) * 360})`}>
              <circle r={R} fill="none" stroke="rgba(241,239,232,0.2)" strokeWidth={3} strokeDasharray={`${SWEEP * ROUND} ${ROUND}`} />
              <circle data-hud="arc" r={R} fill="none" stroke="var(--accent-metal)" strokeWidth={7} strokeDasharray={`0 ${ROUND}`} />
            </g>
            {/* What your feet are doing: brake to the left of the gear, throttle to the right */}
            {[-1, 1].map((d) => <line key={d} x1={d * 24} x2={d * 62} y1={79} y2={79} stroke="rgba(241,239,232,0.2)" strokeWidth={3} />)}
            <line data-hud="stop" x1={-24} x2={-24} y1={79} y2={79} stroke="#f4efe3" strokeWidth={3} />
            <line data-hud="go" x1={24} x2={24} y1={79} y2={79} stroke="#f4efe3" strokeWidth={3} />
            {cfg.powertrain !== 'EV' && ticks.map(({ k, x, y }) => (
              <text key={k} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={10} fill="rgba(241,239,232,0.72)" style={{ textShadow: 'none' }}>{k}</text>
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-sans text-[46px] font-light leading-none tracking-tight tabular-nums sm:text-[66px]" data-hud="speed">0</span>
            <span className="mt-1 font-sans text-[12px] text-ivory-muted sm:text-[13px]" data-hud="unit">km/h</span>
          </div>
          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 font-serif text-3xl leading-none sm:bottom-2 sm:text-[42px]" data-hud="gear">N</span>
        </div>
      </div>
    </div>
  );
}
