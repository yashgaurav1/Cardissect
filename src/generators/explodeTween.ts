import { create } from 'zustand';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import { smoothDamp } from '../vehicles/fleet/engineMotion';

/** The explode amount as shown: eases toward the chosen amount, so the 911's systems glide like every other car's. */
export const useExplodeTween = create<{ value: number }>(() => ({ value: useVehicleStore.getState().explodeAmount }));

/** Drives the tween from the render loop; mount once, inside the canvas. */
export function useDriveExplodeTween() {
  const vel = useRef({ v: 0 });
  useFrame((state, delta) => {
    const target = useVehicleStore.getState().explodeAmount;
    const cur = useExplodeTween.getState().value;
    if (cur === target) return;
    const jump = window.matchMedia('(prefers-reduced-motion: reduce)').matches || (window as any).__QA_MODE__ === true;
    const next = jump ? target : smoothDamp(cur, target, vel.current, 0.34, Math.min(delta, 0.05));
    useExplodeTween.setState({ value: Math.abs(next - target) < 0.0008 ? target : next });
    state.invalidate();
  });
}
