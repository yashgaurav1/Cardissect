import { create } from 'zustand';
import {
  RunMode,
  TelemetrySnapshot,
  computeTelemetryAtT,
} from '../simulation/simulationTelemetry';

export type { RunMode, TelemetrySnapshot };
export { computeTelemetryAtT };

interface SimulationStoreState {
  runMode: RunMode;
  timelineT: number; // 0.0 to 1.0
  isPlaying: boolean;
  playbackSpeed: number; // 1.0x, 0.25x
  audioEnabled: boolean;
  telemetry: TelemetrySnapshot;
  activeVehicleData: any | null;
  manualRPM: number | null; // null when following run model; number when manual override
  manualCrankDeg: number | null; // 0..720 deg manual crank-angle scrub (null when running)
  isDraggingRPM: boolean;
  /** Manual mechanical inspection overrides (driven directly into 3D kinematics). */
  manualGear: number | null; // 1..7 when overridden, null follows run model
  steeringAngleDeg: number; // -30..+30 deg front-wheel steer angle
  suspensionCompressionMM: number; // -35..+45 mm vertical jounce (+ = compressed)
  brakeApplication: number; // 0..1 hydraulic brake demand

  // Actions
  setRunMode: (mode: RunMode) => void;
  setTimelineT: (t: number) => void;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  toggleAudio: () => void;
  updateTelemetry: (snapshot: Partial<TelemetrySnapshot>) => void;
  setActiveVehicleData: (vehicle: any) => void;
  setManualRPM: (rpm: number | null) => void;
  setManualCrankDeg: (deg: number | null) => void;
  setIsDraggingRPM: (dragging: boolean) => void;
  setManualGear: (gear: number | null) => void;
  setSteeringAngleDeg: (deg: number) => void;
  setSuspensionCompressionMM: (mm: number) => void;
  setBrakeApplication: (level: number) => void;
  resetMechanicalControls: () => void;
}

export const useSimulationStore = create<SimulationStoreState>((set) => ({
  runMode: 'standing_start',
  timelineT: 0.0,
  isPlaying: false,
  playbackSpeed: 1.0,
  audioEnabled: false,
  telemetry: computeTelemetryAtT('standing_start', 0.0),
  activeVehicleData: null,
  manualRPM: null,
  manualCrankDeg: null,
  isDraggingRPM: false,
  manualGear: null,
  steeringAngleDeg: 0,
  suspensionCompressionMM: 0,
  brakeApplication: 0,

  setRunMode: (mode) =>
    set((state) => ({
      runMode: mode,
      timelineT: 0.0,
      manualRPM: null,
      telemetry: computeTelemetryAtT(mode, 0.0, state.activeVehicleData),
    })),

  setTimelineT: (t) =>
    set((state) => {
      const clamped = Math.max(0, Math.min(1, t));
      return {
        timelineT: clamped,
        manualRPM: null,
        telemetry: computeTelemetryAtT(state.runMode, clamped, state.activeVehicleData),
      };
    }),

  togglePlay: () =>
    set((state) => {
      const nextPlaying = !state.isPlaying;
      return {
        isPlaying: nextPlaying,
        manualRPM: nextPlaying ? null : state.manualRPM,
        manualCrankDeg: nextPlaying ? null : state.manualCrankDeg,
      };
    }),

  setPlaying: (playing) =>
    set((state) => ({
      isPlaying: playing,
      manualRPM: playing ? null : state.manualRPM,
      manualCrankDeg: playing ? null : state.manualCrankDeg,
    })),

  setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
  toggleAudio: () => set((state) => ({ audioEnabled: !state.audioEnabled })),
  updateTelemetry: (snapshot) =>
    set((state) => ({ telemetry: { ...state.telemetry, ...snapshot } })),

  setActiveVehicleData: (vehicle) =>
    set((state) => ({
      activeVehicleData: vehicle,
      telemetry: computeTelemetryAtT(state.runMode, state.timelineT, vehicle),
    })),

  setManualRPM: (rpm) =>
    set((state) => {
      if (rpm === null) {
        return {
          manualRPM: null,
          telemetry: computeTelemetryAtT(state.runMode, state.timelineT, state.activeVehicleData),
        };
      }
      return {
        manualRPM: rpm,
        isPlaying: false, // Pauses the run while used
        telemetry: {
          ...state.telemetry,
          engineRPM: rpm,
        },
      };
    }),

  setManualCrankDeg: (deg) =>
    set({
      manualCrankDeg: deg === null ? null : ((deg % 720) + 720) % 720,
      isPlaying: false,
    }),

  setIsDraggingRPM: (dragging) => set({ isDraggingRPM: dragging }),

  setManualGear: (gear) =>
    set((state) => ({
      manualGear: gear === null ? null : Math.max(1, Math.min(7, Math.round(gear))),
      telemetry:
        gear === null
          ? computeTelemetryAtT(state.runMode, state.timelineT, state.activeVehicleData)
          : { ...state.telemetry, activeGear: Math.max(1, Math.min(7, Math.round(gear))) },
    })),

  setSteeringAngleDeg: (deg) =>
    set({ steeringAngleDeg: Math.max(-30, Math.min(30, deg)) }),

  setSuspensionCompressionMM: (mm) =>
    set({ suspensionCompressionMM: Math.max(-35, Math.min(45, mm)) }),

  setBrakeApplication: (level) =>
    set({ brakeApplication: Math.max(0, Math.min(1, level)) }),

  resetMechanicalControls: () =>
    set((state) => ({
      manualRPM: null,
      manualCrankDeg: null,
      manualGear: null,
      steeringAngleDeg: 0,
      suspensionCompressionMM: 0,
      brakeApplication: 0,
      telemetry: computeTelemetryAtT(state.runMode, state.timelineT, state.activeVehicleData),
    })),
}));
