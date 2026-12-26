/**
 * Safe URL parsing utilities that never throw exceptions during component rendering (X5).
 */

export function safeHostname(url: string | null | undefined, fallback = 'source'): string {
  if (!url || typeof url !== 'string') return fallback;
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '') || fallback;
  } catch {
    return fallback;
  }
}

export function isValidUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
