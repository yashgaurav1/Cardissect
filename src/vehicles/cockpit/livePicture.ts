import * as THREE from 'three';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import { CLUSTER, DIALS } from './dashboard';
import type { DialKind, ScreenKind } from './cockpitStyle';

/** What the instruments read. The driving simulation has all of it; a parked car reads zero. */
export type DialReading = Pick<VehicleDynamicState, 'rpm' | 'gear' | 'speedKMH' | 'throttle' | 'engineTempC' | 'oilTempC' | 'fuelPct' | 'absActive' | 'tcActive' | 'handbrake' | 'indicators' | 'lap' | 'bestLapSec' | 'distanceM'>;
export const PARKED: DialReading = { rpm: 0, gear: -1, speedKMH: 0, throttle: 0, engineTempC: 20, oilTempC: 20, fuelPct: 100, absActive: false, tcActive: false, handbrake: false, indicators: 0, lap: 1, bestLapSec: null, distanceM: 0 };

const SIZE = 1024;
const INK = '#ece6d8';
const DIM = '#8f897d';
const LINE = '#37342f';
const RED = '#c4432f';
const AMBER = '#d9a441';
const A0 = Math.PI * 0.75;
const SWEEP = Math.PI * 1.5;

export interface LivePicture { texture: THREE.CanvasTexture; draw: (s: DialReading, unit: 'kmh' | 'mph') => void; dispose: () => void }

/** One picture holding the instrument panel, four small gauges and the centre screen, drawn to suit the car's style. */
export function createLivePicture(dials: DialKind, screen: ScreenKind, cfg: DrivingVehicleConfig): LivePicture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const css = getComputedStyle(document.body);
  const face = (name: string, or: string) => css.getPropertyValue(name).trim() || or;
  const serif = `${face('--font-instrument-serif', 'Georgia')}, Georgia, serif`;
  const sans = `${face('--font-inter', 'Helvetica')}, Helvetica, sans-serif`;
  const electric = cfg.powertrain === 'EV';

  const text = (t: string, x: number, y: number, px: number, color = INK, weight = 500, align: CanvasTextAlign = 'center', family = sans) => {
    ctx.font = `${weight} ${px}px ${family}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(t, x, y);
  };
  const ring = (x: number, y: number, r: number, from: number, to: number, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, from, to);
    ctx.stroke();
  };
  const spoke = (x: number, y: number, a: number, r0: number, r1: number, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  };
  const needle = (x: number, y: number, a: number, r: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.028);
    ctx.lineTo(r * 0.86, -r * 0.01);
    ctx.lineTo(r * 0.86, r * 0.01);
    ctx.lineTo(-r * 0.2, r * 0.028);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#1a1917';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  };

  interface Dial { max: number; step: number; label: string; red?: number; light?: boolean; scale?: number }
  const dial = (x: number, y: number, r: number, value: number, d: Dial) => {
    const paper = d.light ? '#d8d0bd' : '#0d0c0b';
    const ink = d.light ? '#1d1a16' : INK;
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    const at = (v: number) => A0 + (v / d.max) * SWEEP;
    if (d.red) ring(x, y, r * 0.93, at(d.red), A0 + SWEEP, RED, r * 0.05);
    const steps = Math.round(d.max / d.step);
    for (let i = 0; i <= steps * 5; i++) {
      const big = i % 5 === 0;
      spoke(x, y, at((i / 5) * d.step), r * (big ? 0.84 : 0.9), r * 0.96, d.red && (i / 5) * d.step >= d.red ? RED : ink, r * (big ? 0.02 : 0.01));
    }
    const every = steps > 11 ? 2 : 1;
    for (let i = 0; i <= steps; i += every) { const a = at(i * d.step); text(String(Math.round(i * d.step * (d.scale ?? 1))), x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, r * (steps > 9 && every === 1 ? 0.15 : 0.165), ink, 500); }
    text(d.label, x, y + r * 0.46, r * 0.105, d.light ? '#5d564a' : DIM, 500);
    needle(x, y, at(Math.max(0, Math.min(d.max * 1.01, value))), r, d.light ? '#8d2d20' : '#dd5a38');
  };

  const mph = (unit: string) => unit === 'mph';
  const speedOf = (s: DialReading, unit: string) => s.speedKMH * (mph(unit) ? 0.621371 : 1);
  const topOf = (unit: string) => { const top = cfg.topSpeedKMH * (mph(unit) ? 0.621371 : 1); const step = top > 260 ? 40 : 20; return { step, max: Math.ceil((top + 12) / step) * step }; };
  const revTop = Math.ceil((cfg.redlineRPM + 400) / 1000);
  const gearOf = (s: DialReading) => (s.gear < 0 ? (electric ? 'P' : 'N') : s.gear === 0 ? 'R' : electric ? 'D' : String(s.gear));
  const M = SIZE / CLUSTER.w; // pixels per metre on the panel
  const [W, H] = [SIZE, CLUSTER.h * M];
  const revs = (x: number, y: number, r: number, s: DialReading, light = false) => electric
    ? dial(x, y, r, s.throttle * 100, { max: 100, step: 20, label: 'power %', light })
    : dial(x, y, r, s.rpm / 1000, { max: revTop, step: 1, label: 'rpm ×1000', red: cfg.redlineRPM / 1000, light });

  const lamps = (s: DialReading, x: number, y: number, gap: number) => {
    const set: [boolean, string, string][] = [[s.indicators === -1, '◀', '#57a86b'], [s.absActive, 'ABS', AMBER], [s.tcActive, 'TC', AMBER], [s.handbrake, 'P', RED], [s.indicators === 1, '▶', '#57a86b']];
    set.forEach(([on, label, color], i) => { if (on) text(label, x + (i - 2) * gap, y, 20, color, 700); });
  };

  const cluster = (s: DialReading, unit: 'kmh' | 'mph') => {
    ctx.fillStyle = '#070707';
    ctx.fillRect(0, 0, W, H + 2);
    const [cx, cy] = [W / 2, H / 2];
    const speed = Math.round(speedOf(s, unit));
    const unitName = mph(unit) ? 'mph' : 'km/h';
    if (dials === 'vintage' || dials === 'analog' || dials === 'grand') {
      const places = DIALS[dials].map(([x, y, r]) => [cx + x * M, cy - y * M, r * M] as const);
      const light = dials === 'grand';
      if (dials === 'analog') {
        revs(...places[0], s);
        text(gearOf(s), places[0][0], places[0][1] + places[0][2] * 0.74, 50, INK, 500, 'center', serif);
        dial(...places[1], speedOf(s, unit), { ...topOf(unit), label: unitName });
        dial(...places[2], s.oilTempC, { max: 160, step: 40, label: 'oil °C', red: 130 });
      } else {
        dial(...places[0], speedOf(s, unit), { ...topOf(unit), label: unitName, light });
        revs(...places[1], s, light);
        if (places[2]) {
          ctx.fillStyle = '#12110f';
          ctx.beginPath();
          ctx.arc(...places[2], 0, Math.PI * 2);
          ctx.fill();
          text(gearOf(s), places[2][0], places[2][1] - 12, 92, INK, 400, 'center', serif);
          text(`${Math.round(s.engineTempC)} °C`, places[2][0], places[2][1] + 58, 22, DIM);
        } else text(gearOf(s), cx, cy + H * 0.36, 46, INK, 400, 'center', serif);
      }
      lamps(s, cx, 20, 46);
      return;
    }
    const k = electric ? s.throttle : Math.max(0, Math.min(1, s.rpm / cfg.redlineRPM));
    if (dials === 'race') {
      const n = 15;
      const [x0, x1] = [W * 0.19, W * 0.81];
      for (let i = 0; i < n; i++) {
        const on = k > 0.5 + (i / n) * 0.48;
        ctx.fillStyle = !on ? '#1b1a18' : i < 6 ? '#5fae73' : i < 11 ? AMBER : RED;
        ctx.beginPath();
        ctx.arc(x0 + (i / (n - 1)) * (x1 - x0), 36, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      text(gearOf(s), cx, cy + 34, 250, k > 0.96 ? RED : INK, 600);
      text(String(speed), W * 0.33, cy - 8, 92, INK, 600);
      text(unitName, W * 0.33, cy + 56, 26, DIM);
      text(electric ? `${Math.round(k * 100)}` : String(Math.round(s.rpm / 50) * 50), W * 0.68, cy - 8, 62, INK, 600);
      text(electric ? 'power %' : 'rpm', W * 0.68, cy + 56, 26, DIM);
      text(`Oil ${Math.round(s.oilTempC)}°`, W * 0.33, H - 46, 32, s.oilTempC > 130 ? RED : DIM);
      text(`Water ${Math.round(s.engineTempC)}°`, W * 0.68, H - 46, 32, s.engineTempC > 110 ? RED : DIM);
      lamps(s, cx, H - 20, 44);
      return;
    }
    // One wide screen: a rev sweep round the speed, with quiet columns either side
    const r = H * 0.43;
    const y = cy + 12;
    ring(cx, y, r, A0, A0 + SWEEP, LINE, 12);
    if (!electric) ring(cx, y, r, A0 + SWEEP * 0.93, A0 + SWEEP, '#6b2a20', 12);
    if (k > 0.004) ring(cx, y, r, A0, A0 + SWEEP * k, k > 0.93 && !electric ? RED : INK, 12);
    const marks = electric ? 10 : Math.round(cfg.redlineRPM / 1000);
    for (let i = 0; i <= marks; i++) {
      const a = A0 + Math.min(1, electric ? i / 10 : (i * 1000) / cfg.redlineRPM) * SWEEP;
      spoke(cx, y, a, r - 24, r - 12, DIM, 3);
      if (marks < 12 || i % 2 === 0) text(String(electric ? i * 10 : i), cx + Math.cos(a) * (r - 42), y + Math.sin(a) * (r - 42), 20, DIM);
    }
    text(String(speed), cx, y - 6, 112, INK, 500);
    text(unitName, cx, y + 58, 24, DIM);
    text(gearOf(s), cx, y + 118, 66, INK, 400, 'center', serif);
    const row = (x: number, yy: number, label: string, value: string, align: CanvasTextAlign, color = INK) => { text(label, x, yy - 24, 24, DIM, 500, align); text(value, x, yy + 12, 40, color, 500, align); };
    row(150, cy - 48, 'Coolant', `${Math.round(s.engineTempC)} °C`, 'left', s.engineTempC > 110 ? RED : INK);
    row(118, cy + 50, 'Oil', `${Math.round(s.oilTempC)} °C`, 'left', s.oilTempC > 130 ? RED : INK);
    text(electric ? 'Battery' : 'Fuel', 118, cy + 118, 24, DIM, 500, 'left');
    ctx.fillStyle = LINE;
    ctx.fillRect(118, cy + 140, 170, 8);
    ctx.fillStyle = s.fuelPct < 12 ? RED : INK;
    ctx.fillRect(118, cy + 140, 170 * (s.fuelPct / 100), 8);
    row(W - 150, cy - 48, 'Trip', `${(s.distanceM / 1000).toFixed(1)} km`, 'right');
    row(W - 118, cy + 50, 'Lap', String(s.lap), 'right');
    row(W - 118, cy + 142, 'Best', s.bestLapSec === null ? '–' : lapTime(s.bestLapSec), 'right');
    lamps(s, cx, 22, 46);
  };

  const gauges = (s: DialReading) => {
    const all: [number, number, string][] = [[s.engineTempC / 130, 0.85, 'water'], [s.oilTempC / 160, 0.82, 'oil'], [s.fuelPct / 100, 2, electric ? 'charge' : 'fuel'], [s.rpm > 300 || electric ? 0.72 : 0.5, 2, 'volts']];
    all.forEach(([k, red, label], i) => {
      const [x, y, r] = [(i * 0.11 + 0.055) * SIZE, (0.405 + 0.055) * SIZE, 0.0545 * SIZE];
      ctx.fillStyle = '#0d0c0b';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      for (let j = 0; j <= 8; j++) spoke(x, y, A0 + (j / 8) * SWEEP, r * (j % 4 ? 0.8 : 0.68), r * 0.9, j / 8 >= red ? RED : INK, j % 4 ? 1.5 : 3);
      text(label, x, y + r * 0.56, 13, DIM);
      needle(x, y, A0 + Math.max(0, Math.min(1, k)) * SWEEP, r * 0.9, '#dd5a38');
    });
  };

  const centre = (s: DialReading) => {
    const y0 = 0.52 * SIZE;
    const tall = screen === 'tall';
    const [w, h] = [tall ? 0.345 * SIZE : SIZE, 0.48 * SIZE];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y0, w, h);
    ctx.clip();
    ctx.fillStyle = '#0c0b0a';
    ctx.fillRect(0, y0, w, h);
    const bar = (label: string, value: string, k: number, x: number, y: number, len: number, px: number) => {
      text(label, x, y, px, DIM, 500, 'left');
      text(value, x + len, y, px, INK, 500, 'right');
      ctx.fillStyle = LINE;
      ctx.fillRect(x, y + px, len, 4);
      ctx.fillStyle = INK;
      ctx.fillRect(x, y + px, len * Math.max(0, Math.min(1, k)), 4);
    };
    const rows: [string, string, number][] = [['Oil', `${Math.round(s.oilTempC)} °C`, s.oilTempC / 160], ['Coolant', `${Math.round(s.engineTempC)} °C`, s.engineTempC / 130], [electric ? 'Battery' : 'Fuel', `${Math.round(s.fuelPct)} %`, s.fuelPct / 100]];
    const name = cfg.model;
    if (tall) {
      const px = Math.min(44, (w - 48) / Math.max(1, name.length * 0.42));
      text(name, 24, y0 + 54, px, INK, 400, 'left', serif);
      rows.forEach(([a, b, k], i) => bar(a, b, k, 24, y0 + 140 + i * 92, w - 48, 25));
      text(`Lap ${s.lap}`, 24, y0 + h - 44, 25, DIM, 500, 'left');
      text(s.bestLapSec === null ? '–' : lapTime(s.bestLapSec), w - 24, y0 + h - 44, 25, INK, 500, 'right');
    } else {
      text(name, 60, y0 + 88, Math.min(84, 1800 / Math.max(10, name.length)), INK, 400, 'left', serif);
      text(`Lap ${s.lap}`, 60, y0 + 200, 34, DIM, 500, 'left');
      text(s.bestLapSec === null ? '–' : lapTime(s.bestLapSec), 60, y0 + 256, 58, INK, 500, 'left');
      text('Best lap', 60, y0 + 312, 28, DIM, 500, 'left');
      rows.forEach(([a, b, k], i) => bar(a, b, k, W * 0.52, y0 + 190 + i * 96, W * 0.48 - 60, 32));
    }
    ctx.restore();
  };

  return {
    texture,
    draw: (s, unit) => { cluster(s, unit); gauges(s); if (screen !== 'none') centre(s); texture.needsUpdate = true; },
    dispose: () => texture.dispose(),
  };
}

const lapTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
