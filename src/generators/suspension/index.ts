import * as THREE from 'three';
import {
  createDefaultSuspensionDimensions,
  generateAntiRollBar,
  generateCoiloverDamper,
  generateDamperSpring,
  generateRearMultilinkCarrier,
  generateRearSteerActuator,
  generateSuspensionLink,
  generateTrailingArm,
  generateUpright,
  generateWheelBearing,
  generateWishboneLower,
  generateWishboneUpper,
  SuspensionDimensions,
} from './suspensionGeometries';
import {
  generateRackBellows,
  generateSteeringColumn,
  generateSteeringMotor,
  generateSteeringRack,
  generateTieRod,
  generateTorqueSensor,
} from './steeringGeometries';

export interface GeneratedPart {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  isKinematic?: boolean;
}

export interface SuspensionContext {
  dims: SuspensionDimensions;
}

export function createDefaultSuspensionContext(): SuspensionContext {
  return {
    dims: createDefaultSuspensionDimensions(),
  };
}

export function generateSuspensionPart(
  nodeId: string,
  generatorName: string,
  ctx: SuspensionContext
): GeneratedPart {
  const d = ctx.dims;
  const isFront = /-(FL|FR|F)(-|$)/.test(nodeId) || nodeId.includes('front');
  const isLeft = /-(FL|RL|L)(-|$)/.test(nodeId) || nodeId.includes('left');
  const side = isLeft ? -1 : 1;
  const cornerKey = isFront ? (isLeft ? 'FL' : 'FR') : (isLeft ? 'RL' : 'RR');
  const hubPos = isFront ? (isLeft ? d.wheelFL : d.wheelFR) : (isLeft ? d.wheelRL : d.wheelRR);

  switch (generatorName) {
    case 'wishboneLower':
      return {
        geometry: generateWishboneLower(cornerKey as 'FL' | 'FR'),
        position: [0, 0, 0],
      };

    case 'wishboneUpper':
      return {
        geometry: generateWishboneUpper(cornerKey as 'FL' | 'FR'),
        position: [0, 0, 0],
      };

    case 'upright':
      return {
        geometry: generateUpright(cornerKey),
        position: [hubPos[0] - side * 0.12, hubPos[1], hubPos[2]],
        rotation: [0, Math.PI / 2, 0],
      };

    case 'wheelBearing':
      return {
        geometry: generateWheelBearing(),
        position: [hubPos[0] - side * 0.05, hubPos[1], hubPos[2]],
        rotation: [0, 0, Math.PI / 2],
        isKinematic: true,
      };

    case 'coilover': {
      const z = isFront ? d.frontAxleZ - 0.02 : d.rearAxleZ + 0.06;
      const x = hubPos[0] - side * 0.28;
      const y = hubPos[1] + 0.16;
      return {
        geometry: generateCoiloverDamper(isFront ? 0.44 : 0.48),
        position: [x, y, z],
        rotation: [isFront ? 0.15 : -0.12, 0, side * 0.22],
      };
    }

    case 'damperSpring': {
      const z = isFront ? d.frontAxleZ - 0.02 : d.rearAxleZ + 0.06;
      const x = hubPos[0] - side * 0.28;
      const y = hubPos[1] + 0.16;
      return {
        geometry: generateDamperSpring(isFront ? 0.26 : 0.28),
        position: [x, y, z],
        rotation: [isFront ? 0.15 : -0.12, 0, side * 0.22],
      };
    }

    case 'antiRollBar': {
      const isFrontBar = nodeId.includes('front');
      return {
        geometry: generateAntiRollBar(isFrontBar ? 'front' : 'rear'),
        position: [0, 0, 0],
      };
    }

    case 'rearMultilink':
      return {
        geometry: generateRearMultilinkCarrier(),
        position: [0, 0.22, d.rearAxleZ - 0.08],
      };

    case 'suspensionLink': {
      const isCamber = nodeId.includes('camber');
      const z = isCamber ? d.rearAxleZ - 0.14 : d.rearAxleZ + 0.12;
      const y = isCamber ? 0.42 : 0.22;
      // Rotate horizontal across X connecting rear subframe to upright (previously 14° off vertical)
      return {
        geometry: generateSuspensionLink(0.29),
        position: [side * 0.53, y, z],
        rotation: [0, 0, Math.PI / 2 - side * (isCamber ? 0.06 : 0.03)],
      };
    }

    case 'trailingArm':
      return {
        geometry: generateTrailingArm(cornerKey as 'RL' | 'RR'),
        position: [0, 0, 0],
      };

    case 'steerActuator':
      return {
        geometry: generateRearSteerActuator(),
        position: [side * 0.42, 0.32, d.rearAxleZ - 0.06],
        rotation: [0, 0, side * (Math.PI / 2)],
        isKinematic: true,
      };

    default:
      throw new Error(`Unknown suspension generator: ${generatorName} for part ${nodeId}`);
  }
}

export function generateSteeringPart(
  nodeId: string,
  generatorName: string,
  ctx: SuspensionContext
): GeneratedPart {
  const d = ctx.dims;
  const isLeft = /-(FL|RL|L)(-|$)/.test(nodeId) || nodeId.includes('left');
  const side = isLeft ? -1 : 1;
  const rackZ = d.frontAxleZ + 0.10;
  const rackY = d.wheelFL[1] - 0.02;

  switch (generatorName) {
    case 'steeringRack':
      return {
        geometry: generateSteeringRack(),
        position: [0, rackY, rackZ],
      };

    case 'steeringMotor':
      return {
        geometry: generateSteeringMotor(),
        position: [0.18, rackY + 0.05, rackZ],
        rotation: [Math.PI / 4, 0, 0],
      };

    case 'tieRod':
      return {
        geometry: generateTieRod(),
        position: [side * 0.45, rackY, rackZ],
        rotation: [0, side === 1 ? 0 : Math.PI, 0],
        isKinematic: true,
      };

    case 'steeringColumn':
      return {
        geometry: generateSteeringColumn(),
        position: [-0.22, 0.46, rackZ + 0.22],
        rotation: [-Math.PI / 4, 0, 0],
        isKinematic: true,
      };

    case 'torqueSensor':
      return {
        geometry: generateTorqueSensor(),
        position: [-0.16, rackY + 0.06, rackZ],
      };

    case 'rackBellows':
      return {
        geometry: generateRackBellows(),
        position: [side * 0.34, rackY, rackZ],
        rotation: [0, side === 1 ? 0 : Math.PI, 0],
      };

    default:
      throw new Error(`Unknown steering generator: ${generatorName} for part ${nodeId}`);
  }
}
