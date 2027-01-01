import { getEncyclopediaEntry } from '../../data/componentEncyclopedia';
import type { FleetModel } from './fleetTypes';

/** Parts the encyclopedia lists as working with the selected one; they stay solid while the rest dims. */
export function relatedParts(model: FleetModel, selectedPartId: string | null): Set<string> {
  const out = new Set<string>();
  const sel = selectedPartId ? model.parts.find((p) => p.id === selectedPartId) : undefined;
  const entry = sel && getEncyclopediaEntry(sel.name, sel.system);
  for (const rel of entry?.related ?? []) {
    for (const p of model.parts) {
      if (p.system === rel.code && (!rel.keyword || `${p.name} ${p.baseName ?? ''}`.toLowerCase().includes(rel.keyword.toLowerCase()))) out.add(p.id);
    }
  }
  return out;
}
