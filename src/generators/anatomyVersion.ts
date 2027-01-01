import { publicUrl } from '../utils/publicUrl';

/** Bump whenever scripts/blender-build.ts regenerates systems/*.glb or anatomy.index.json. */
export const ANATOMY_VERSION = '20270101g';

export function anatomyUrl(path: string): string {
  return `${publicUrl(path)}?v=${ANATOMY_VERSION}`;
}
