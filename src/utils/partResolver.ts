import type { PartNode } from '../types/vehicle';
import { AnatomyNode, findAnatomyNode } from '../types/anatomy';

export function resolveSelectedPart(
  selectedPartId: string | null,
  parts: PartNode[],
  anatomyTree?: AnatomyNode | null
): PartNode | null {
  if (!selectedPartId) return null;
  const found = parts.find((p) => p.id === selectedPartId);
  if (found) return found;
  if (!anatomyTree) return null;
  const node = findAnatomyNode(anatomyTree, selectedPartId);
  if (!node) return null;
  return {
    id: node.id,
    name: node.name,
    systemCode: node.systemCode as any,
    subCode: '00',
    side: 'C',
    material: node.fidelity === 'stand-in' ? 'Lightweight Carbon / Alloy' : 'Illustrative mechanical geometry',
    supplierOEM: null,
    massKG: {
      value: null,
      unit: 'kg',
      source: null,
      confidence: 'estimated',
    },
    explodeVector: [0, 0, 0],
    explodeDistanceMM: 0,
    meshIdentifier: node.id,
  } as PartNode;
}
