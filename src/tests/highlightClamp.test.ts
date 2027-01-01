import { it } from 'node:test';
import assert from 'node:assert';
import { ShaderChunk } from 'three';
import { clampHighlights } from '../scene/highlightClamp';

it('caps surface brightness before bloom, once, in the installed version of three', () => {
  const chunks = { opaque_fragment: ShaderChunk.opaque_fragment };
  clampHighlights(chunks);
  const once = chunks.opaque_fragment;
  assert.match(once, /min\( outgoingLight, vec3\( 3\.0 \) \)/);
  clampHighlights(chunks);
  assert.strictEqual(chunks.opaque_fragment, once);
});
