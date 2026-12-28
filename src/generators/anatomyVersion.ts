/** Bump whenever scripts/build-anatomy.ts regenerates systems/*.glb or anatomy.index.json. */
export const ANATOMY_VERSION = '20261228c';

export function anatomyUrl(path: string): string {
  return `${path}?v=${ANATOMY_VERSION}`;
}
