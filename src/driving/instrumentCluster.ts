import * as THREE from 'three';
import type { VehicleDynamicState } from './vehicleDynamics';
import type { DrivingVehicleConfig } from './vehicleConfig';

export const COCKPIT_COLORS = {
  dashAlcantara: '#1a1918',
  dashTrim: '#2a2826',
  carbonTrim: '#141416',
  aluSpoke: '#9da1a8',
  wheelRim: '#1f1e1d',
  topStripe: '#d4a62a',
  glassBezel: '#0c0d0f',
} as const;

export interface ClusterDisplayHandle {
  texture: THREE.CanvasTexture;
  draw: (state: VehicleDynamicState, cfg: DrivingVehicleConfig, unit: 'kmh' | 'mph', totalOdoKM: number, tripKM: number) => void;
  dispose: () => void;
}

export function createInstrumentClusterCanvas(): ClusterDisplayHandle {
  const w = 640;
  const h = 240;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  function draw(
    state: VehicleDynamicState,
    cfg: DrivingVehicleConfig,
    unit: 'kmh' | 'mph',
    totalOdoKM: number,
    tripKM: number
  ) {
    ctx.fillStyle = '#090a0c';
    ctx.fillRect(0, 0, w, h);

    // Subtle top border & shift-light LEDs
    const rpmFrac = Math.max(0, Math.min(1, state.rpm / Math.max(1, cfg.redlineRPM)));
    const ledCount = 9;
    for (let i = 0; i < ledCount; i++) {
      const thresh = 0.55 + (i / (ledCount - 1)) * 0.4;
      const lit = rpmFrac >= thresh;
      ctx.fillStyle = !lit ? '#1c1d21' : i < 4 ? '#38b35e' : i < 7 ? '#e2a325' : '#e0342b';
      ctx.fillRect(212 + i * 24, 10, 18, 6);
    }

    // Center Tachometer Arc (cx=320, cy=136, r=86)
    const cx = 320;
    const cy = 142;
    const r = 84;
    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    const spanA = endA - startA;

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1e2024';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();

    // Redline zone (last 12%)
    ctx.strokeStyle = '#c82d24';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA + spanA * 0.88, endA);
    ctx.stroke();

    // Active RPM sweep
    ctx.strokeStyle = rpmFrac > 0.88 ? '#ef4444' : '#e4e0d8';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + spanA * rpmFrac);
    ctx.stroke();

    // Fine tick marks & scale labels (0..9)
    const maxK = Math.max(6, Math.round(cfg.redlineRPM / 1000));
    ctx.fillStyle = '#9aa0a6';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= maxK; k++) {
      const a = startA + (k / maxK) * spanA;
      const x1 = cx + Math.cos(a) * (r - 12);
      const y1 = cy + Math.sin(a) * (r - 12);
      const x2 = cx + Math.cos(a) * (r - 4);
      const y2 = cy + Math.sin(a) * (r - 4);
      ctx.strokeStyle = k >= maxK - 1 ? '#e0342b' : '#7b8089';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const lx = cx + Math.cos(a) * (r - 22);
      const ly = cy + Math.sin(a) * (r - 22);
      ctx.fillText(String(k), lx, ly);
    }

    // Center Gear & Digital Speed
    const gearText =
      cfg.powertrain === 'EV'
        ? state.gear === 0 ? 'R' : 'D'
        : state.gear === 0 ? 'R' : `G${state.gear}`;
    ctx.fillStyle = '#d4a62a';
    ctx.font = '700 26px ui-monospace, monospace';
    ctx.fillText(gearText, cx, cy - 18);

    const spd = unit === 'mph' ? Math.round(state.speedKMH * 0.621371) : Math.round(state.speedKMH);
    ctx.fillStyle = '#f5f3ee';
    ctx.font = '700 40px ui-monospace, monospace';
    ctx.fillText(String(spd), cx, cy + 20);

    ctx.fillStyle = '#8b8f96';
    ctx.font = '500 11px ui-monospace, monospace';
    ctx.fillText(unit === 'mph' ? 'MPH' : 'KM/H', cx, cy + 48);

    // Left Gauge: Temps, Fuel, ABS / TC / Lights / Indicators
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7e838b';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('COOLANT', 22, 36);
    ctx.fillStyle = '#ece9e2';
    ctx.font = '600 18px ui-monospace, monospace';
    ctx.fillText(`${Math.round(state.engineTempC)}°C`, 22, 56);

    ctx.fillStyle = '#7e838b';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('OIL TEMP', 22, 88);
    ctx.fillStyle = '#ece9e2';
    ctx.font = '600 18px ui-monospace, monospace';
    ctx.fillText(`${Math.round(state.oilTempC)}°C`, 22, 108);

    ctx.fillStyle = '#7e838b';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(cfg.powertrain === 'EV' ? 'BATTERY' : 'FUEL', 22, 140);
    ctx.fillStyle = '#1f2226';
    ctx.fillRect(22, 152, 110, 8);
    ctx.fillStyle = state.fuelPct < 15 ? '#e0342b' : '#d4cfc4';
    ctx.fillRect(22, 152, Math.round(110 * (state.fuelPct / 100)), 8);

    // Status pills (ABS / TC / BRK / LGT / IND)
    const drawFlag = (label: string, x: number, y: number, active: boolean, warn = false) => {
      ctx.fillStyle = active ? (warn ? '#c82d24' : '#d4a62a') : '#1c1e22';
      ctx.fillRect(x, y, 36, 18);
      ctx.fillStyle = active ? '#090a0c' : '#555a63';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + 18, y + 10);
    };
    drawFlag('ABS', 22, 184, state.absActive, true);
    drawFlag('TC', 64, 184, state.tcActive, false);
    drawFlag('BRK', 106, 184, state.handbrake || state.brake > 0.2, true);
    drawFlag('◀', 148, 184, state.indicators === -1, false);
    drawFlag('▶', 190, 184, state.indicators === 1, false);

    // Right Gauge: Odometer, Trip, Lap & Best
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7e838b';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('SIMULATED ODO', w - 22, 36);
    ctx.fillStyle = '#ece9e2';
    ctx.font = '600 16px ui-monospace, monospace';
    ctx.fillText(`${totalOdoKM.toFixed(1)} km`, w - 22, 56);

    ctx.fillStyle = '#7e838b';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('TRIP A', w - 22, 88);
    ctx.fillStyle = '#ece9e2';
    ctx.font = '600 16px ui-monospace, monospace';
    ctx.fillText(`${tripKM.toFixed(2)} km`, w - 22, 108);

    ctx.fillStyle = '#7e838b';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(`LAP ${state.lap}`, w - 22, 142);
    ctx.fillStyle = '#d4a62a';
    ctx.font = '600 16px ui-monospace, monospace';
    ctx.fillText(state.bestLapSec !== null ? `${state.bestLapSec.toFixed(2)}s` : '--:--', w - 22, 162);

    ctx.fillStyle = '#7e838b';
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.fillText(`${Math.round(state.rpm)} RPM`, w - 22, 198);

    texture.needsUpdate = true;
  }

  return {
    texture,
    draw,
    dispose: () => texture.dispose(),
  };
}
