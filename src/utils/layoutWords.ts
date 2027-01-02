/** "Mid-RWD" in words. */
export function layoutWords(layout: unknown, engine: boolean): string | null {
  if (typeof layout !== 'string') return null;
  const where = /^(Mid|MR|M4)/.test(layout) ? 'Mid-engined' : /^(Rear|RR)/.test(layout) ? 'Rear-engined' : 'Front-engined';
  const driven = /(AWD|4)$/.test(layout) ? 'four-wheel drive' : 'rear-wheel drive';
  return engine ? `${where}, ${driven}` : driven[0].toUpperCase() + driven.slice(1);
}
