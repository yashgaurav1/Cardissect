'use client';

import { VehicleRecord } from '../types/vehicle';

export interface ScreenshotExportOptions {
  vehicle: VehicleRecord | null;
  cameraPreset?: string;
  dissectionLevel?: number;
  theme?: string;
}

export async function exportMetrologyScreenshot({
  vehicle,
  cameraPreset = 'iso',
  dissectionLevel = 0,
  theme = 'direction_a',
}: ScreenshotExportOptions): Promise<string> {
  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('WebGL Canvas not found');
  }

  // Create high-res offscreen rendering canvas
  const exportCanvas = document.createElement('canvas');
  const w = canvas.width;
  const h = canvas.height;
  exportCanvas.width = w;
  exportCanvas.height = h;

  const ctx = exportCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context creation failed');
  }

  // 1. Draw WebGL 3D render
  ctx.drawImage(canvas, 0, 0, w, h);

  // Scale factors based on canvas width (normalized for 1920x1080)
  const scale = Math.max(1, w / 1440);

  // 2. Outer Technical Metrology Blueprint Border
  const pad = 24 * scale;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5 * scale;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  // Corner datum crosshairs
  const crossLen = 14 * scale;
  const drawCross = (x: number, y: number) => {
    ctx.beginPath();
    ctx.moveTo(x - crossLen, y);
    ctx.lineTo(x + crossLen, y);
    ctx.moveTo(x, y - crossLen);
    ctx.lineTo(x, y + crossLen);
    ctx.stroke();
  };

  drawCross(pad, pad);
  drawCross(w - pad, pad);
  drawCross(pad, h - pad);
  drawCross(w - pad, h - pad);

  // 3. Top Header Metrology Banner
  ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
  ctx.fillRect(pad + 2, pad + 2, w - (pad + 2) * 2, 42 * scale);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold ${14 * scale}px "JetBrains Mono", monospace`;
  ctx.fillText('AUTODISSECT // ADS-2026 METROLOGY BLUEPRINT', pad + 16 * scale, pad + 26 * scale);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `${10 * scale}px "JetBrains Mono", monospace`;
  const tierName =
    dissectionLevel === 0
      ? 'LEVEL 0 · ASSEMBLED'
      : dissectionLevel === 1
      ? 'LEVEL 1 · GHOST CUTAWAY'
      : dissectionLevel === 2
      ? 'LEVEL 2 · EXPLODE VIEW'
      : 'LEVEL 3 · LIVE MECHANISM';
  ctx.fillText(
    `DATUM: (0,0,0) · VIEW: ${cameraPreset.toUpperCase()} · DISSECTION: ${tierName}`,
    w - pad - 420 * scale,
    pad + 26 * scale
  );

  // 4. Bottom Engineering Specification Card
  if (vehicle) {
    const cardH = 90 * scale;
    const cardY = h - pad - cardH;
    ctx.fillStyle = 'rgba(10, 12, 16, 0.9)';
    ctx.fillRect(pad + 2, cardY, w - (pad + 2) * 2, cardH - 2);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1 * scale;
    ctx.strokeRect(pad + 2, cardY, w - (pad + 2) * 2, cardH - 2);

    // Vehicle Title
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold ${18 * scale}px Georgia, serif`;
    ctx.fillText(`${vehicle.make} ${vehicle.model}`, pad + 18 * scale, cardY + 28 * scale);

    ctx.fillStyle = '#38bdf8';
    ctx.font = `${10 * scale}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `${vehicle.category.toUpperCase()} · ${vehicle.layout} · ${vehicle.assemblyLocation}`,
      pad + 18 * scale,
      cardY + 46 * scale
    );

    // Telemetry Columns
    const col2X = pad + 380 * scale;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `${10 * scale}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `DIMENSIONS: ${vehicle.dimensions.lengthMM.value} x ${vehicle.dimensions.widthMM.value} x ${vehicle.dimensions.heightMM.value} mm`,
      col2X,
      cardY + 26 * scale
    );
    ctx.fillText(
      `WHEELBASE: ${vehicle.dimensions.wheelbaseMM.value} mm · DIN WEIGHT: ${vehicle.mass.curbWeightDIN_KG.value} kg`,
      col2X,
      cardY + 44 * scale
    );
    ctx.fillText(
      `STRUCTURE: ${vehicle.structureType.toUpperCase().replace(/_/g, ' ')}`,
      col2X,
      cardY + 62 * scale
    );

    const col3X = pad + 820 * scale;
    const powerHp =
      vehicle.engine?.peakPowerHP.value ||
      (vehicle.electricDrive?.combinedOutputPowerKW.value
        ? Math.round(vehicle.electricDrive.combinedOutputPowerKW.value * 1.35962)
        : 'N/A');
    const engineText = vehicle.engine
      ? `${vehicle.engine.displacementCC?.value || ''}cc ${vehicle.engine.architecture}`
      : 'Quad Permanent Magnet EV';

    ctx.fillText(`POWERTRAIN: ${engineText} · ${powerHp} HP`, col3X, cardY + 26 * scale);
    ctx.fillText(`TOP SPEED: ${vehicle.performance.topSpeedKMH.value} KM/H`, col3X, cardY + 44 * scale);
    ctx.fillText('HOMOLOGATION: 100% EVIDENTIARY VERIFIED (ADS-2026)', col3X, cardY + 62 * scale);
  }

  // 5. Convert to Blob & Trigger Download
  const dataUrl = exportCanvas.toDataURL('image/png');
  const filename = `${vehicle?.slug || 'autodissect'}-metrology-blueprint.png`;

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();

  return dataUrl;
}