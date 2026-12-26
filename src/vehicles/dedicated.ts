/**
 * Cars with a hand-built 3D module (approved GLB plus precomputed anatomy). Kept free of
 * imports so page code can ask this without pulling the 3D stack into its first load.
 */
export const DEDICATED_MODULE_SLUGS: readonly string[] = ['porsche-911-gt3-rs-992'];

export function hasDedicatedModule(slug: string | null | undefined): boolean {
  return !!slug && DEDICATED_MODULE_SLUGS.includes(slug);
}
