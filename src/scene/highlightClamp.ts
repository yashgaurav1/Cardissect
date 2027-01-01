import { ShaderChunk } from 'three';

/** Brightest linear value a surface may send to bloom. Lamps and highlights still pass the bloom threshold of 1. */
export const HIGHLIGHT_LIMIT = 3;

const WRITE = 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );';

/**
 * Glass and lacquer mirror the studio's point-like lights as a few pixels hundreds of times brighter than white,
 * which bloom then smears into a large glare. Cap every lit surface before it reaches the effects.
 * Must run before the first material compiles; safe to call twice.
 */
export function clampHighlights(chunks: { opaque_fragment: string } = ShaderChunk) {
  if (chunks.opaque_fragment.includes('HIGHLIGHT_LIMIT')) return;
  if (!chunks.opaque_fragment.includes(WRITE)) throw new Error('three changed opaque_fragment: update highlightClamp.ts');
  chunks.opaque_fragment = chunks.opaque_fragment.replace(
    WRITE,
    `/* HIGHLIGHT_LIMIT */ gl_FragColor = vec4( min( outgoingLight, vec3( ${HIGHLIGHT_LIMIT.toFixed(1)} ) ), diffuseColor.a );`
  );
}
