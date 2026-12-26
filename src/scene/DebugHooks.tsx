'use client';

import * as THREE from 'three';
import { RootState } from '@react-three/fiber';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { useSimulationStore } from '../stores/simulationStore';

interface DebugHooksConfig {
  ariaLabel?: string;
}

export function handleCanvasCreated(state: RootState, config?: DebugHooksConfig) {
  if (config?.ariaLabel) {
    state.gl.domElement.setAttribute('role', 'img');
    state.gl.domElement.setAttribute('aria-label', config.ariaLabel);
  }

  // R1: WebGL context-loss and restore handling
  const canvas = state.gl.domElement;
  const onContextLost = (e: Event) => {
    e.preventDefault(); // Tells browser we will handle restoration
    useUIStore.setState({ modelLoadError: 'context-lost' });
  };
  const onContextRestored = () => {
    useUIStore.setState({ modelLoadError: null });
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // Exposed for QA scripts (scripts/shots.ts, scripts/journey.ts) only when NEXT_PUBLIC_QA=1 is enabled (X3)
  if (
    process.env.NEXT_PUBLIC_QA === '1' ||
    (typeof window !== 'undefined' && ((window as any).__QA_MODE__ === true || (window as any).__cardissect_qa === true))
  ) {
    const w = window as unknown as Record<string, unknown>;
    w.__cardissect = state;
    w.__r3f = state;
    w.THREE = THREE;
    w.__cardissectStores = {
      vehicle: useVehicleStore,
      ui: useUIStore,
      sim: useSimulationStore,
    };
  }
}
