/**
 * scripts/quote-check-report.ts
 *
 * Phase 6 (G6) evidentiary progress report across all 60 vehicle records.
 * Counts numeric sourced fields per car as:
 *   - checked:  has a non-null value AND a non-empty quote string
 *   - unchecked: has a non-null value AND no quote string yet
 *   - nulled:   value is explicitly null (unconfirmed / left as dash)
 *
 * Usage:
 *   npx tsx scripts/quote-check-report.ts
 *   npx tsx scripts/quote-check-report.ts --json
 */

import fs from 'node:fs';
import path from 'node:path';

const VEHICLES_DIR = path.resolve(__dirname, '..', 'src', 'data', 'vehicles');
const asJson = process.argv.includes('--json');

interface CarQuoteStats {
  slug: string;
  checked: number;
  unchecked: number;
  nulled: number;
  total: number;
  pctChecked: number;
}

function isSourcedMetric(obj: unknown): obj is Record<string, unknown> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const r = obj as Record<string, unknown>;
  return 'value' in r && ('source' in r || 'confidence' in r);
}

function walkMetrics(node: unknown, stats: { checked: number; unchecked: number; nulled: number }): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkMetrics(item, stats);
    return;
  }
  if (isSourcedMetric(node)) {
    const val = node.value;
    if (val === null || val === undefined) {
      stats.nulled++;
    } else if (typeof node.quote === 'string' && node.quote.trim().length > 0) {
      stats.checked++;
    } else {
      stats.unchecked++;
    }
    return;
  }
  for (const v of Object.values(node as Record<string, unknown>)) {
    walkMetrics(v, stats);
  }
}

const files = fs.readdirSync(VEHICLES_DIR).filter((f) => f.endsWith('.json')).sort();
const rows: CarQuoteStats[] = [];

for (const file of files) {
  const slug = file.replace(/\.json$/, '');
  const data = JSON.parse(fs.readFileSync(path.join(VEHICLES_DIR, file), 'utf8'));
  const stats = { checked: 0, unchecked: 0, nulled: 0 };
  walkMetrics(data, stats);
  const total = stats.checked + stats.unchecked + stats.nulled;
  const denom = stats.checked + stats.unchecked;
  const pctChecked = denom > 0 ? Math.round((stats.checked / denom) * 1000) / 10 : 100;
  rows.push({ slug, ...stats, total, pctChecked });
}

const totals = rows.reduce(
  (acc, r) => ({
    checked: acc.checked + r.checked,
    unchecked: acc.unchecked + r.unchecked,
    nulled: acc.nulled + r.nulled,
    total: acc.total + r.total,
  }),
  { checked: 0, unchecked: 0, nulled: 0, total: 0 }
);

if (asJson) {
  console.log(JSON.stringify({ generatedAt: new Date().toISOString(), cars: rows.length, totals, rows }, null, 2));
} else {
  console.log('=== CARDISSECT QUOTE-CHECK REPORT (G6) ===');
  console.log(
    `${'Vehicle Slug'.padEnd(36)} ${'Checked'.padStart(8)} ${'Unchecked'.padStart(10)} ${'Nulled'.padStart(8)} ${'% Quoted'.padStart(9)}`
  );
  console.log('-'.repeat(75));
  for (const r of rows) {
    console.log(
      `${r.slug.padEnd(36)} ${String(r.checked).padStart(8)} ${String(r.unchecked).padStart(10)} ${String(r.nulled).padStart(8)} ${(r.pctChecked.toFixed(1) + '%').padStart(9)}`
    );
  }
  console.log('-'.repeat(75));
  const denom = totals.checked + totals.unchecked;
  const overallPct = denom > 0 ? ((totals.checked / denom) * 100).toFixed(1) : '0.0';
  console.log(
    `${`TOTAL (${rows.length} cars)`.padEnd(36)} ${String(totals.checked).padStart(8)} ${String(totals.unchecked).padStart(10)} ${String(totals.nulled).padStart(8)} ${(overallPct + '%').padStart(9)}`
  );
}
