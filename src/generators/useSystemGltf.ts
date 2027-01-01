import { useGLTF } from '@react-three/drei';
import { useUIStore } from '../stores/uiStore';
import { anatomyUrl } from './anatomyVersion';

/** Weak devices get a simplified copy of every system, as they already do for the body. */
export function systemUrl(code: string, low: boolean): string {
  return anatomyUrl(`/models/porsche-911-gt3-rs-992/systems/${code}${low ? '.low' : ''}.glb`);
}

/** One Blender-built system of the 911, at the detail this device can draw smoothly. */
export function useSystemGltf(code: string) {
  return useGLTF(systemUrl(code, useUIStore((s) => s.lowPolyModel)), false, true);
}
