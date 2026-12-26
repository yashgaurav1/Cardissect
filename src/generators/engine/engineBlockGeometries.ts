import * as THREE from 'three';
import { boxerCrankcase, cylinderHead } from '../csgShapes';
import { extrudeProfile, roundedRectShape, chamferedShaft } from '../parametricShapes';

export interface BlockParams {
  deck: number;
  boreR: number;
  borePitch: number;
  bankOffset: number;
  cylZ: Record<number, number>;
  rightCyls: number[];
  leftCyls: number[];
}

/** Two-Piece Aluminum-Silicon Boxer Crankcase */
export function generateCrankcase(p: BlockParams): THREE.BufferGeometry {
  const boreZ = p.rightCyls.map((c) => p.cylZ[c]);
  const length = p.borePitch * 3 + 0.08;
  return boxerCrankcase({
    deckHalfWidth: p.deck,
    height: 0.26,
    length,
    boreRadius: p.boreR,
    boreZ,
    oppositeBankZOffset: -p.bankOffset,
  });
}

/** Left or Right Crankcase Half Casting */
export function generateCrankcaseHalf(side: 'left' | 'right', p: BlockParams): THREE.BufferGeometry {
  const s = roundedRectShape(p.deck, 0.25, 0.04);
  const length = p.borePitch * 3 + 0.06;
  const g = extrudeProfile(s, length, 0.005, 14);
  // Center appropriately and place on side
  g.translate(side === 'right' ? p.deck * 0.5 : -p.deck * 0.5, 0, 0);
  return g;
}

/** 4-Valve DOHC Cylinder Head */
export function generateCylinderHead(side: 'left' | 'right', p: BlockParams): THREE.BufferGeometry {
  const cyls = side === 'right' ? p.rightCyls : p.leftCyls;
  const boreZ = cyls.map((c) => p.cylZ[c]);
  const headW = 0.12;
  const length = p.borePitch * 3 + 0.04;
  const g = cylinderHead(headW, 0.20, length, boreZ, 0.016);
  if (side === 'left') {
    g.rotateY(Math.PI);
  }
  return g;
}

/** Lightweight Magnesium Camshaft Cover */
export function generateCamCover(_side: 'left' | 'right', p: BlockParams): THREE.BufferGeometry {
  const headW = 0.055;
  const s = roundedRectShape(headW, 0.19, 0.02);
  const length = p.borePitch * 3 + 0.02;
  // extrudeProfile already extrudes length along Z (matching the cylinder head); no Y-rotation needed.
  return extrudeProfile(s, length, 0.003, 12);
}

/** Front Engine Timing Chain Enclosure */
export function generateTimingCover(p: BlockParams): THREE.BufferGeometry {
  const s = roundedRectShape(p.deck * 1.8, 0.26, 0.04);
  const g = extrudeProfile(s, 0.025, 0.003, 16);
  return g;
}
