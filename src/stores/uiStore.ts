import { create } from 'zustand';

export type WorkbenchTab = 'film' | 'model' | 'cockpit' | 'fleet' | 'datasheet';
export type CameraPreset =
  | 'iso'
  | 'front'
  | 'rear'
  | 'top'
  | 'underside'
  | 'left'
  | 'right'
  | 'three_quarter'
  | 'rear_three_quarter'
  | 'driver'
  | 'engine_bay'
  | 'wheel_brake'
  | 'engine_crankshaft'
  | 'engine_pistons'
  | 'engine_head'
  | 'engine_valvetrain'
  | 'engine_intake';
export type UnitSystem = 'metric' | 'us' | 'uk';
export type ThemePalette = 'direction_b';
/** Backdrop environment behind the 3D workbench. Warm obsidian dark studio is the Cinematic Showroom default. */
export type StudioBackdrop = 'white' | 'neutral' | 'dark' | 'dramatic';
export const STUDIO_BG_HEX: Record<StudioBackdrop, string> = {
  white: '#F7F6F3',
  neutral: '#D6D4CE',
  dark: '#0E0D0B',
  dramatic: '#09090A',
};
export const isLightStudio = (b: StudioBackdrop): boolean => b === 'white' || b === 'neutral';
export type QualityTier = 'ultra' | 'high' | 'performance';

interface UIStoreState {
  activeTab: WorkbenchTab;
  cameraPreset: CameraPreset;
  orthographic: boolean;
  measureMode: boolean;
  edgeDisplay: boolean;
  inspectionMode: boolean;
  guidedTourId: string | null;
  guidedTourStep: number;
  unitSystem: UnitSystem;
  themePalette: ThemePalette;
  studioBackdrop: StudioBackdrop;
  setStudioBackdrop: (backdrop: StudioBackdrop) => void;
  qualityTier: QualityTier;
  /** True when the tier was forced with ?tier=; automatic downgrades are then skipped. */
  qualityTierLocked: boolean;
  /** False until the initial tier is decided, so the model is fetched once at the right size. */
  qualityTierResolved: boolean;
  /** Model resolution chosen with the initial tier; later downgrades do not re-download the model. */
  lowPolyModel: boolean;
  /** Set when a 3D model fails to load; shown as an error panel over the viewport. */
  modelLoadError: string | null;
  bodyOpacity: number; // 0.0 to 1.0 (1.0 = fully opaque)
  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  gpuModalOpen: boolean;
  turntableActive: boolean;
  workbenchTelemetryTab: 'aero' | 'thermal' | 'chassis' | 'powertrain' | 'driver' | 'avionics' | 'interior' | 'none';
  caliperPoints: {
    p1: [number, number, number] | null;
    p2: [number, number, number] | null;
  };
  activeOverlays: {
    callouts: boolean;
    groundGrid: boolean;
    airflowParticles: boolean;
    intakePath: boolean;
    thermalMap: boolean;
    torquePath: boolean;
    coolantCircuit: boolean;
    exhaustPath: boolean;
    brakingForces: boolean;
    suspensionArrows: boolean;
  };
  leftDockOpen: boolean;
  /** Height in px of everything docked below the 3D view (controls, and the sheet on phones). */
  bottomDockPx: number;
  rightDockOpen: boolean;

  // Audio state
  soundEnabled: boolean;
  soundVolume: number;
  engineRunning: boolean;
  toggleSound: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setEngineRunning: (running: boolean) => void;

  // Actions
  setActiveTab: (tab: WorkbenchTab) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleOrthographic: () => void;
  toggleMeasureMode: () => void;
  toggleEdgeDisplay: () => void;
  toggleInspectionMode: () => void;
  setGuidedTour: (tourId: string | null, step?: number) => void;
  setUnitSystem: (units: UnitSystem) => void;
  setThemePalette: (theme: ThemePalette) => void;
  setQualityTier: (tier: QualityTier) => void;
  cycleQualityTier: () => void;
  setBodyOpacity: (opacity: number) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  setShortcutsModalOpen: (open: boolean) => void;
  toggleShortcutsModal: () => void;
  setGpuModalOpen: (open: boolean) => void;
  toggleGpuModal: () => void;
  setTurntableActive: (active: boolean) => void;
  toggleTurntable: () => void;
  setWorkbenchTelemetryTab: (tab: 'aero' | 'thermal' | 'chassis' | 'powertrain' | 'driver' | 'avionics' | 'interior' | 'none') => void;
  setCaliperPoint: (point: [number, number, number]) => void;
  clearCaliperPoints: () => void;
  toggleOverlay: (overlay: keyof UIStoreState['activeOverlays']) => void;
  toggleLeftDock: () => void;
  toggleRightDock: () => void;
}

export const useUIStore = create<UIStoreState>((set) => ({
  activeTab: 'model',
  cameraPreset: 'three_quarter',
  orthographic: false,
  measureMode: false,
  edgeDisplay: false,
  inspectionMode: false,
  guidedTourId: null,
  guidedTourStep: 0,
  unitSystem: 'metric',
  themePalette: 'direction_b',
  studioBackdrop: 'dark',
  setStudioBackdrop: (backdrop) => {
    try {
      window.localStorage.setItem('cardissect.backdrop', backdrop);
    } catch {
      /* storage unavailable: keep the choice for this visit only */
    }
    set({ studioBackdrop: backdrop });
  },
  qualityTier: 'high',
  qualityTierLocked: false,
  qualityTierResolved: false,
  lowPolyModel: false,
  modelLoadError: null,
  bodyOpacity: 1.0,
  commandPaletteOpen: false,
  shortcutsModalOpen: false,
  gpuModalOpen: false,
  turntableActive: false,
  workbenchTelemetryTab: 'none',
  caliperPoints: {
    p1: null,
    p2: null,
  },
  activeOverlays: {
    callouts: false,
    groundGrid: false,
    airflowParticles: false,
    intakePath: false,
    thermalMap: false,
    torquePath: false,
    coolantCircuit: false,
    exhaustPath: false,
    brakingForces: false,
    suspensionArrows: false,
  },
  leftDockOpen: false,
  bottomDockPx: 56,
  rightDockOpen: false,

  soundEnabled: false,
  soundVolume: 0.8,
  engineRunning: false,
  toggleSound: () =>
    set((state) => {
      const next = !state.soundEnabled;
      try {
        window.localStorage.setItem('cardissect.soundEnabled', next ? '1' : '0');
      } catch {}
      return { soundEnabled: next };
    }),
  setSoundEnabled: (enabled) => {
    try {
      window.localStorage.setItem('cardissect.soundEnabled', enabled ? '1' : '0');
    } catch {}
    set({ soundEnabled: enabled });
  },
  setSoundVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    try {
      window.localStorage.setItem('cardissect.soundVolume', clamped.toString());
    } catch {}
    set({ soundVolume: clamped });
  },
  setEngineRunning: (running) => set({ engineRunning: running }),

  setActiveTab: (tab) => set({ activeTab: tab }),
  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  toggleOrthographic: () => set((state) => ({ orthographic: !state.orthographic })),
  toggleMeasureMode: () =>
    set((state) => ({
      measureMode: !state.measureMode,
      caliperPoints: state.measureMode ? { p1: null, p2: null } : state.caliperPoints,
    })),
  toggleEdgeDisplay: () => set((state) => ({ edgeDisplay: !state.edgeDisplay })),
  toggleInspectionMode: () => set((state) => ({ inspectionMode: !state.inspectionMode })),
  setGuidedTour: (tourId, step = 0) => set({ guidedTourId: tourId, guidedTourStep: step }),
  setUnitSystem: (units) => set({ unitSystem: units }),
  setThemePalette: (theme) => set({ themePalette: theme }),
  setQualityTier: (tier) => set({ qualityTier: tier }),
  cycleQualityTier: () =>
    set((state) => {
      const tiers: QualityTier[] = ['ultra', 'high', 'performance'];
      const nextIdx = (tiers.indexOf(state.qualityTier) + 1) % tiers.length;
      return { qualityTier: tiers[nextIdx] };
    }),
  setBodyOpacity: (opacity) => set({ bodyOpacity: Math.max(0.05, Math.min(1.0, opacity)) }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleCommandPalette: () => set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen })),
  setShortcutsModalOpen: (open) => set({ shortcutsModalOpen: open }),
  toggleShortcutsModal: () => set((state) => ({ shortcutsModalOpen: !state.shortcutsModalOpen })),
  setGpuModalOpen: (open) => set({ gpuModalOpen: open }),
  toggleGpuModal: () => set((state) => ({ gpuModalOpen: !state.gpuModalOpen })),
  setTurntableActive: (active) => set({ turntableActive: active }),
  toggleTurntable: () => set((state) => ({ turntableActive: !state.turntableActive })),
  setWorkbenchTelemetryTab: (tab) => set({ workbenchTelemetryTab: tab }),
  setCaliperPoint: (point) =>
    set((state) => {
      if (!state.caliperPoints.p1) {
        return { caliperPoints: { p1: point, p2: null } };
      }
      if (!state.caliperPoints.p2) {
        return { caliperPoints: { p1: state.caliperPoints.p1, p2: point } };
      }
      // If both already set, reset and start with new p1
      return { caliperPoints: { p1: point, p2: null } };
    }),
  clearCaliperPoints: () => set({ caliperPoints: { p1: null, p2: null } }),
  toggleOverlay: (overlay) =>
    set((state) => ({
      activeOverlays: {
        ...state.activeOverlays,
        [overlay]: !state.activeOverlays[overlay],
      },
    })),
  toggleLeftDock: () => set((state) => ({ leftDockOpen: !state.leftDockOpen })),
  toggleRightDock: () => set((state) => ({ rightDockOpen: !state.rightDockOpen })),
}));
