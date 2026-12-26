import * as THREE from 'three';
import {
  createDefaultTransmissionContext,
  generateClutchPack,
  generateCvJoint,
  generateGearPair,
  generateHalfshaft,
  generateInputShaft,
  generateOutputShaft,
  generatePdkCasing,
  generatePtvDiff,
  generateRingGear,
  generateShiftForks,
  generateTransMount,
  generateTransOilPump,
  generateValveBody,
  TransmissionContext,
} from './transmissionGeometries';
import {
  createDefaultExhaustContext,
  generateCatConverter,
  generateExhaustHeader,
  generateExhaustValve,
  generateGpfFilter,
  generateHeatShield,
  generateTailpipes,
  generateTitaniumMuffler,
  ExhaustContext,
} from './exhaustGeometries';

export interface GeneratedPart {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  isKinematic?: boolean;
}

export interface DrivelineContext {
  transmission: TransmissionContext;
  exhaust: ExhaustContext;
  transmissionOrigin: [number, number, number];
  exhaustOrigin: [number, number, number];
}

export function createDefaultDrivelineContext(): DrivelineContext {
  return {
    transmission: createDefaultTransmissionContext(),
    exhaust: createDefaultExhaustContext(),
    transmissionOrigin: [0, 0.42, 0.95],
    exhaustOrigin: [0, 0.40, 1.45],
  };
}

export function generateTransmissionPart(
  nodeId: string,
  generatorName: string,
  ctx: DrivelineContext
): GeneratedPart {
  const tCtx = ctx.transmission;

  switch (generatorName) {
    case 'pdkCase':
      return { geometry: generatePdkCasing(tCtx), position: [0, 0, 0] };

    case 'clutchPack':
      return {
        geometry: generateClutchPack(),
        position: [0, 0.02, tCtx.caseLen * 0.42],
        rotation: [Math.PI / 2, 0, 0],
        isKinematic: true,
      };

    case 'shaft': {
      const isInner = nodeId.includes('inner');
      return {
        geometry: generateInputShaft(isInner ? 'inner' : 'outer', tCtx),
        position: [0, 0.04, isInner ? 0 : 0.06],
        rotation: [Math.PI / 2, 0, 0],
        isKinematic: true,
      };
    }

    case 'outputShaft':
      return {
        geometry: generateOutputShaft(tCtx),
        position: [0, -0.04, 0],
        rotation: [Math.PI / 2, 0, 0],
        isKinematic: true,
      };

    case 'gearPair': {
      const match = nodeId.match(/(\d)(?:st|nd|rd|th)/);
      const isRev = nodeId.includes('reverse');
      const gearNum = isRev ? 8 : (match ? parseInt(match[1], 10) : 1);
      const zOffset = -0.16 + (gearNum - 1) * 0.042;
      return {
        geometry: generateGearPair(gearNum),
        position: [0, 0, zOffset],
        rotation: [0, 0, 0],
        isKinematic: true,
      };
    }

    case 'shiftFork':
      return { geometry: generateShiftForks(), position: [0, 0.09, 0] };

    case 'valveBody':
      return { geometry: generateValveBody(), position: [0, -0.11, 0] };

    case 'oilPump':
      return { geometry: generateTransOilPump(), position: [0.09, -0.06, -0.16] };

    case 'ptvDiff':
      return {
        geometry: generatePtvDiff(),
        position: [0, 0, 0.07],
        rotation: [0, 0, Math.PI / 2],
        isKinematic: true,
      };

    case 'ringGear':
      return {
        geometry: generateRingGear(),
        position: [0.04, 0, 0.07],
        rotation: [0, Math.PI / 2, 0],
        isKinematic: true,
      };

    case 'halfShaft': {
      const isLeft = nodeId.includes('L-') || nodeId.includes('left');
      const side = isLeft ? -1 : 1;
      return {
        geometry: generateHalfshaft(tCtx),
        position: [side * 0.44, 0, 0.07],
        rotation: [0, 0, Math.PI / 2],
        isKinematic: true,
      };
    }

    case 'cvJoint': {
      const isInner = nodeId.includes('inner');
      const isLeft = nodeId.includes('L-') || nodeId.includes('left');
      const side = isLeft ? -1 : 1;
      const x = isInner ? side * 0.18 : side * 0.72;
      return {
        geometry: generateCvJoint(isInner ? 'inner' : 'outer'),
        position: [x, 0, 0.07],
        rotation: [0, 0, side * (Math.PI / 2)],
        isKinematic: true,
      };
    }

    case 'transMount': {
      const isLeft = nodeId.includes('L-') || nodeId.includes('left');
      return {
        geometry: generateTransMount(),
        position: [isLeft ? -0.22 : 0.22, 0.08, -0.14],
      };
    }

    default:
      throw new Error(`Unknown transmission generator name: ${generatorName} for part ${nodeId}`);
  }
}

export function generateExhaustPart(
  nodeId: string,
  generatorName: string,
  ctx: DrivelineContext
): GeneratedPart {
  const eCtx = ctx.exhaust;

  switch (generatorName) {
    case 'exhaustHeader': {
      const isBank1 = nodeId.includes('bank1') || nodeId.includes('35-10');
      return {
        geometry: generateExhaustHeader(isBank1 ? 'bank1' : 'bank2', eCtx),
        position: [0, 0, -0.05],
      };
    }

    case 'catConverter': {
      const isLeft = nodeId.includes('L-');
      return {
        geometry: generateCatConverter(),
        position: [isLeft ? -0.22 : 0.22, -0.14, 0.28],
        rotation: [Math.PI / 2, 0, 0],
      };
    }

    case 'gpfFilter': {
      const isLeft = nodeId.includes('L-');
      return {
        geometry: generateGpfFilter(),
        position: [isLeft ? -0.22 : 0.22, -0.11, 0.42],
        rotation: [Math.PI / 2, 0, 0],
      };
    }

    case 'titaniumMuffler':
      return {
        geometry: generateTitaniumMuffler(),
        position: [0, -0.09, 0.50],
        rotation: [0, Math.PI / 2, 0],
      };

    case 'tailpipes':
      return {
        geometry: generateTailpipes(),
        position: [0, -0.09, 0.67],
        rotation: [Math.PI / 2, 0, 0],
      };

    case 'exhaustValve': {
      const isLeft = nodeId.includes('L-');
      return {
        geometry: generateExhaustValve(),
        position: [isLeft ? -0.22 : 0.22, -0.09, 0.47],
        rotation: [Math.PI / 2, 0, 0],
      };
    }

    case 'heatShield': {
      const isLeft = nodeId.includes('L-');
      return {
        geometry: generateHeatShield(),
        position: [isLeft ? -0.22 : 0.22, 0.02, 0.36],
        rotation: [Math.PI / 2, 0, 0],
      };
    }

    default:
      throw new Error(`Unknown exhaust generator name: ${generatorName} for part ${nodeId}`);
  }
}
