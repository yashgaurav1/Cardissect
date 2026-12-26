import * as THREE from 'three';
import {
  generateAbsModulator,
  generateBrakeBooster,
  generateBrakeCaliper,
  generateBrakeLine,
  generateBrakePad,
  generateFluidReservoir,
  generateMasterCylinder,
  generatePccbDisc,
  generateWheelSpeedSensor,
} from './brakeGeometries';
import {
  generateCenterLockNut,
  generateForgedRim,
  generateHubDrivePins,
  generateTyre,
} from './wheelGeometries';

export interface GeneratedPart {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  isKinematic?: boolean;
}

export interface BrakeDimensions {
  wheelFL: [number, number, number];
  wheelFR: [number, number, number];
  wheelRL: [number, number, number];
  wheelRR: [number, number, number];
  frontAxleZ: number;
  rearAxleZ: number;
}

export interface BrakeContext {
  dims: BrakeDimensions;
}

export function createDefaultBrakeDimensions(): BrakeDimensions {
  return {
    wheelFL: [-0.815, 0.33, -1.437],
    wheelFR: [0.815, 0.33, -1.437],
    wheelRL: [-0.791, 0.34, 1.02],
    wheelRR: [0.791, 0.34, 1.02],
    frontAxleZ: -1.437,
    rearAxleZ: 1.02,
  };
}

export function createDefaultBrakeContext(): BrakeContext {
  return {
    dims: createDefaultBrakeDimensions(),
  };
}

export function generateBrakePart(
  nodeId: string,
  generatorName: string,
  ctx: BrakeContext
): GeneratedPart {
  const d = ctx.dims;
  const isFront = /-(FL|FR|F)(-|$)/.test(nodeId) || nodeId.includes('front');
  const isLeft = /-(FL|RL|L)(-|$)/.test(nodeId) || nodeId.includes('left');
  const side = isLeft ? -1 : 1;
  const cornerKey = isFront ? (isLeft ? 'FL' : 'FR') : (isLeft ? 'RL' : 'RR');
  const hubPos = isFront ? (isLeft ? d.wheelFL : d.wheelFR) : (isLeft ? d.wheelRL : d.wheelRR);
  // Tucked cleanly inboard behind the forged spokes so caliper/rotor never clip rim spokes.
  const rotorX = hubPos[0] - side * 0.015;

  switch (generatorName) {
    case 'pccbDisc':
    case 'brakeRotor':
      return {
        geometry: generatePccbDisc(isFront),
        // Hat faces outboard on both left and right sides.
        position: [rotorX, hubPos[1], hubPos[2]],
        rotation: [0, 0, side === 1 ? -Math.PI / 2 : Math.PI / 2],
        isKinematic: true,
      };

    case 'caliper':
    case 'brakeCaliper': {
      // Caliper mounted radially outside rotor
      const caliperAngle = isFront ? 0.35 : -0.35;
      const caliperR = isFront ? 0.175 : 0.165;
      const cY = hubPos[1] + Math.cos(caliperAngle) * caliperR;
      const cZ = hubPos[2] + Math.sin(caliperAngle) * caliperR;
      return {
        geometry: generateBrakeCaliper(isFront),
        position: [rotorX, cY, cZ],
        rotation: [0, Math.PI / 2, caliperAngle],
      };
    }

    case 'brakePad': {
      const isInner = nodeId.includes('inner');
      const caliperAngle = isFront ? 0.35 : -0.35;
      const caliperR = isFront ? 0.175 : 0.165;
      const cY = hubPos[1] + Math.cos(caliperAngle) * caliperR;
      const cZ = hubPos[2] + Math.sin(caliperAngle) * caliperR;
      const padXOffset = isInner ? -side * 0.022 : side * 0.022;
      return {
        geometry: generateBrakePad(isFront, isInner),
        position: [rotorX + padXOffset, cY, cZ],
        rotation: [0, Math.PI / 2, caliperAngle],
      };
    }

    case 'masterCylinder':
      return {
        geometry: generateMasterCylinder(),
        position: [-0.32, 0.45, d.frontAxleZ + 0.35],
        rotation: [Math.PI / 2, 0, 0],
      };

    case 'brakeBooster':
      return {
        geometry: generateBrakeBooster(),
        position: [-0.32, 0.45, d.frontAxleZ + 0.45],
        rotation: [Math.PI / 2, 0, 0],
      };

    case 'fluidReservoir':
      return {
        geometry: generateFluidReservoir(),
        position: [-0.32, 0.55, d.frontAxleZ + 0.35],
      };

    case 'absModulator':
    case 'absBlock':
      return {
        geometry: generateAbsModulator(),
        position: [-0.22, 0.35, d.frontAxleZ + 0.42],
      };

    case 'brakeLine':
      return {
        geometry: generateBrakeLine(cornerKey),
        position: [0, 0, 0],
      };

    case 'wheelSpeedSensor':
    case 'speedSensor':
      return {
        geometry: generateWheelSpeedSensor(),
        position: [hubPos[0] - side * 0.05, hubPos[1] + 0.08, hubPos[2]],
      };

    default:
      throw new Error(`Unknown brake generator: ${generatorName} for part ${nodeId}`);
  }
}

export function generateWheelPart(
  nodeId: string,
  generatorName: string,
  ctx: BrakeContext
): GeneratedPart {
  const d = ctx.dims;
  const isFront = /-(FL|FR|F)(-|$)/.test(nodeId) || nodeId.includes('front');
  const isLeft = /-(FL|RL|L)(-|$)/.test(nodeId) || nodeId.includes('left');
  const side = isLeft ? -1 : 1;
  const hubPos = isFront ? (isLeft ? d.wheelFL : d.wheelFR) : (isLeft ? d.wheelRL : d.wheelRR);
  const spokeFaceOffset = (isFront ? 0.245 : 0.320) / 2 - 0.042;

  switch (generatorName) {
    case 'forgedRim':
    case 'wheelRim':
    case 'rim':
      return {
        geometry: generateForgedRim(isFront),
        // Wheel rim centered at wheel hub with outboard face facing outward
        position: [hubPos[0], hubPos[1], hubPos[2]],
        rotation: [0, 0, side === 1 ? -Math.PI / 2 : Math.PI / 2],
        isKinematic: true,
      };

    case 'tyre':
    case 'tire':
      return {
        geometry: generateTyre(isFront),
        position: [hubPos[0], hubPos[1], hubPos[2]],
        rotation: [0, 0, side === 1 ? -Math.PI / 2 : Math.PI / 2],
        isKinematic: true,
      };

    case 'centerLockNut':
      return {
        geometry: generateCenterLockNut(),
        // Seated flush on the outboard face of the forged hub boss.
        position: [hubPos[0] + side * (spokeFaceOffset + 0.004), hubPos[1], hubPos[2]],
        rotation: [0, 0, side === 1 ? -Math.PI / 2 : Math.PI / 2],
        isKinematic: true,
      };

    case 'hubDrivePins':
    case 'drivePins':
      return {
        geometry: generateHubDrivePins(),
        // Drive pins engage inside the rotor hat behind the forged hub boss.
        position: [hubPos[0] + side * (spokeFaceOffset - 0.036), hubPos[1], hubPos[2]],
        rotation: [0, 0, side === 1 ? -Math.PI / 2 : Math.PI / 2],
        isKinematic: true,
      };

    default:
      throw new Error(`Unknown wheel generator: ${generatorName} for part ${nodeId}`);
  }
}
