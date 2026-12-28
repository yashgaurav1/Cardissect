/** Bump whenever scripts/build-anatomy.ts regenerates systems/*.glb or anatomy.index.json. */
export const ANATOMY_VERSION = '20261228b';

export function anatomyUrl(path: string): string {
  return `${path}?v=${ANATOMY_VERSION}`;
}
