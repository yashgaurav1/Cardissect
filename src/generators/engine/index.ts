import * as THREE from 'three';
import { generateCrankcase, generateCrankcaseHalf, generateCylinderHead, generateCamCover, generateTimingCover, BlockParams } from './engineBlockGeometries';
import { generateCrankshaft, generateMainBearings, generateFlywheel, generateDamperPulley, generateTimingSprocket, generateTimingChain, CrankParams } from './cranktrainGeometries';
import { generatePiston, generateConnectingRod, generateWristPin, generatePistonRings, PistonParams } from './pistonRodGeometries';
import { generateCamshaft, generateValve, generateValveSpring, generateFingerFollower, ValvetrainParams } from './valvetrainGeometries';
import {
  generateIntakePlenum,
  generateResonanceValve,
  generateAirbox,
  generateAirFilter,
  generateFuelRail,
  generateHighPressurePump,
  generateThrottleBody,
  generateFuelInjector,
  generateOilTank,
  generateScavengePump,
  generateOilSeparator,
  generateStarterMotor,
  generateAlternator,
  generateAcCompressor,
  generateEngineMount,
  generateSparkPlug,
  generateIgnitionCoil,
  InductionParams,
} from './inductionAncillaryGeometries';

export interface EngineContext {
  deck: number;
  boreR: number;
  strokeM: number;
  rodLengthM: number;
  borePitch: number;
  bankOffset: number;
  rightCyls: number[];
  leftCyls: number[];
  cylZ: Record<number, number>;
}

export interface GeneratedPart {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  isKinematic?: boolean;
}

export function createDefaultEngineContext(): EngineContext {
  const borePitch = 0.118;
  const bankOffset = 0.028;
  const rightCyls = [1, 2, 3];
  const leftCyls = [4, 5, 6];
  const cylZ: Record<number, number> = {};
  rightCyls.forEach((c, i) => (cylZ[c] = (1 - i) * borePitch));
  leftCyls.forEach((c, i) => (cylZ[c] = (1 - i) * borePitch - bankOffset));

  const strokeM = 0.0815;
  const rodLengthM = 0.130;
  const boreM = 0.102;
  const boreR = boreM / 2;
  const deck = strokeM / 2 + rodLengthM + 0.035;

  return {
    deck,
    boreR,
    strokeM,
    rodLengthM,
    borePitch,
    bankOffset,
    rightCyls,
    leftCyls,
    cylZ,
  };
}

export function generateEnginePart(nodeId: string, generatorName: string, ctx: EngineContext): GeneratedPart {
  const { deck, boreR, strokeM, rodLengthM, borePitch, bankOffset, rightCyls, leftCyls, cylZ } = ctx;
  const blockParams: BlockParams = { deck, boreR, borePitch, bankOffset, cylZ, rightCyls, leftCyls };
  const crankParams: CrankParams = { strokeM, borePitch, rightCyls, leftCyls, cylZ };
  const pistonParams: PistonParams = { boreR, rodLengthM };
  const valvetrainParams: ValvetrainParams = { borePitch };
  const inductionParams: InductionParams = { borePitch };

  // Parse cylinder number from ID if applicable (e.g. "20-25-C-piston-cyl-1")
  const cylMatch = nodeId.match(/cyl-(\d+)/);
  const cyl = cylMatch ? parseInt(cylMatch[1], 10) : 1;
  const isRight = rightCyls.includes(cyl);
  const sign = isRight ? 1 : -1;
  const z = cylZ[cyl] ?? 0;

  switch (generatorName) {
    case 'crankcase':
      return { geometry: generateCrankcase(blockParams), position: [0, 0, 0] };

    case 'crankcaseHalf': {
      const isLeftHalf = nodeId.includes('left') || nodeId.includes('-L-');
      return {
        geometry: generateCrankcaseHalf(isLeftHalf ? 'left' : 'right', blockParams),
        position: [isLeftHalf ? -deck * 0.35 : deck * 0.35, 0, isLeftHalf ? -bankOffset * 0.5 : 0],
      };
    }

    case 'cylinderHead': {
      const isBank2 = nodeId.includes('bank2') || nodeId.includes('-R-');
      return {
        geometry: generateCylinderHead(isBank2 ? 'left' : 'right', blockParams),
        position: [isBank2 ? -(deck + 0.06) : deck + 0.06, 0, isBank2 ? -bankOffset : 0],
      };
    }

    case 'camCover': {
      const isBank2 = nodeId.includes('bank2') || nodeId.includes('-R-');
      return {
        geometry: generateCamCover(isBank2 ? 'left' : 'right', blockParams),
        position: [isBank2 ? -(deck + 0.148) : deck + 0.148, 0, isBank2 ? -bankOffset : 0],
      };
    }

    case 'timingCover':
      return { geometry: generateTimingCover(blockParams), position: [0, 0, -(borePitch * 1.5 + 0.05)] };

    case 'crankshaft':
      return { geometry: generateCrankshaft(crankParams), position: [0, 0, 0], isKinematic: true };

    case 'mainBearings':
      return { geometry: generateMainBearings(crankParams), position: [0, 0, 0] };

    case 'flywheel':
      return { geometry: generateFlywheel(), position: [0, 0, borePitch * 1.5 + 0.08] };

    case 'damperPulley':
      return { geometry: generateDamperPulley(), position: [0, 0, -(borePitch * 1.5 + 0.06)] };

    case 'timingSprocket':
      return { geometry: generateTimingSprocket(), position: [0, 0, -(borePitch * 1.5 + 0.03)] };

    case 'timingChain': {
      const isB1 = nodeId.includes('bank1') || nodeId.includes('-L-');
      return {
        geometry: generateTimingChain(isB1 ? 'bank1' : 'bank2'),
        position: [0, 0, isB1 ? -(borePitch * 1.5 + 0.02) : -(borePitch * 1.5 + 0.035)],
      };
    }

    case 'piston':
      // Rest at TDC (strokeM/2 + rodLengthM) with crown facing outward toward cylinder head.
      return {
        geometry: generatePiston(pistonParams),
        position: [sign * (strokeM / 2 + rodLengthM), 0, z],
        rotation: [0, 0, isRight ? Math.PI : 0],
        isKinematic: true,
      };

    case 'connectingRod':
      // Small end (local x=0) seats exactly on the TDC wrist pin; big end reaches crankpin at (sign*strokeM/2, 0).
      return {
        geometry: generateConnectingRod(pistonParams),
        position: [sign * (strokeM / 2 + rodLengthM), 0, z],
        rotation: [0, 0, isRight ? Math.PI : 0],
        isKinematic: true,
      };

    case 'wristPin':
      return {
        geometry: generateWristPin(pistonParams),
        position: [sign * (strokeM / 2 + rodLengthM), 0, z],
        isKinematic: true,
      };

    case 'pistonRings':
      return {
        geometry: generatePistonRings(pistonParams),
        position: [sign * (strokeM / 2 + rodLengthM), 0, z],
      };

    case 'camshaft': {
      const isIntake = nodeId.includes('intake');
      const isB2 = nodeId.includes('b2') || nodeId.includes('-R-');
      const camSign = isB2 ? -1 : 1;
      return {
        geometry: generateCamshaft(valvetrainParams),
        position: [camSign * (deck + 0.09), isIntake ? 0.05 : -0.05, isB2 ? -bankOffset : 0],
      };
    }

    case 'valve': {
      const isExhaust = nodeId.includes('exhaust');
      const vOffset = nodeId.endsWith('-v1') ? -0.022 : nodeId.endsWith('-v2') ? 0.022 : 0;
      // Rotate Y-up valve horizontally along X so the head faces inward into the combustion chamber.
      return {
        geometry: generateValve(isExhaust ? 'exhaust' : 'intake'),
        position: [sign * (deck + 0.002), isExhaust ? -0.05 : 0.05, z + vOffset],
        rotation: [0, 0, isRight ? -Math.PI / 2 : Math.PI / 2],
        isKinematic: true,
      };
    }

    case 'valveSpring': {
      const isExhaust = nodeId.includes('exhaust');
      const vOffset = nodeId.endsWith('-v1') ? -0.022 : nodeId.endsWith('-v2') ? 0.022 : 0;
      // Align coil axis horizontally along X concentric with the valve stem.
      return {
        geometry: generateValveSpring(),
        position: [sign * (deck + 0.068), isExhaust ? -0.05 : 0.05, z + vOffset],
        rotation: [0, 0, Math.PI / 2],
      };
    }

    case 'fingerFollower': {
      const isExhaust = nodeId.includes('exhaust');
      const vOffset = nodeId.endsWith('-v1') ? -0.022 : nodeId.endsWith('-v2') ? 0.022 : 0;
      return {
        geometry: generateFingerFollower(),
        position: [sign * (deck + 0.095), isExhaust ? -0.055 : 0.055, z + vOffset],
      };
    }

    case 'intakePlenum':
      return { geometry: generateIntakePlenum(inductionParams), position: [0, 0.24, 0] };

    case 'resonanceValve': {
      const isLeftRes = nodeId.includes('left') || nodeId.includes('-L-');
      return {
        geometry: generateResonanceValve(),
        position: [isLeftRes ? -0.08 : 0.08, 0.24, 0],
      };
    }

    case 'airbox':
      return { geometry: generateAirbox(inductionParams), position: [0, 0.36, 0.10] };

    case 'airFilter': {
      const isLeftFilter = nodeId.includes('left') || nodeId.includes('-L-');
      return {
        geometry: generateAirFilter(),
        position: [isLeftFilter ? -0.10 : 0.10, 0.36, 0.10],
      };
    }

    case 'fuelRail': {
      const isB2 = nodeId.includes('bank2') || nodeId.includes('-R-');
      return {
        geometry: generateFuelRail(inductionParams),
        position: [isB2 ? -deck * 0.6 : deck * 0.6, 0.12, isB2 ? -bankOffset : 0],
      };
    }

    case 'highPressurePump':
      return { geometry: generateHighPressurePump(), position: [-deck * 0.7, 0.12, -(borePitch * 1.5)] };

    case 'throttleBody':
      return { geometry: generateThrottleBody(), position: [sign * 0.12, 0.18, z] };

    case 'fuelInjector':
      return { geometry: generateFuelInjector(), position: [sign * (deck * 0.7), 0.10, z] };

    case 'oilTank':
      return { geometry: generateOilTank(), position: [0.28, 0.10, 0.22] };

    case 'scavengePump':
      return { geometry: generateScavengePump(), position: [0, -0.15, 0] };

    case 'oilSeparator':
      return { geometry: generateOilSeparator(), position: [0.22, 0.22, 0.12] };

    case 'starterMotor':
      return { geometry: generateStarterMotor(), position: [-0.18, -0.12, 0.20] };

    case 'alternator':
      return { geometry: generateAlternator(), position: [-0.20, 0.12, -(borePitch * 1.5)] };

    case 'acCompressor':
      return { geometry: generateAcCompressor(), position: [0.20, 0.12, -(borePitch * 1.5)] };

    case 'engineMount': {
      const isLeftMount = nodeId.includes('left') || nodeId.includes('-L-');
      return {
        geometry: generateEngineMount(),
        position: [isLeftMount ? -0.32 : 0.32, -0.08, 0.10],
      };
    }

    case 'sparkPlug':
      return {
        geometry: generateSparkPlug(),
        position: [sign * (deck + 0.045), 0, z],
        rotation: [0, 0, Math.PI / 2],
      };

    case 'ignitionCoil':
      return {
        geometry: generateIgnitionCoil(),
        position: [sign * (deck + 0.105), 0, z],
        rotation: [0, 0, Math.PI / 2],
      };

    default:
      throw new Error(`Unknown generator name in engine registry: ${generatorName} for part ${nodeId}`);
  }
}
