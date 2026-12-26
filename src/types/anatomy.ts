import { z } from 'zod';

export const GeometrySourceSchema = z.discriminatedUnion('source', [
  z.object({
    source: z.literal('glb'),
    nodeNames: z.array(z.string()).min(1),
  }),
  z.object({
    source: z.literal('generator'),
    generator: z.string().min(1),
    params: z.record(z.unknown()).optional(),
  }),
  z.object({
    source: z.literal('none'),
    reason: z.string().min(1),
  }),
]);
export type GeometrySource = z.infer<typeof GeometrySourceSchema>;

export const ExplodeDefinitionSchema = z.object({
  axis: z.union([
    z.tuple([z.number(), z.number(), z.number()]),
    z.literal('radial-from-parent'),
  ]),
  distance: z.number(),
  order: z.number().int().min(0).max(10),
});
export type ExplodeDefinition = z.infer<typeof ExplodeDefinitionSchema>;

export const PlacementDefinitionSchema = z.object({
  ref: z.string().optional(),
  offset: z.tuple([z.number(), z.number(), z.number()]).optional(),
  rotation: z.tuple([z.number(), z.number(), z.number()]).optional(),
  scale: z.union([z.number(), z.tuple([z.number(), z.number(), z.number()])]).optional(),
}).optional();
export type PlacementDefinition = z.infer<typeof PlacementDefinitionSchema>;

export const FidelitySchema = z.enum(['stand-in', 'illustrative', 'sourced-shape']);
export type Fidelity = z.infer<typeof FidelitySchema>;

export const NodeKindSchema = z.enum(['car', 'system', 'assembly', 'sub-assembly', 'part']);
export type NodeKind = z.infer<typeof NodeKindSchema>;

export interface AnatomyNode {
  id: string;
  name: string;
  systemCode: string;
  parentId: string | null;
  kind: NodeKind;
  geometry: GeometrySource;
  placement?: PlacementDefinition;
  explode: ExplodeDefinition;
  visibleFrom: number;
  story?: string | null;
  evidence?: string[] | null;
  fidelity: Fidelity;
  children?: AnatomyNode[];
}

export const AnatomyNodeSchema: z.ZodType<AnatomyNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    systemCode: z.string().regex(/^[0-9]{2}$/, 'Must be a 2-digit ADS code or 00'),
    parentId: z.string().nullable(),
    kind: NodeKindSchema,
    geometry: GeometrySourceSchema,
    placement: PlacementDefinitionSchema,
    explode: ExplodeDefinitionSchema,
    visibleFrom: z.number().int().min(0).max(4),
    story: z.string().nullable().optional(),
    evidence: z.array(z.string()).nullable().optional(),
    fidelity: FidelitySchema,
    children: z.array(AnatomyNodeSchema).optional(),
  })
);

export const AnatomyTreeSchema = AnatomyNodeSchema;

/** Flattens an anatomy tree into an array of all nodes. */
export function flattenAnatomyTree(root: AnatomyNode): AnatomyNode[] {
  const result: AnatomyNode[] = [root];
  if (root.children && root.children.length > 0) {
    for (const child of root.children) {
      result.push(...flattenAnatomyTree(child));
    }
  }
  return result;
}

/** Finds a node by id in the anatomy tree. */
export function findAnatomyNode(root: AnatomyNode | null | undefined, id: string): AnatomyNode | null {
  if (!root) return null;
  if (root.id === id) return root;
  if (!root.children) return null;
  for (const child of root.children) {
    const found = findAnatomyNode(child, id);
    if (found) return found;
  }
  return null;
}

/** Returns the path of nodes from the root to the target node. */
export function getAnatomyPath(root: AnatomyNode, targetId: string): AnatomyNode[] {
  function search(node: AnatomyNode, path: AnatomyNode[]): AnatomyNode[] | null {
    const newPath = [...path, node];
    if (node.id === targetId) return newPath;
    if (node.children) {
      for (const child of node.children) {
        const res = search(child, newPath);
        if (res) return res;
      }
    }
    return null;
  }
  return search(root, []) || [];
}

/** Returns all nodes of kind 'part' belonging to a system code. */
export function getPartsForSystem(root: AnatomyNode, systemCode: string): AnatomyNode[] {
  const all = flattenAnatomyTree(root);
  return all.filter((n) => n.kind === 'part' && n.systemCode === systemCode);
}

/** Counts selectable parts (kind === 'part') in the tree. */
export function countSelectableParts(root: AnatomyNode): number {
  const all = flattenAnatomyTree(root);
  return all.filter((n) => n.kind === 'part').length;
}
