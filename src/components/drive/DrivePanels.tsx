'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { AIDifficulty } from '../../driving/aiDriver';
import { ENVIRONMENT_ORDER, ENVIRONMENT_PROFILES, type EnvironmentProfileId } from '../../driving/environmentProfiles';
import { formatLap } from '../../driving/lapTimer';
import type { DriveCameraMode, DriveQualityTier } from './CircuitCanvas';

export interface DriveSettings {
  sound: boolean;
  light: EnvironmentProfileId;
  camera: DriveCameraMode;
  quality: DriveQualityTier;
  unit: 'kmh' | 'mph';
  level: AIDifficulty;
  laps: number;
}
type Change = (patch: Partial<DriveSettings>) => void;

export const CAMERA_NAMES: Record<DriveCameraMode, string> = { chase: 'Behind', close: 'Close behind', hood: 'Front bumper', cockpit: "Driver's seat", cinematic: 'Circling' };
const main = 'inline-flex min-h-12 items-center justify-center bg-ivory px-7 font-sans text-[15px] font-medium text-background transition-colors hover:bg-titanium-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ivory';
const plain = 'inline-flex min-h-12 items-center justify-center border border-[rgba(241,239,232,0.30)] px-6 font-sans text-[15px] text-ivory transition-colors hover:border-ivory';

function Choice<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border-t border-[rgba(241,239,232,0.15)] py-2.5">
      <span className="w-24 shrink-0 font-sans text-[14px] text-ivory-muted">{label}</span>
      {options.map(([v, name]) => (
        <button
          key={String(v)} type="button" role="radio" aria-checked={v === value} onClick={() => onPick(v)}
          className={`min-h-8 border-b font-sans text-[14px] transition-colors ${v === value ? 'border-titanium text-ivory' : 'border-transparent text-ivory-muted hover:text-ivory'}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const LIGHTS = ENVIRONMENT_ORDER.map((id): [EnvironmentProfileId, string] => [id, ENVIRONMENT_PROFILES[id].label]);
const KEYS: [string, string][] = [['W S', 'Go and brake'], ['A D', 'Steer'], ['Space', 'Handbrake'], ['Z X', 'Change gear'], ['C', 'Camera'], ['R', 'Back on track'], ['Esc', 'Pause']];

const Controls = () => (
  <dl className="grid grid-cols-2 gap-x-5 gap-y-2 font-sans text-[13px] text-ivory-muted sm:grid-cols-[repeat(4,auto)] [@media(pointer:coarse)]:hidden">
    {KEYS.map(([k, what]) => <div key={k} className="flex gap-2 whitespace-nowrap"><dt className="font-mono text-ivory">{k}</dt><dd>{what}</dd></div>)}
  </dl>
);

/** Shown while the camera circles the car on the grid. Starting from a click also lets the browser play sound. */
export function StartPanel({ make, model, ready, best, rivals, settings, onChange, onStart }: {
  make: string; model: string; ready: boolean; best: number | null; rivals: string[]; settings: DriveSettings; onChange: Change; onStart: (race: boolean) => void;
}) {
  return (
    <section aria-label="Start driving" className="animate-fade fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-background via-[rgba(14,13,11,0.80)] to-transparent px-5 pb-7 pt-24 sm:px-10 sm:pb-10 [@media(max-height:520px)]:pb-4">
      <div className="mx-auto grid max-w-6xl items-end gap-x-16 gap-y-6 lg:grid-cols-[1fr_480px] [@media(max-height:520px)]:sm:grid-cols-2 [@media(max-height:520px)]:sm:gap-x-8">
        <div>
          <h1 className="font-serif text-5xl leading-[0.95] text-ivory [@media(min-height:520px)]:sm:text-7xl">{make} <em className="italic">{model}</em></h1>
          <p className="mt-3 max-w-md font-sans text-[15px] leading-relaxed text-ivory-muted">
            {best ? <>Your best lap is <span className="font-mono text-ivory">{formatLap(best)}</span>.</> : 'Three kilometres, twelve corners. Set a lap, then beat it.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className={`${main} disabled:opacity-60`} disabled={!ready} onClick={() => onStart(false)} data-start>{ready ? 'Start the engine' : 'Preparing the track'}</button>
            <button type="button" className={`${plain} disabled:opacity-60`} disabled={!ready} onClick={() => onStart(true)}>Race {rivals.length} rivals</button>
          </div>
        </div>
        <div>
          <Choice label="Light" value={settings.light} options={LIGHTS} onPick={(light) => onChange({ light })} />
          <Choice label="Rivals" value={settings.level} options={[['beginner', 'Gentle'], ['intermediate', 'Quick'], ['expert', 'Relentless']]} onPick={(level) => onChange({ level })} />
          <div className="hidden border-t border-[rgba(241,239,232,0.15)] pt-4 sm:block"><Controls /></div>
        </div>
      </div>
      <p className="mx-auto mt-5 max-w-6xl [@media(max-height:520px)]:mt-2 font-sans text-[12px] text-ivory-muted">
        Power, weight, gearing and the time to 100 km/h follow this car&apos;s record. Grip and balance are our estimates.
      </p>
    </section>
  );
}

function Sheet({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => { first.current?.querySelector<HTMLElement>('button')?.focus(); }, []);
  return (
    <div role="dialog" aria-modal="true" className="animate-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[rgba(14,13,11,0.80)] p-5 backdrop-blur-sm">
      <div ref={first} className="my-auto w-full max-w-xl">
        <h2 className="font-serif text-5xl leading-none text-ivory">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function PausePanel({ slug, race, fps, settings, onChange, onResume, onTrack, onRestart }: {
  slug: string; race: boolean; fps: number | null; settings: DriveSettings; onChange: Change; onResume: () => void; onTrack: () => void; onRestart: () => void;
}) {
  return (
    <Sheet title="Paused">
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className={main} onClick={onResume}>Resume</button>
        <button type="button" className={plain} onClick={onTrack}>Back on track</button>
        <button type="button" className={plain} onClick={onRestart}>Restart {race ? 'race' : ''}</button>
      </div>
      <div className="mt-7 border-b border-[rgba(241,239,232,0.15)]">
        <Choice label="Camera" value={settings.camera} options={(Object.keys(CAMERA_NAMES) as DriveCameraMode[]).map((k) => [k, CAMERA_NAMES[k]])} onPick={(camera) => onChange({ camera })} />
        <Choice label="Light" value={settings.light} options={LIGHTS} onPick={(light) => onChange({ light })} />
        <Choice label="Sound" value={settings.sound ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]} onPick={(v) => onChange({ sound: v === 'on' })} />
        <Choice label="Detail" value={settings.quality} options={[['high', 'High'], ['balanced', 'Medium'], ['performance', 'Low']]} onPick={(quality) => onChange({ quality })} />
        <Choice label="Speed in" value={settings.unit} options={[['kmh', 'km/h'], ['mph', 'mph']]} onPick={(unit) => onChange({ unit })} />
      </div>
      <div className="mt-5"><Controls /></div>
      <p className="mt-6 flex justify-between font-sans text-[14px] text-ivory-muted">
        <Link href={`/car/${slug}`} className="underline underline-offset-4 hover:text-ivory">Leave and take this car apart</Link>
        {fps !== null && <span className="font-mono text-[12px]">{fps} frames a second</span>}
      </p>
    </Sheet>
  );
}

const PLACE = ['First', 'Second', 'Third', 'Fourth'];

export function FinishPanel({ slug, place, total, best, rows, onAgain, onFree }: {
  slug: string; place: number; total: number | null; best: number | null; rows: { label: string; time: number | null; me: boolean }[]; onAgain: () => void; onFree: () => void;
}) {
  return (
    <Sheet title={<em className="italic">{PLACE[place - 1]}</em>}>
      <p className="mt-3 font-sans text-[15px] text-ivory-muted">
        Race time <span className="font-mono text-ivory">{formatLap(total)}</span>, best lap <span className="font-mono text-ivory">{formatLap(best)}</span>.
      </p>
      <ol className="mt-5 border-b border-[rgba(241,239,232,0.15)]">
        {rows.map((r, i) => (
          <li key={r.label + i} className={`flex items-baseline gap-4 border-t border-[rgba(241,239,232,0.15)] py-2.5 font-sans text-[15px] ${r.me ? 'text-ivory' : 'text-ivory-muted'}`}>
            <span className="w-5 font-mono">{i + 1}</span><span className="flex-1">{r.label}{r.me && ' (you)'}</span><span className="font-mono">{r.time === null ? 'still racing' : formatLap(r.time)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className={main} onClick={onAgain}>Race again</button>
        <button type="button" className={plain} onClick={onFree}>Drive alone</button>
        <Link href={`/car/${slug}`} className={plain}>Take it apart</Link>
      </div>
    </Sheet>
  );
}
