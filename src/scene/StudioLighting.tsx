'use client';

import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { MirrorFloor } from './MirrorFloor';
import { useCurrentTier } from './QualityProvider';
import * as THREE from 'three';
import { StudioRoom } from './StudioRoom';
import { isLightStudio, useUIStore, type StudioBackdrop } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';

const SHADOW_W = 5.2;
const SHADOW_D = 7.8;

const ENV_CONFIG: Record<StudioBackdrop, {
  exposure: number;
  ambient: number;
  key: number;
  fill: number;
  rim: number;
  bounce: number;
  keyColor: string;
  fillColor: string;
  rimColor: string;
  topStrip: number;
  sideStrip: number;
  shadowBoost: number;
}> = {
  white: {
    exposure: 1.0, ambient: 0.44, key: 1.55, fill: 0.78, rim: 1.55, bounce: 0.3,
    keyColor: '#fffaf3', fillColor: '#e4ecf5', rimColor: '#f7f3ec',
    topStrip: 2.55, sideStrip: 1.65, shadowBoost: 1.0,
  },
  neutral: {
    exposure: 1.04, ambient: 0.38, key: 1.65, fill: 0.74, rim: 1.85, bounce: 0.26,
    keyColor: '#fff8ee', fillColor: '#dde6f0', rimColor: '#f4ebe0',
    topStrip: 2.95, sideStrip: 1.85, shadowBoost: 1.12,
  },
  dark: {
    exposure: 1.34, ambient: 0.36, key: 1.85, fill: 0.74, rim: 2.65, bounce: 0.26,
    keyColor: '#fff5e6', fillColor: '#d4e0ef', rimColor: '#f4dfc4',
    topStrip: 2.65, sideStrip: 1.8, shadowBoost: 1.05,
  },
  dramatic: {
    exposure: 1.1, ambient: 0.22, key: 1.5, fill: 0.42, rim: 3.0, bounce: 0.14,
    keyColor: '#fff0d8', fillColor: '#bfd2eb', rimColor: '#f5d9b0',
    topStrip: 2.35, sideStrip: 1.45, shadowBoost: 1.14,
  },
};

function readMM(x: unknown, fallback: number): number {
  if (typeof x === 'number' && Number.isFinite(x)) return x / 1000;
  if (x && typeof x === 'object' && 'value' in (x as Record<string, unknown>)) {
    const v = (x as { value?: unknown }).value;
    if (typeof v === 'number' && Number.isFinite(v)) return v / 1000;
  }
  return fallback;
}

/** Crisp procedural studio floor contact shadow: underbody AO + 4 exact tyre contact patches. */
function buildContactShadowTexture(length: number, width: number, wb: number, tF: number, tR: number, isLight: boolean, boost: number): THREE.CanvasTexture {
  const cw = 512;
  const ch = 768;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, cw, ch);

  const px = (x: number) => (0.5 + x / SHADOW_W) * cw;
  const py = (z: number) => (0.5 + z / SHADOW_D) * ch;
  const rgb = isLight ? '20,18,15' : '0,0,0';

  const drawEllipse = (cx: number, cz: number, rx: number, rz: number, alpha: number) => {
    const a = Math.min(0.9, alpha * boost);
    ctx.save();
    ctx.translate(px(cx), py(cz));
    ctx.scale((rx / SHADOW_W) * cw, (rz / SHADOW_D) * ch);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.42, `rgba(${rgb},${a * 0.6})`);
    g.addColorStop(0.76, `rgba(${rgb},${a * 0.16})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawEllipse(0, 0, width * 0.72, length * 0.58, isLight ? 0.24 : 0.44);
  drawEllipse(0, 0, width * 0.5, length * 0.46, isLight ? 0.36 : 0.54);
  const patchAlpha = isLight ? 0.64 : 0.74;
  for (const sx of [-1, 1]) {
    drawEllipse(sx * (tF / 2), -wb / 2, 0.28, 0.44, patchAlpha);
    drawEllipse(sx * (tR / 2), wb / 2, 0.3, 0.46, patchAlpha);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface StudioLightingProps {
  showReflectiveFloor?: boolean;
  /** The room around the car; the homepage has its own backdrop. */
}

/** Subtle dark-stage floor glow disc so tyres & carbon sills separate cleanly from Atelier/Rim backdrops. */
function buildDarkStageTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 16, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(74,70,64,0.5)');
  g.addColorStop(0.35, 'rgba(48,45,41,0.36)');
  g.addColorStop(0.7, 'rgba(28,26,23,0.16)');
  g.addColorStop(1, 'rgba(14,13,11,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function StudioLighting({ showReflectiveFloor = false }: StudioLightingProps) {
  const studioBackdrop = useUIStore((s) => s.studioBackdrop);
  const level = useVehicleStore((s) => s.dissectionLevel);
  const vehicle = useVehicleStore((s) => s.vehicleData);
  const isLight = isLightStudio(studioBackdrop);
  const cfg = ENV_CONFIG[studioBackdrop];
  const { invalidate, gl } = useThree();
  const tier = useCurrentTier();

  useEffect(() => {
    gl.toneMappingExposure = cfg.exposure;
    invalidate();
  }, [cfg.exposure, gl, invalidate, studioBackdrop]);

  const dims = (vehicle as any)?.dimensions;
  const length = readMM(dims?.lengthMM, 4.57);
  const width = readMM(dims?.widthMM, 1.9);
  const wb = readMM(dims?.wheelbaseMM, 2.46);
  const tF = readMM(dims?.trackFrontMM, width * 0.82);
  const tR = readMM(dims?.trackRearMM, width * 0.82);
  const ringRadius = Math.max(2.95, length * 0.66);

  const shadowTex = useMemo(
    () => (typeof document !== 'undefined' ? buildContactShadowTexture(length, width, wb, tF, tR, isLight, cfg.shadowBoost) : null),
    [length, width, wb, tF, tR, isLight, cfg.shadowBoost]
  );
  const darkStageTex = useMemo(
    () => (!isLight && typeof document !== 'undefined' ? buildDarkStageTexture() : null),
    [isLight]
  );
  useEffect(() => () => shadowTex?.dispose(), [shadowTex]);
  useEffect(() => () => darkStageTex?.dispose(), [darkStageTex]);

  return (
    <>
      <StudioRoom backdrop={studioBackdrop} lifted={level >= 2} />
      <ambientLight intensity={cfg.ambient} color="#faf4ea" />
      <directionalLight position={[6, 8, 5]} intensity={cfg.key} color={cfg.keyColor} />
      {/* Soft fill from the sky: a lamp here would mirror in the bonnet as a white patch */}
      <hemisphereLight intensity={cfg.fill * (level >= 2 && !isLight ? 2 : 1.1)} color={cfg.fillColor} groundColor="#3a342c" />
      <directionalLight position={[0, 3.4, -7.2]} intensity={cfg.rim * 0.12} color={cfg.rimColor} />
      <directionalLight position={[0, -2, 0]} intensity={cfg.bounce} color="#ffffff" />

      {/* Grounded Studio Floor Stage Glow (dark modes), Contact Shadow */}
      {level < 2 && darkStageTex && (
        <mesh position={[0, -0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-3} raycast={() => null}>
          <planeGeometry args={[ringRadius * 3.4, ringRadius * 3.4]} />
          <meshBasicMaterial map={darkStageTex} dithering transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {level < 2 && shadowTex && (
        <mesh position={[0, -0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1} raycast={() => null}>
          <planeGeometry args={[SHADOW_W, SHADOW_D]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {!isLight && level === 0 && !tier.lowPolyModel && <MirrorFloor radius={ringRadius * 1.9} />}
      {showReflectiveFloor && level < 2 && (
        <mesh position={[0, -0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-4} raycast={() => null}>
          <circleGeometry args={[ringRadius * 1.45, 72]} />
          <meshStandardMaterial
            color={isLight ? '#eeece6' : '#141311'}
            roughness={isLight ? 0.78 : 0.26}
            metalness={isLight ? 0.04 : 0.26}
            transparent
            opacity={isLight ? 0.35 : 0.72}
          />
        </mesh>
      )}

      {/* Procedural automotive softbox rig + negative-fill horizon blades — zero remote HDR downloads */}
      <Environment key={studioBackdrop} resolution={512} frames={1}>
        {/* One long window over the car: a single clean line along roof, bonnet and shoulders */}
        <Lightformer form="rect" intensity={cfg.topStrip * 2.3} color="#fffaf2" position={[0, 5.2, 0]} scale={[1.5, 13, 1]} target={[0, 0, 0]} />
        {/* Flanks fade from light at the shoulder to dark at the sill: a tall dim card behind a bright thin one */}
        {[-1, 1].map((side) => (
          <React.Fragment key={side}>
            <Lightformer form="rect" intensity={cfg.sideStrip * 1.5} color={side < 0 ? '#fff6ea' : '#eaf2ff'} position={[side * 6.4, 3.3, 0]} scale={[0.9, 13, 1]} target={[0, 0.5, 0]} />
            <Lightformer form="rect" intensity={cfg.sideStrip * 0.34} color="#fff8ef" position={[side * 6.8, 2.1, 0]} scale={[1.6, 15, 1]} target={[0, 0.5, 0]} />
            <Lightformer form="rect" intensity={cfg.sideStrip * 0.1} color="#fff8ef" position={[side * 7.1, 0.9, 0]} scale={[1.6, 15, 1]} target={[0, 0.5, 0]} />
          </React.Fragment>
        ))}
        {/* High card ahead for the windscreen, and a rim behind the tail */}
        <Lightformer form="rect" intensity={0.5} color="#f2f5fb" position={[0, 6.4, -9]} scale={[14, 3.4, 1]} target={[0, 0.8, 0]} />
        <Lightformer form="rect" intensity={cfg.rim * 0.5} color={cfg.rimColor} position={[0, 3.2, 8]} scale={[8, 0.7, 1]} target={[0, 0.5, 0]} />
      </Environment>
    </>
  );
}
