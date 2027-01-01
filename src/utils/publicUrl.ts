/** Files in public/ sit under a prefix on GitHub Pages and at the root everywhere else. Next only adds it to its own links. */
export const publicUrl = (path: string): string => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
