'use client';

export type AnalyticsEvent =
  | { name: 'cta_click'; target: string; location?: string }
  | { name: 'part_select'; partId: string; carSlug?: string; level?: number }
  | { name: 'source_click'; url: string; partId?: string }
  | { name: 'dissection_level_change'; level: number; carSlug?: string };

export function trackEvent(event: AnalyticsEvent): void {
  // Privacy-respecting: zero PII, zero third-party telemetry without explicit consent
  if (typeof window !== 'undefined') {
    const w = window as unknown as Record<string, unknown>;
    const events = (w.__cardissectEvents = (w.__cardissectEvents as (AnalyticsEvent & { time: number })[]) || []);
    events.push({ ...event, time: Date.now() });

    const endpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;
    if (endpoint) {
      try {
        const body = JSON.stringify({ type: 'event', ...event, timestamp: Date.now() });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(endpoint, body);
        } else {
          fetch(endpoint, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
        }
      } catch {}
    }
  }
}

export function reportError(error: unknown, context?: Record<string, unknown>): void {
  // Hook for Sentry or custom error monitor gated behind NEXT_PUBLIC_SENTRY_DSN
  if (process.env.NEXT_PUBLIC_SENTRY_DSN && typeof window !== 'undefined') {
    // Sentry capture hook
  }
  if (process.env.NODE_ENV !== 'production') {
    console.error('[Cardissect Error]', error, context);
  }
}
