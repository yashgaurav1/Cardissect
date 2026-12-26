import { create } from 'zustand';
import { VehicleRecord, PartNode } from '../types/vehicle';

export type DissectionLevel = 0 | 1 | 2 | 3 | 4;

/** Explode amount each level opens at: Systems separates the systems, Parts pulls every part apart. */
export const LEVEL_EXPLODE: Record<DissectionLevel, number> = { 0: 0, 1: 0, 2: 0.45, 3: 1, 4: 0 };
export type CompareMode = 'none' | 'ghost_overlay' | 'split_view';
export type SectionAxis = 'x' | 'y' | 'z';
export type DoorKinematicType = 'conventional' | 'dihedral' | 'gullwing' | 'coach' | 'scissor';
export type RideHeightMode = 'normal' | 'track' | 'lift';

export interface ClosuresState {
  doors: number;        // 0.0 to 1.0 (open amount)
  bonnet: number;       // 0.0 to 1.0 (front hood / frunk)
  engineCover: number;  // 0.0 to 1.0 (rear decklid / engine clamshell)
  steeringLock: number; // -35 to +35 degrees
  activeWing: number;   // 0.0 (DRS), 0.35 (cruise), 1.0 (airbrake)
  rideHeightMode: RideHeightMode;
  rideHeightOffsetMM: number; // -20 to +40 mm
  hudOpen: boolean;     // whether closures HUD is open
}

export interface SectionPlanesState {
  enabled: boolean;
  axis: SectionAxis;
  offset: number; // Coordinate offset in meters along active axis
  inverted: boolean; // Flip normal direction to view opposite side
  showPlaneMesh: boolean; // Render 3D translucent CAD cutting plane
  autoScan: boolean; // Continuous motorized sweep animation
  scanSpeed: number; // Sweep frequency multiplier (0.5x, 1.0x, 2.0x)
  stationPreset: string | null; // Named metrology station
  x: number;
  y: number;
  z: number;
}

interface VehicleStoreState {
  activeVehicleId: string;
  vehicleData: VehicleRecord | null;
  compareVehicleId: string | null;
  compareVehicleData: VehicleRecord | null;
  compareMode: CompareMode;
  dissectionLevel: DissectionLevel;
  isolatedPartId: string | null;
  selectedPartId: string | null;
  hiddenPartIds: string[];
  explodeAmount: number; // 0.0 to 1.0
  ghostOpacity: number;  // 0.0 to 1.0
  sectionPlanes: SectionPlanesState;
  closures: ClosuresState;
  activeSystemFilters: string[]; // ADS-2026 system codes
  customGLBUrl: string | null;

  // Actions
  setActiveVehicle: (id: string, data: VehicleRecord) => void;
  setCompareVehicle: (id: string | null, data: VehicleRecord | null) => void;
  setCompareMode: (mode: CompareMode) => void;
  setDissectionLevel: (level: DissectionLevel) => void;
  isolatePart: (partId: string | null) => void;
  selectPart: (partId: string | null) => void;
  toggleHidePart: (partId: string) => void;
  showAllHiddenParts: () => void;
  setExplodeAmount: (amount: number) => void;
  setGhostOpacity: (opacity: number) => void;
  setSectionPlanes: (planes: Partial<SectionPlanesState>) => void;
  setClosure: <K extends keyof ClosuresState>(key: K, value: ClosuresState[K]) => void;
  setRideHeightMode: (mode: RideHeightMode) => void;
  setRideHeightOffset: (mm: number) => void;
  toggleDoors: () => void;
  toggleBonnet: () => void;
  toggleEngineCover: () => void;
  toggleActiveWing: () => void;
  toggleClosuresHUD: () => void;
  resetClosures: () => void;
  toggleAllClosures: () => void;
  toggleSystemFilter: (code: string) => void;
  clearSystemFilters: () => void;
  setCustomGLBUrl: (url: string | null) => void;
}

export const useVehicleStore = create<VehicleStoreState>((set) => ({
  activeVehicleId: 'porsche-911-gt3-rs-992',
  vehicleData: null,
  compareVehicleId: null,
  compareVehicleData: null,
  compareMode: 'none',
  dissectionLevel: 0,
  isolatedPartId: null,
  selectedPartId: null,
  hiddenPartIds: [],
  explodeAmount: 0.0,
  ghostOpacity: 0.15,
  sectionPlanes: {
    enabled: false,
    axis: 'y',
    offset: 0,
    inverted: false,
    showPlaneMesh: true,
    autoScan: false,
    scanSpeed: 1.0,
    stationPreset: null,
    x: 0,
    y: 0,
    z: 0,
  },
  closures: {
    doors: 0.0,
    bonnet: 0.0,
    engineCover: 0.0,
    steeringLock: 0.0,
    activeWing: 0.35,
    rideHeightMode: 'normal',
    rideHeightOffsetMM: 0,
    hudOpen: false,
  },
  activeSystemFilters: [],
  customGLBUrl: null,

  setActiveVehicle: (id, data) => set({ activeVehicleId: id, vehicleData: data, hiddenPartIds: [], activeSystemFilters: [] }),
  setCompareVehicle: (id, data) => set({ compareVehicleId: id, compareVehicleData: data }),
  setCompareMode: (mode) => set({ compareMode: mode }),
  // Each level carries its own explode amount, so picking "Systems" or "Parts" visibly takes the car apart.
  setDissectionLevel: (level) => set({ dissectionLevel: level, explodeAmount: LEVEL_EXPLODE[level] ?? 0 }),
  isolatePart: (partId) =>
    set({
      isolatedPartId: partId,
      ...(partId ? { selectedPartId: partId } : {}),
    }),
  selectPart: (partId) => set({ selectedPartId: partId }),
  toggleHidePart: (partId) =>
    set((state) => {
      const hidden = state.hiddenPartIds.includes(partId);
      const hiddenPartIds = hidden
        ? state.hiddenPartIds.filter((id) => id !== partId)
        : [...state.hiddenPartIds, partId];
      return {
        hiddenPartIds,
        selectedPartId: !hidden && state.selectedPartId === partId ? null : state.selectedPartId,
        isolatedPartId: !hidden && state.isolatedPartId === partId ? null : state.isolatedPartId,
      };
    }),
  showAllHiddenParts: () => set({ hiddenPartIds: [] }),
  // Explode only applies from level 2, so moving the slider up from L0/L1 steps the view to L2.
  setExplodeAmount: (amount) =>
    set((state) => {
      const explodeAmount = Math.max(0, Math.min(1, amount));
      return explodeAmount > 0 && state.dissectionLevel < 2 ? { explodeAmount, dissectionLevel: 2 } : { explodeAmount };
    }),
  setGhostOpacity: (opacity) => set({ ghostOpacity: Math.max(0, Math.min(1, opacity)) }),
  setSectionPlanes: (planes) =>
    set((state) => ({ sectionPlanes: { ...state.sectionPlanes, ...planes } })),
  setClosure: (key, value) =>
    set((state) => ({ closures: { ...state.closures, [key]: value } })),
  setRideHeightMode: (mode) =>
    set((state) => {
      const offset = mode === 'track' ? -10 : mode === 'lift' ? 30 : 0;
      return {
        closures: {
          ...state.closures,
          rideHeightMode: mode,
          rideHeightOffsetMM: offset,
        },
      };
    }),
  setRideHeightOffset: (mm) =>
    set((state) => {
      const clamped = Math.max(-20, Math.min(40, mm));
      const mode = clamped <= -8 ? 'track' : clamped >= 20 ? 'lift' : 'normal';
      return {
        closures: {
          ...state.closures,
          rideHeightMode: mode,
          rideHeightOffsetMM: clamped,
        },
      };
    }),
  toggleDoors: () =>
    set((state) => ({
      closures: { ...state.closures, doors: state.closures.doors > 0.1 ? 0.0 : 1.0 },
    })),
  toggleBonnet: () =>
    set((state) => ({
      closures: { ...state.closures, bonnet: state.closures.bonnet > 0.1 ? 0.0 : 1.0 },
    })),
  toggleEngineCover: () =>
    set((state) => ({
      closures: { ...state.closures, engineCover: state.closures.engineCover > 0.1 ? 0.0 : 1.0 },
    })),
  toggleActiveWing: () =>
    set((state) => ({
      closures: {
        ...state.closures,
        activeWing: state.closures.activeWing >= 0.9 ? 0.0 : state.closures.activeWing > 0.2 ? 1.0 : 0.35,
      },
    })),
  toggleClosuresHUD: () =>
    set((state) => ({
      closures: { ...state.closures, hudOpen: !state.closures.hudOpen },
    })),
  resetClosures: () =>
    set((state) => ({
      closures: {
        ...state.closures,
        doors: 0.0,
        bonnet: 0.0,
        engineCover: 0.0,
        steeringLock: 0.0,
        activeWing: 0.35,
        rideHeightMode: 'normal',
        rideHeightOffsetMM: 0,
      },
    })),
  toggleAllClosures: () =>
    set((state) => {
      const anyOpen = state.closures.doors > 0.1 || state.closures.bonnet > 0.1 || state.closures.engineCover > 0.1;
      const target = anyOpen ? 0.0 : 1.0;
      return {
        closures: {
          ...state.closures,
          doors: target,
          bonnet: target,
          engineCover: target,
        },
      };
    }),
  toggleSystemFilter: (code) =>
    set((state) => {
      const exists = state.activeSystemFilters.includes(code);
      return {
        activeSystemFilters: exists
          ? state.activeSystemFilters.filter((c) => c !== code)
          : [...state.activeSystemFilters, code],
      };
    }),
  clearSystemFilters: () => set({ activeSystemFilters: [] }),
  setCustomGLBUrl: (url) => set({ customGLBUrl: url }),
}));
