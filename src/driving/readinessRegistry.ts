import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { hasDedicatedModule } from '../vehicles/dedicated';

export type ReadinessTier =
  | 'Catalogue Only'
  | 'Exterior Ready'
  | 'Cockpit Ready'
  | 'Audio Ready'
  | 'Drive Ready'
  | 'AI Race Ready'
  | 'Multiplayer Ready';

export interface VehicleReadinessEntry {
  id: string;
  make: string;
  model: string;
  year: number | null;
  powertrain: 'ICE' | 'Hybrid' | 'EV';
  exteriorKind: 'Stand-in + Procedural' | 'Educational approximation';
  cockpitKind: 'Stand-in interior' | 'Illustrative cockpit';
  audioKind: 'Synthesized Web Audio';
  tier: ReadinessTier;
  flags: {
    exteriorReady: boolean;
    cockpitReady: boolean;
    audioReady: boolean;
    driveReady: boolean;
    aiRaceReady: boolean;
    multiplayerReady: boolean;
  };
}

const VALIDATED_MULTIPLAYER = new Set(['porsche-911-gt3-rs-992', 'lamborghini-huracan-sto', 'rimac-nevera']);
const VALIDATED_AI_RACE = new Set(['porsche-911-gt3-rs-992', 'lamborghini-huracan-sto', 'rimac-nevera']);

export function getVehicleReadiness(id: string): VehicleReadinessEntry {
  const v = (VEHICLE_REGISTRY as Record<string, any>)[id];
  const isEV = !v?.engine && !!v?.electricDrive;
  const isHybrid = !!v?.engine && !!v?.electricDrive;
  const powertrain = isEV ? 'EV' : isHybrid ? 'Hybrid' : 'ICE';
  const dedicated = hasDedicatedModule(id);
  const mpReady = VALIDATED_MULTIPLAYER.has(id);
  const aiReady = VALIDATED_AI_RACE.has(id);

  // Every catalog vehicle has procedural exterior, illustrative cockpit, firing-order/EV synth, and derived dynamics config;
  // only vehicles validated in live driving/AI/multiplayer tests are marked AI Race Ready / Multiplayer Ready.
  const tier: ReadinessTier = mpReady ? 'Multiplayer Ready' : aiReady ? 'AI Race Ready' : 'Drive Ready';

  return {
    id,
    make: String(v?.make ?? ''),
    model: String(v?.model ?? id),
    year: v?.year ?? null,
    powertrain,
    exteriorKind: dedicated ? 'Stand-in + Procedural' : 'Educational approximation',
    cockpitKind: dedicated ? 'Stand-in interior' : 'Illustrative cockpit',
    audioKind: 'Synthesized Web Audio',
    tier,
    flags: {
      exteriorReady: true,
      cockpitReady: true,
      audioReady: true,
      driveReady: true,
      aiRaceReady: aiReady,
      multiplayerReady: mpReady,
    },
  };
}

export function getFleetReadinessSummary() {
  const all = Object.keys(VEHICLE_REGISTRY).map(getVehicleReadiness);
  return {
    total: all.length,
    exteriorReady: all.filter((e) => e.flags.exteriorReady).length,
    cockpitReady: all.filter((e) => e.flags.cockpitReady).length,
    audioReady: all.filter((e) => e.flags.audioReady).length,
    driveReady: all.filter((e) => e.flags.driveReady).length,
    aiRaceReady: all.filter((e) => e.flags.aiRaceReady).length,
    multiplayerReady: all.filter((e) => e.flags.multiplayerReady).length,
    entries: all,
  };
}
