export interface EvidenceCount { published: number; derived: number; estimated: number }

/** Counts every sourced figure in a record by its evidence label. */
export function countEvidence(rec: unknown): EvidenceCount {
  const c: EvidenceCount = { published: 0, derived: 0, estimated: 0 };
  const walk = (o: unknown) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(walk);
    const r = o as Record<string, unknown>;
    if (typeof r.confidence === 'string' && typeof r.value === 'number') {
      const k = r.confidence as keyof EvidenceCount;
      if (k in c) c[k] += 1;
      return;
    }
    Object.values(r).forEach(walk);
  };
  walk(rec);
  return c;
}
