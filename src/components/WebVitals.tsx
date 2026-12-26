'use client';

import { useReportWebVitals } from 'next/web-vitals';

export function WebVitals() {
  useReportWebVitals((metric) => {
    if (typeof window !== 'undefined') {
      const w = window as unknown as Record<string, unknown>;
      const vitals = (w.__cardissectVitals = (w.__cardissectVitals as unknown[]) || []);
      const payload = {
        id: metric.id,
        name: metric.name,
        value: metric.value,
        rating: metric.rating,
      };
      vitals.push(payload);

      const endpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;
      if (endpoint) {
        try {
          const body = JSON.stringify({ type: 'web-vitals', ...payload, timestamp: Date.now() });
          if (navigator.sendBeacon) {
            navigator.sendBeacon(endpoint, body);
          } else {
            fetch(endpoint, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
          }
        } catch {}
      }
    }
  });
  return null;
}
