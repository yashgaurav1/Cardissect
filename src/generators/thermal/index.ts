import * as THREE from 'three';
import { ChassisLayout } from '../chassisLayout';
import {
  generateCentralRadiator,
  generateRadiatorAirDuct,
  generateHoodAirGuideFin,
  generateAuxiliaryOilCooler,
  generateElectricCoolingFan,
  generateExpansionTank,
  generateCoolantPipe,
  generateWaterPump,
} from './coolingGeometries';
import {
  generateFuelTank,
  generateFuelPumpModule,
  generateFillerNeck,
  generateLevelSender,
  generateVentValve,
  generateEvapCanister,
  generateFuelLine,
  generateFuelFilter,
} from './fuelGeometries';

export interface GeneratedPart {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  isKinematic?: boolean;
}

export interface ThermalContext {
  layout: ChassisLayout;
  radZ: number;
}

export const DEFAULT_CHASSIS_LAYOUT: ChassisLayout = {
  wheelFL: [-0.815, 0.33, -1.437],
  wheelFR: [0.815, 0.33, -1.437],
  wheelRL: [-0.791, 0.34, 1.02],
  wheelRR: [0.791, 0.34, 1.02],
  tyreRadius: 0.33,
  engineOrigin: [0, 0.45, 1.35],
  gearboxOrigin: [0, 0.42, 0.95],
  seat: [-0.35, 0.55, 0.15],
  frontAxleZ: -1.437,
  rearAxleZ: 1.02,
};

export function createDefaultThermalContext(): ThermalContext {
  const layout = DEFAULT_CHASSIS_LAYOUT;
  const radZ = layout.frontAxleZ - 0.42;
  return { layout, radZ };
}

/**
 * Procedural generator router for System 60 (Cooling System, 12 parts).
 */
export function generateCoolingPart(
  id: string,
  genName: string,
  ctx: ThermalContext = createDefaultThermalContext()
): GeneratedPart {
  const fz = ctx.layout.frontAxleZ;
  const eng = ctx.layout.engineOrigin;
  const radZ = ctx.radZ;

  switch (genName) {
    case 'radiatorCore':
      return {
        geometry: generateCentralRadiator(),
        position: [0, 0.44, radZ],
        rotation: [-0.45, 0, 0],
      };

    case 'radiatorDuct':
      return {
        geometry: generateRadiatorAirDuct(),
        position: [0, 0.49, radZ - 0.06],
        rotation: [-0.45, 0, 0],
      };

    case 'hoodFin': {
      const isL = id.includes('-L-');
      // Orient roof air guide fins longitudinally along Z matching real 992 GT3 RS channels.
      return {
        geometry: generateHoodAirGuideFin(isL),
        position: [isL ? -0.32 : 0.32, 1.25, 0.20],
        rotation: [0, Math.PI / 2, 0],
      };
    }

    case 'oilCooler': {
      const isL = id.includes('-L-');
      // Positioned in front bumper side intakes, clear of both front tyres (z > -1.787) and central radiator (|x| < 0.39).
      return {
        geometry: generateAuxiliaryOilCooler(),
        position: [isL ? -0.56 : 0.56, 0.34, fz - 0.49],
        rotation: [0, isL ? -0.25 : 0.25, 0],
      };
    }

    case 'coolingFan': {
      const isL = id.includes('-L-');
      return {
        geometry: generateElectricCoolingFan(),
        position: [isL ? -0.16 : 0.16, 0.44, radZ + 0.04],
        rotation: [-0.45 + Math.PI / 2, 0, 0],
        isKinematic: true,
      };
    }

    case 'expansionTank':
      return {
        geometry: generateExpansionTank(),
        position: [-0.42, 0.65, eng[2] + 0.30],
        rotation: [0, 0, 0.30],
      };

    case 'coolantPipe': {
      const isFeed = id.includes('feed');
      return {
        geometry: generateCoolantPipe(isFeed, ctx.layout),
        position: [0, 0, 0],
      };
    }

    case 'waterPump':
      return {
        geometry: generateWaterPump(),
        position: [0, eng[1] - 0.05, eng[2] + 0.36],
        rotation: [Math.PI / 2, 0, 0],
        isKinematic: true,
      };

    default:
      throw new Error(`Unknown generator ${genName} for Cooling part ${id}`);
  }
}

/**
 * Procedural generator router for System 70 (Fuel System, 9 parts).
 */
export function generateFuelPart(
  id: string,
  genName: string,
  ctx: ThermalContext = createDefaultThermalContext()
): GeneratedPart {
  const fz = ctx.layout.frontAxleZ;

  switch (genName) {
    case 'fuelTank':
      return {
        geometry: generateFuelTank(),
        position: [0, 0.38, fz + 0.45],
      };

    case 'fuelPump':
      return {
        geometry: generateFuelPumpModule(),
        position: [0.12, 0.48, fz + 0.45],
      };

    case 'fillerNeck':
      return {
        geometry: generateFillerNeck(ctx.layout),
        position: [0, 0, 0],
      };

    case 'levelSender':
      return {
        geometry: generateLevelSender(),
        position: [-0.12, 0.48, fz + 0.45],
      };

    case 'ventValve':
      return {
        geometry: generateVentValve(),
        position: [0, 0.52, fz + 0.55],
      };

    case 'evapCanister':
      return {
        geometry: generateEvapCanister(),
        position: [-0.28, 0.42, fz + 0.58],
      };

    case 'fuelLine': {
      const isFeed = id.includes('feed');
      return {
        geometry: generateFuelLine(isFeed, ctx.layout),
        position: [0, 0, 0],
      };
    }

    case 'fuelFilter':
      return {
        geometry: generateFuelFilter(),
        position: [0.08, 0.22, 0.10],
        rotation: [Math.PI / 2, 0, 0],
      };

    default:
      throw new Error(`Unknown generator ${genName} for Fuel part ${id}`);
  }
}
