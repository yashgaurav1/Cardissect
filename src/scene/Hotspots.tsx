'use client';

import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useVehicleStore } from '../stores/vehicleStore';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { visibleAnchor } from './visibleAnchor';
import { FEATURED_PART_ID } from '../data/partStories';
import { hasDedicatedModule } from '../vehicles/dedicated';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { FLEET_SYSTEM_NAMES, type FleetPart, type Vec3 } from '../vehicles/fleet/fleetTypes';
import {
  computeCalloutLayout,
  type RawAnchor,
  type PlacedLabel,
} from './calloutLayout';

const MAX_LABELS = 14;

/** 911 labels are placed on the live part; without one they stay off screen and are dropped. */
const OFF_SCREEN: Vec3 = [0, -99, 0];

/** Systems labelled on the 911, each on a part that faces the default camera. */
const SYSTEMS_911: [string, string][] = [
  ['20-10-C-boxer6-crankcase', 'Engine'],
  ['30-10-C-pdk-transmission-7speed', 'Transmission'],
  ['35-20-R-catalytic-converter-sport', 'Exhaust'],
  ['40-14-FR-wheel-upright-knuckle', 'Suspension'],
  ['50-10-FR-rotor-pccb', 'Brakes'],
  ['55-20-FR-tyre-cup2r', 'Wheels and tyres'],
  ['60-10-C-central-racing-radiator', 'Cooling'],
  ['70-10-C-fuel-tank-composite', 'Fuel'],
];

/** Parts labelled on the 911 at the Parts level. */
const PARTS_911: [string, string][] = [
  ['20-40-C-carbon-intake-plenum', 'Intake plenum'],
  ['20-35-L-cam-cover-bank1', 'Cam cover'],
  ['20-10-C-boxer6-crankcase', 'Crankcase'],
  ['20-20-C-crankshaft-flat6', 'Crankshaft'],
  ['20-25-C-piston-cyl-1', 'Piston, cylinder 1'],
  ['20-24-C-flywheel-dual-mass', 'Flywheel'],
  ['20-50-C-dry-sump-oil-tank', 'Oil tank'],
  ['60-10-C-central-racing-radiator', 'Radiator'],
];

interface Hotspot3DItem {
  id: string;
  title: string;
  anchor: Vec3;
  featured?: boolean;
}

function getShapeVolume(s: any): number {
  switch (s?.kind) {
    case 'block':
    case 'radiator':
      return (s.w || 0.1) * (s.h || 0.1) * (s.d || 0.1);
    case 'disc':
      return Math.PI * (s.r || 0.1) ** 2 * (s.t || 0.04);
    case 'rim':
    case 'tyre':
      return Math.PI * (s.r || 0.1) ** 2 * (s.w || 0.1);
    case 'shaft':
    case 'capsule':
      return Math.PI * (s.r || 0.05) ** 2 * (s.len || 0.1);
    case 'silencer':
      return Math.PI * (s.rx || 0.1) * (s.ry || 0.1) * (s.len || 0.2);
    case 'seat':
      return (s.w || 0.4) * (s.back || 0.5) * (s.base || 0.4);
    case 'upright':
      return (s.h || 0.2) * (s.w || 0.1) * (s.t || 0.05);
    case 'spring':
      return Math.PI * (s.r || 0.05) ** 2 * (s.h || 0.2);
    default:
      return 0.001;
  }
}

/** A label names the part; what follows the comma is in the part's own panel. */
const shortTitle = (name: string) => name.split(',')[0];

/**
 * §4.2 Non-overlapping technical illustration callouts.
 * Anchors are projected to screen space on camera settle and placed into two vertical margin columns.
 */
export function Hotspots() {
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const explodeAmount = useVehicleStore((s) => s.explodeAmount);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const level = useVehicleStore((s) => s.dissectionLevel);
  const vehicle = useVehicleStore((s) => s.vehicleData);

  const studioBackdrop = useUIStore((s) => s.studioBackdrop);
  const isWhite = isLightStudio(studioBackdrop);

  const seated = useUIStore((s) => s.cameraPreset === 'driver');

  const { camera, size, scene } = useThree();
  const [placedLabels, setPlacedLabels] = useState<PlacedLabel[]>([]);
  const lastCameraMatrix = useRef<Float32Array>(new Float32Array(16));
  const settleTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settleTimeout.current) clearTimeout(settleTimeout.current);
  }, []);

  const slug = vehicle?.id || vehicle?.slug || '';
  const dedicated = hasDedicatedModule(slug);

  // 1. Gather 3D anchors based on dissection level
  const items3D: Hotspot3DItem[] = useMemo(() => {
    if (isolatedPartId || selectedPartId || !vehicle || seated) return [];

    // Outside level 0 has zero callouts per requirement. Body off level 1 shows featured part if present.
    // Moving shows the engine at work; labels would chase the parts.
    if (level === 0 || level === 4) return [];
    if (level === 1) {
      if (dedicated) {
        return [
          {
            id: FEATURED_PART_ID,
            title: 'Central Racing Radiator',
            anchor: [0, 0.48, -1.9],
            featured: true,
          },
        ];
      }
      const model = getFleetModel(vehicle);
      const rep = model.parts.find((p) => p.system === '20' && p.side === 'C') || model.parts[0];
      return rep ? [{ id: rep.id, title: rep.system === '20' ? 'Engine' : FLEET_SYSTEM_NAMES[rep.system] ?? rep.name, anchor: rep.pos, featured: true }] : [];
    }

    // Exploded systems and parts
    const model = getFleetModel(vehicle);
    const sysK = Math.min(1, explodeAmount / 0.45);
    const partK = Math.max(0, (explodeAmount - 0.45) / 0.55);

    const getPos = (p: { pos: Vec3; sys: Vec3; part: Vec3 }): Vec3 => [
      p.pos[0] + p.sys[0] * sysK + p.part[0] * partK,
      p.pos[1] + p.sys[1] * sysK + p.part[1] * partK,
      p.pos[2] + p.sys[2] * sysK + p.part[2] * partK,
    ];

    if (level === 2) {
      // Systems level: every system anchored to real visible parts (never bilateral center averaging)
      const majorSystems = ['20', '25', '30', '35', '40', '50', '55', '60', '65', '70', '75', '80', '85', '10'];
      const list: Hotspot3DItem[] = [];

      if (dedicated) {
        return SYSTEMS_911.map(([id, title]) => ({ id, title, anchor: OFF_SCREEN }));
      }

      for (const sysCode of majorSystems) {
        if (list.length >= MAX_LABELS) break;
        const sysParts = model.parts.filter((p) => p.system === sysCode);
        if (sysParts.length > 0) {
          // Camera-facing: if camera is at positive X, prefer R/FR/RR/C; if negative X, prefer L/FL/RL/C
          const isFacing = (p: FleetPart) =>
            p.side === 'C' || (camera.position.x >= 0 ? p.side.includes('R') : p.side.includes('L'));
          const facing = sysParts.filter(isFacing);
          const pool = facing.length > 0 ? facing : sysParts;
          // Projected centre of largest visible mesh of that system
          const rep = pool.slice().sort((a, b) => getShapeVolume(b.shape) - getShapeVolume(a.shape))[0];
          let anchor = getPos(rep);
          if (rep.shape.kind === 'tyre' || rep.shape.kind === 'rim') {
            anchor = [anchor[0], anchor[1] + (rep.shape.r * 0.65), anchor[2]];
          } else if (rep.shape.kind === 'upright') {
            anchor = [anchor[0], anchor[1] + (rep.shape.h * 0.28), anchor[2]];
          }
          list.push({
            id: rep.id,
            title: FLEET_SYSTEM_NAMES[sysCode] ?? rep.assembly,
            anchor,
          });
        }
      }
      return list;
    }

    if (level >= 3 && dedicated) {
      return PARTS_911.map(([id, title]) => ({ id, title, anchor: OFF_SCREEN }));
    }
    if (level >= 3) {
      // Parts level: assemblies of target system
      const targetSystem = selectedPartId ? selectedPartId.slice(0, 2) : '20';
      const assembliesSeen = new Set<string>();
      const list: Hotspot3DItem[] = [];

      for (const p of model.parts) {
        if (list.length >= 8) break;
        if (p.system === targetSystem && !assembliesSeen.has(p.assembly)) {
          assembliesSeen.add(p.assembly);
          const asmParts = model.parts.filter((pt) => pt.system === targetSystem && pt.assembly === p.assembly);
          const rep = asmParts.find((pt) => pt.side === 'FL') || asmParts.find((pt) => pt.side === 'C') || asmParts[0];
          list.push({
            id: p.id,
            title: shortTitle(p.baseName ?? p.name),
            anchor: getPos(rep),
          });
        }
      }
      return list.length > 0 ? list : model.parts.slice(0, 6).map((p) => ({ id: p.id, title: shortTitle(p.name), anchor: getPos(p) }));
    }

    return [];
  }, [dedicated, vehicle, level, explodeAmount, selectedPartId, isolatedPartId, seated, camera.position.x]);

  // 2. Project 3D anchors to screen coordinates and compute non-overlapping 2-column layout
  const updateLayout = useCallback(() => {
    // On a phone the two label columns would cover the car; the parts sheet lists everything instead.
    if (items3D.length === 0 || size.width < 640 || size.width === 0 || size.height === 0) {
      setPlacedLabels([]);
      return;
    }

    const rawAnchors: RawAnchor[] = [];
    const v = new THREE.Vector3();
    const box = new THREE.Box3();

    // Anchor on the part's live, visible mesh (where the explode actually put it); fall back to the computed point.
    const liveMeshes = new Map<string, THREE.Object3D>();
    scene.traverse((o) => {
      const id = o.userData?.partId;
      if (!id || !(o as THREE.Mesh).isMesh) return;
      // the 911's batched parts have only a hidden stand-in mesh, which still carries the right place
      if (o.visible ? !liveMeshes.get(id)?.visible : !liveMeshes.has(id)) liveMeshes.set(id, o);
    });

    for (const item of items3D) {
      const live = liveMeshes.get(item.id);
      // A system's label may point at any of its parts, so pick one that can be seen
      const seen = level <= 2 ? visibleAnchor(item.id, liveMeshes, scene, camera) : null;
      if (!seen && level === 1 && live) continue; // behind the cabin from here: no label rather than a wrong one
      if (seen) {
        v.copy(seen);
      } else if (live) {
        box.setFromObject(live);
        box.getCenter(v);
      } else {
        v.set(item.anchor[0], item.anchor[1], item.anchor[2]);
      }
      v.project(camera);

      // Check if anchor is in front of camera
      const visible = v.z > -1 && v.z < 1;
      const screenX = (v.x * 0.5 + 0.5) * size.width;
      const screenY = (-v.y * 0.5 + 0.5) * size.height;

      rawAnchors.push({
        id: item.id,
        title: item.title,
        screenX,
        screenY,
        visible,
        selected: item.id === selectedPartId,
        featured: item.featured,
      });
    }

    // GlobalCanvas already pushes the viewport container for open side panels,
    // so size.width is the unobstructed width — do not subtract panel widths twice.
    const placed = computeCalloutLayout(rawAnchors, {
      width: size.width,
      height: size.height,
      drawerOpen: false,
      inspectorOpen: false,
      topMargin: 70,
      bottomMargin: 80,
      sidePadding: 24,
      maxLabels: MAX_LABELS,
    });

    setPlacedLabels(placed);
  }, [items3D, size.width, size.height, camera, scene, selectedPartId, level]);

  // Parts keep moving for up to ~1.6 s after a level or explode change: lay out again once they settle.
  useEffect(() => {
    const t = [950, 1700].map((ms) => setTimeout(updateLayout, ms));
    return () => t.forEach(clearTimeout);
  }, [updateLayout]);

  // Re-project whenever the camera settles (zero-allocation matrix diff)
  useFrame(() => {
    const els = camera.matrixWorld.elements;
    const prev = lastCameraMatrix.current;
    let changed = false;
    for (let i = 0; i < 16; i++) {
      if (Math.abs(els[i] - prev[i]) > 1e-4) {
        changed = true;
        break;
      }
    }
    if (changed) {
      for (let i = 0; i < 16; i++) prev[i] = els[i];
      if (settleTimeout.current) clearTimeout(settleTimeout.current);
      settleTimeout.current = setTimeout(updateLayout, 100);
    }
  });

  useEffect(() => {
    updateLayout();
  }, [updateLayout]);

  if (isolatedPartId || !vehicle || placedLabels.length === 0) return null;

  return (
    <Html fullscreen calculatePosition={(_o, _c, s) => [s.width / 2, s.height / 2]} style={{ pointerEvents: 'none', zIndex: 10 }}>
      {/* 1. Metrology SVG Leader Lines & Part Anchor Dots */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }}>
        {placedLabels.map((l) => (
          <g key={`leader-${l.id}`}>
            {/* 6px dot on the mechanical component */}
            <circle
              data-testid="callout-anchor-dot"
              data-part-id={l.id}
              data-title={l.title}
              cx={l.anchorX}
              cy={l.anchorY}
              r={l.selected ? 4 : 3}
              fill={l.selected ? 'var(--accent-metal)' : 'var(--text-ivory)'}
              stroke="var(--bg-base)"
              strokeWidth="1"
            />
            {/* Crisp 1px technical illustration leader line */}
            <path
              d={`M ${l.leaderStartX} ${l.leaderStartY} L ${
                l.side === 'left' ? l.leaderStartX + 12 : l.leaderStartX - 12
              } ${l.leaderStartY} L ${l.anchorX} ${l.anchorY}`}
              fill="none"
              stroke={l.selected ? 'var(--accent-metal)' : 'var(--border-hairline)'}
              strokeWidth="1"
            />
          </g>
        ))}
      </svg>

      {/* 2. Interactive Technical Typography Labels in Margin Columns */}
      {placedLabels.map((l) => (
        <button
          key={`label-${l.id}`}
          type="button"
          data-testid={`callout-${l.id}`}
          onClick={() => selectPart(l.selected ? null : l.id)}
          style={{
            position: 'absolute',
            left: `${l.x}px`,
            top: `${l.y}px`,
            width: `${l.width}px`,
            height: `${l.height}px`,
            pointerEvents: 'auto',
          }}
          className={`callout-label group flex items-center transition-colors text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-titanium ${
            l.side === 'right' ? 'justify-end' : 'justify-start'
          }`}
          aria-pressed={l.selected}
          title={l.title}
          aria-label={`${l.title}${l.featured ? ', start here' : ''}`}
        >
          {/* Backed in the studio colour, so a label stays readable where a part passes behind it */}
          <span
            style={{ backgroundColor: `var(${isWhite ? '--studio-white' : '--bg-base'})` }}
            className={`-ml-1 px-1 py-1 font-sans text-[13px] tracking-tight leading-none truncate max-w-full transition-colors ${
              l.selected
                ? 'text-titanium font-semibold'
                : 'text-ivory group-hover:text-titanium-bright'
            }`}
          >
            {l.title}
          </span>
        </button>
      ))}
    </Html>
  );
}
