'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { AIDifficulty } from '../../driving/aiDriver';
import { ENVIRONMENT_ORDER, ENVIRONMENT_PROFILES, type EnvironmentProfileId } from '../../driving/environmentProfiles';
import { formatLap } from '../../driving/lapTimer';
import { Segmented } from '../Segmented';
import type { Handling } from '../../driving/handling';
import type { DriveCameraMode, DriveQualityTier } from './CircuitCanvas';
import { askForTilt, type SteerWith } from './useDriveInput';

export interface DriveSettings {
  sound: boolean;
  light: EnvironmentProfileId;
  camera: DriveCameraMode;
  quality: DriveQualityTier;
  unit: 'kmh' | 'mph';
  level: AIDifficulty;
  laps: number;
  handling: Handling;
  steerWith: SteerWith;
  guide: boolean;
}
type Change = (patch: Partial<DriveSettings>) => void;

export const CAMERA_NAMES: Record<DriveCameraMode, string> = { chase: 'Behind', close: 'Close behind', hood: 'Front bumper', cockpit: "Driver's seat", cinematic: 'Circling' };
const main = 'inline-flex min-h-12 items-center justify-center rounded-full bg-ivory px-7 font-sans text-[15px] font-medium text-background transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ivory';
const plain = 'inline-flex min-h-12 items-center justify-center rounded-full border border-[rgba(241,239,232,0.30)] px-6 font-sans text-[15px] text-ivory transition-colors hover:border-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ivory';

/** A named switch. `row` sets the name beside it, for the pause sheet; otherwise it stands above. */
function Choice<T extends string | number>({ label, value, options, onPick, row = false }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void; row?: boolean }) {
  return (
    <div className={row ? 'grid grid-cols-[76px_1fr] items-center gap-x-3 py-1 sm:grid-cols-[104px_1fr] sm:gap-x-6 sm:py-1.5' : 'grid min-w-0 grid-cols-[76px_1fr] items-center gap-x-3 sm:block'}>
      <p aria-hidden className={`font-sans text-[13px] text-[rgba(241,239,232,0.72)] ${row ? '' : 'sm:mb-1.5 sm:pl-1'}`}>{label}</p>
      <div><Segmented label={label} value={value} options={options} onPick={onPick} /></div>
    </div>
  );
}

const LIGHTS = ENVIRONMENT_ORDER.map((id): [EnvironmentProfileId, string] => [id, ENVIRONMENT_PROFILES[id].label]);
const HANDLING: [Handling, string][] = [['assisted', 'Assisted'], ['sport', 'Sport'], ['real', 'Real']];
const HANDLING_SAYS: Record<Handling, string> = {
  assisted: 'Assisted brakes for corners and helps you hold the road.',
  sport: 'Sport turns harder than the real car. The pedals are yours.',
  real: 'Real holds only what the tyres would. Brake early.',
};
const PAD_KEYS: [string, string][] = [['Left stick', 'Steer'], ['Right trigger', 'Go'], ['Left trigger', 'Brake'], ['Bottom button', 'Handbrake'], ['Shoulders', 'Change gear'], ['Top button', 'Camera'], ['Left button', 'Back on track'], ['Menu', 'Pause']];
const KEYS: [string, string][] = [['W S', 'Go and brake'], ['A D', 'Steer'], ['Space', 'Handbrake'], ['Z X', 'Change gear'], ['C', 'Camera'], ['R', 'Back on track'], ['Esc', 'Pause']];

/** Only the ways to steer that this device has. */
function Steering({ value, touch, row, onPick }: { value: SteerWith; touch: boolean; row?: boolean; onPick: (v: SteerWith) => void }) {
  const [refused, setRefused] = useState(false);
  const pick = async (v: SteerWith) => {
    setRefused(false);
    if (v !== 'tilt' || (await askForTilt())) onPick(v);
    else setRefused(true);
  };
  return (
    <div>
      <Choice row={row} label="Steer with" value={value} options={touch ? [['wheel', 'Wheel'], ['tilt', 'Tilt']] : [['keys', 'Keys'], ['mouse', 'Mouse']]} onPick={(v) => void pick(v)} />
      {refused && <p role="status" className="mt-2 max-w-xs font-sans text-[13px] leading-snug text-ivory">This phone did not share its tilt, so the wheel stays. Motion access can be allowed in the browser&apos;s settings.</p>}
    </div>
  );
}

const Controls = ({ pad }: { pad: boolean }) => (
  <dl className={`flex flex-wrap gap-x-6 gap-y-2 font-sans text-[13px] text-[rgba(241,239,232,0.72)] ${pad ? '' : '[@media(pointer:coarse)]:hidden'}`}>
    {(pad ? PAD_KEYS : KEYS).map(([k, what]) => <div key={k} className="flex gap-2 whitespace-nowrap"><dt className={pad ? 'text-ivory' : 'font-mono text-ivory'}>{k}</dt><dd>{what}</dd></div>)}
  </dl>
);

/** Shown while the camera circles the car on the grid. Starting from a click also lets the browser play sound. */
export function StartPanel({ make, model, ready, best, rivals, settings, touch, pad, onChange, onStart }: {
  touch: boolean; pad: boolean; make: string; model: string; ready: boolean; best: number | null; rivals: string[]; settings: DriveSettings; onChange: Change; onStart: (race: boolean) => void;
}) {
  return (
    <section aria-label="Start driving" className="animate-fade fixed inset-x-0 bottom-0 z-40 max-h-[100dvh] overflow-y-auto bg-gradient-to-t from-background via-[rgba(14,13,11,0.86)] to-transparent px-5 pb-6 pt-16 sm:px-10 sm:pb-8 [@media(max-height:520px)]:pb-4 [@media(max-height:520px)]:pt-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <h1 className="font-serif text-5xl leading-[0.95] text-ivory [@media(min-height:620px)]:sm:text-7xl">{make} <em className="italic">{model}</em></h1>
            <p className="mt-2.5 font-sans text-[15px] text-[rgba(241,239,232,0.78)] [@media(max-height:520px)]:hidden">
              {best ? <>Your best lap is <span className="font-mono text-ivory">{formatLap(best)}</span>.</> : 'Three kilometres, twelve corners.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={`${plain} disabled:opacity-60`} disabled={!ready} onClick={() => onStart(true)}>Race {rivals.length} rivals</button>
            <button type="button" className={`${main} disabled:opacity-60`} disabled={!ready} onClick={() => onStart(false)} data-start>{ready ? 'Start the engine' : 'Preparing the track'}</button>
          </div>
        </div>
        <div className="mt-6 flex flex-col justify-between gap-x-8 sm:flex-row sm:flex-wrap gap-y-2 border-t sm:gap-y-4 border-[rgba(241,239,232,0.15)] pt-5 [@media(max-height:520px)]:mt-4 [@media(max-height:520px)]:gap-y-2 [@media(max-height:520px)]:pt-3">
          <Choice label="Handling" value={settings.handling} options={HANDLING} onPick={(handling) => onChange({ handling, guide: handling !== 'real' })} />
          <Steering value={settings.steerWith} touch={touch} onPick={(steerWith) => onChange({ steerWith })} />
          <div className="[@media(max-height:520px)]:hidden"><Choice label="Light" value={settings.light} options={LIGHTS} onPick={(light) => onChange({ light })} /></div>
          <Choice label="Rivals" value={settings.level} options={[['beginner', 'Gentle'], ['intermediate', 'Quick'], ['expert', 'Relentless']]} onPick={(level) => onChange({ level })} />
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-x-10 gap-y-3 font-sans text-[13px] text-[rgba(241,239,232,0.72)] [@media(max-height:520px)]:hidden">
          <p aria-live="polite" className="text-ivory">{HANDLING_SAYS[settings.handling]}</p>
          <div className="hidden sm:block"><Controls pad={pad} /></div>
        </div>
        <p className="mt-3 font-sans text-[12px] text-[rgba(241,239,232,0.6)] [@media(max-height:520px)]:hidden">
          Power, weight, gearing and the time to 100 km/h follow this car&apos;s record. Grip and balance are our estimates.
        </p>
      </div>
    </section>
  );
}

function Sheet({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => { first.current?.querySelector<HTMLElement>('button')?.focus(); }, []);
  return (
    <div role="dialog" aria-modal="true" className="animate-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[rgba(14,13,11,0.80)] p-5 backdrop-blur-sm">
      <div ref={first} className="my-auto w-full max-w-[640px]">
        <h2 className="font-serif text-5xl leading-none text-ivory">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function PausePanel({ slug, race, fps, settings, touch, pad, onChange, onResume, onTrack, onRestart }: {
  touch: boolean; pad: boolean; slug: string; race: boolean; fps: number | null; settings: DriveSettings; onChange: Change; onResume: () => void; onTrack: () => void; onRestart: () => void;
}) {
  return (
    <Sheet title="Paused">
      <div className="mt-6 flex flex-wrap gap-2 sm:gap-3">
        <button type="button" className={main} onClick={onResume}>Resume</button>
        <button type="button" className={plain} onClick={onTrack}>Back on track</button>
        <button type="button" className={plain} onClick={onRestart}>Restart {race ? 'race' : ''}</button>
      </div>
      <div className="mt-7 border-y border-[rgba(241,239,232,0.15)] py-3">
        {!race && <Choice row label="Handling" value={settings.handling} options={HANDLING} onPick={(handling) => onChange({ handling, guide: handling !== 'real' })} />}
        <Steering row value={settings.steerWith} touch={touch} onPick={(steerWith) => onChange({ steerWith })} />
        <Choice row label="Guide line" value={settings.guide ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]} onPick={(v) => onChange({ guide: v === 'on' })} />
        <Choice row label="Camera" value={settings.camera} options={(Object.keys(CAMERA_NAMES) as DriveCameraMode[]).map((k) => [k, CAMERA_NAMES[k]])} onPick={(camera) => onChange({ camera })} />
        <Choice row label="Light" value={settings.light} options={LIGHTS} onPick={(light) => onChange({ light })} />
        <Choice row label="Sound" value={settings.sound ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]} onPick={(v) => onChange({ sound: v === 'on' })} />
        <Choice row label="Detail" value={settings.quality} options={[['high', 'High'], ['balanced', 'Medium'], ['performance', 'Low']]} onPick={(quality) => onChange({ quality })} />
        <Choice row label="Speed in" value={settings.unit} options={[['kmh', 'km/h'], ['mph', 'mph']]} onPick={(unit) => onChange({ unit })} />
      </div>
      <div className="mt-5"><Controls pad={pad} /></div>
      <p className="mt-6 flex justify-between font-sans text-[14px] text-ivory-muted">
        <Link href={`/car/${slug}`} className="underline underline-offset-4 hover:text-ivory">Leave the track and open this car</Link>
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
        <Link href={`/car/${slug}`} className={plain}>Open the car</Link>
      </div>
    </Sheet>
  );
}
