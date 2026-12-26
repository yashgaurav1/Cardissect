/**
 * scripts/verify-sources.ts
 *
 * Verifies that figures claimed as 'published' carry an exact quote from the cited primary source,
 * and that the quote actually appears on the rendered source document and contains the claimed number.
 *
 * Usage:
 *   npx tsx scripts/verify-sources.ts           # Fetches missing source pages and verifies
 *   npx tsx scripts/verify-sources.ts --static  # Verifies using cached docs/sources/*.txt only (no network)
 *   npx tsx scripts/verify-sources.ts --write   # Updates figureFound in vehicle records
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright';

const ROOT = path.resolve(__dirname, '..');
const SOURCES_DIR = path.join(ROOT, 'docs', 'sources');
const VEHICLES_DIR = path.join(ROOT, 'src', 'data', 'vehicles');
const STORIES_FILE = path.join(ROOT, 'src', 'vehicles', 'porsche-911-gt3-rs-992', 'stories.json');
const OVERRIDES_DIR = path.join(ROOT, 'src', 'vehicles', 'fleet', 'overrides');

fs.mkdirSync(SOURCES_DIR, { recursive: true });

const isStaticOnly = process.argv.includes('--static');
const shouldWrite = process.argv.includes('--write');

export function hashUrl(url: string): string {
  return crypto.createHash('sha1').update(url).digest('hex');
}

export function normalizeText(text: string): string {
  return text
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, '-') // Normalize dashes
    .replace(/[\u2018\u2019]/g, "'") // Normalize single quotes
    .replace(/[\u201C\u201D]/g, '"') // Normalize double quotes
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function numberMatches(quote: string, value: number | null): boolean {
  if (value === null || isNaN(value)) return true;
  // Format variations: 4569, 4 569, 4,569, 4.569
  const valStr = String(value);
  const patterns: string[] = [
    valStr,
    value.toLocaleString('en-US'),
    value.toLocaleString('de-DE'),
    valStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' '),
  ];
  const normQuote = normalizeText(quote);
  return patterns.some((p) => normQuote.includes(normalizeText(p)));
}

function isHomepageUrl(urlStr: string | null | undefined): boolean {
  if (!urlStr) return false;
  try {
    const u = new URL(urlStr);
    return u.pathname === '/' || u.pathname === '';
  } catch {
    return false;
  }
}

async function getOrFetchSource(url: string, browser?: any): Promise<string | null> {
  const hash = hashUrl(url);
  const cacheFile = path.join(SOURCES_DIR, `${hash}.txt`);
  if (fs.existsSync(cacheFile)) {
    return fs.readFileSync(cacheFile, 'utf8');
  }

  if (isStaticOnly || !browser) {
    return null;
  }

  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    // Scroll to bottom
    await page.evaluate(async () => {
      await new Promise<void>((resolve) => {
        let totalHeight = 0;
        const distance = 400;
        const timer = setInterval(() => {
          const scrollHeight = document.body.scrollHeight;
          window.scrollBy(0, distance);
          totalHeight += distance;
          if (totalHeight >= scrollHeight) {
            clearInterval(timer);
            resolve();
          }
        }, 100);
      });
    });
    await page.waitForTimeout(2000);
    const text = await page.evaluate(() => document.body.innerText);
    await page.close();

    const fileContent = `URL: ${url}\nDATE: ${new Date().toISOString()}\n\n${text}`;
    fs.writeFileSync(cacheFile, fileContent, 'utf8');
    return fileContent;
  } catch (err: any) {
    console.warn(`[WARN] Failed to fetch ${url}: ${err.message}`);
    return null;
  }
}

interface SourcedItem {
  carId: string;
  field: string;
  value: number | null;
  confidence: string;
  source: string | null;
  quote?: string;
  nodeRef: any;
}

export async function verifyAllSources() {
  console.log('=== CARDISSECT SOURCE CITATION & QUOTE VERIFIER ===');
  console.log(`Mode: ${isStaticOnly ? 'Static (cached only)' : 'Live / on-demand fetch'}\n`);

  const vehicleFiles = fs.readdirSync(VEHICLES_DIR).filter((f) => f.endsWith('.json'));
  const allItems: SourcedItem[] = [];
  const records: Record<string, any> = {};

  for (const f of vehicleFiles) {
    const p = path.join(VEHICLES_DIR, f);
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    records[data.id] = data;

    const scan = (obj: any, pathStr: string) => {
      if (!obj || typeof obj !== 'object') return;
      if ('value' in obj && 'unit' in obj && 'confidence' in obj) {
        allItems.push({
          carId: data.id,
          field: pathStr,
          value: typeof obj.value === 'number' ? obj.value : null,
          confidence: obj.confidence,
          source: obj.source || null,
          quote: obj.quote,
          nodeRef: obj,
        });
      }
      for (const [k, v] of Object.entries(obj)) {
        if (k !== 'review') scan(v, pathStr ? `${pathStr}.${k}` : k);
      }
    };
    scan(data, '');
  }

  // Also collect stories
  let stories: any[] = [];
  if (fs.existsSync(STORIES_FILE)) {
    stories = JSON.parse(fs.readFileSync(STORIES_FILE, 'utf8'));
  }

  // Also collect vehicle overrides
  const overrideEntries: { file: string; field: string; source: string; quote: string }[] = [];
  if (fs.existsSync(OVERRIDES_DIR)) {
    const overrideFiles = fs.readdirSync(OVERRIDES_DIR).filter((f) => f.endsWith('.json'));
    for (const ofile of overrideFiles) {
      try {
        const raw = fs.readFileSync(path.join(OVERRIDES_DIR, ofile), 'utf8');
        const json = JSON.parse(raw);
        for (const fld of ['engineOrientation', 'gearboxPosition', 'driverPosition', 'hybridMotorPositions']) {
          const item = json[fld];
          if (item && item.source && item.quote) {
            overrideEntries.push({ file: ofile, field: fld, source: item.source, quote: item.quote });
          }
        }
      } catch {}
    }
  }

  const distinctUrls = new Set<string>();
  for (const item of allItems) {
    if (item.source) distinctUrls.add(item.source);
  }
  for (const st of stories) {
    if (st.detail?.source?.url) distinctUrls.add(st.detail.source.url);
  }
  for (const ov of overrideEntries) {
    distinctUrls.add(ov.source);
  }

  let browser: any = null;
  if (!isStaticOnly) {
    const isCI = process.env.CI === 'true';
    browser = await chromium.launch({
      ...(isCI ? {} : { channel: 'msedge' }),
      headless: true,
    });
  }

  const sourceTexts: Record<string, string | null> = {};
  for (const url of Array.from(distinctUrls)) {
    sourceTexts[url] = await getOrFetchSource(url, browser);
  }

  if (browser) {
    await browser.close();
  }

  // Evaluate figures
  let totalPublished = 0;
  let totalFound = 0;
  let totalNotFound = 0;
  let totalNoQuote = 0;
  let homepagePublishedCitations = 0;
  let scriptVerifiedErrors = 0;

  const perCarStats: Record<string, { published: number; found: number; notFound: number; noQuote: number }> = {};

  for (const carId of Object.keys(records)) {
    perCarStats[carId] = { published: 0, found: 0, notFound: 0, noQuote: 0 };
  }

  for (const item of allItems) {
    if (item.confidence === 'published') {
      totalPublished++;
      const carStat = perCarStats[item.carId];
      if (carStat) carStat.published++;

      if (isHomepageUrl(item.source)) {
        homepagePublishedCitations++;
        console.error(`[FAIL] ${item.carId}: published field '${item.field}' cites bare homepage: ${item.source}`);
      }

      if (!item.quote) {
        totalNoQuote++;
        if (carStat) carStat.noQuote++;
        item.nodeRef.figureFound = false;
      } else {
        const sourceDoc = item.source ? sourceTexts[item.source] : null;
        if (!sourceDoc) {
          totalNotFound++;
          if (carStat) carStat.notFound++;
          item.nodeRef.figureFound = false;
        } else {
          const normDoc = normalizeText(sourceDoc);
          const normQuote = normalizeText(item.quote);
          const quoteInDoc = normDoc.includes(normQuote);
          const numMatch = numberMatches(item.quote, item.value);

          if (quoteInDoc && numMatch) {
            totalFound++;
            if (carStat) carStat.found++;
            item.nodeRef.figureFound = true;
          } else {
            totalNotFound++;
            if (carStat) carStat.notFound++;
            item.nodeRef.figureFound = false;
          }
        }
      }
    }
  }

  // Check stories
  console.log('\n--- VERIFYING 911 WORKBENCH STORIES (20 STORIES) ---');
  let storyPassCount = 0;
  let storyFailCount = 0;
  for (const st of stories) {
    if (!st.detail) {
      console.log(`[STORY OK] Part ${st.partId}: No detail claimed (detail: null).`);
      continue;
    }
    const url = st.detail.source?.url;
    const doc = url ? sourceTexts[url] : null;
    if (!doc) {
      console.error(`[STORY FAIL] Part ${st.partId}: Source document missing for ${url}`);
      storyFailCount++;
      continue;
    }
    if (!st.detail.quote) {
      console.error(`[STORY FAIL] Part ${st.partId}: Published detail missing quote.`);
      storyFailCount++;
      continue;
    }
    const normDoc = normalizeText(doc);
    const normQuote = normalizeText(st.detail.quote);
    if (!normDoc.includes(normQuote)) {
      console.error(`[STORY FAIL] Part ${st.partId}: Quote not found in document:\n  "${st.detail.quote}"`);
      storyFailCount++;
    } else {
      storyPassCount++;
      console.log(`[STORY PASS] Part ${st.partId}: Quote verified.`);
    }
  }

  // Check vehicle overrides
  let overrideFailCount = 0;
  if (overrideEntries.length > 0) {
    console.log(`\n--- VERIFYING VEHICLE OVERRIDES (${overrideEntries.length} OVERRIDES) ---`);
    for (const ov of overrideEntries) {
      const doc = ov.source ? sourceTexts[ov.source] : null;
      if (!doc) {
        console.error(`[OVERRIDE FAIL] ${ov.file} (${ov.field}): Cached source text missing for ${ov.source}`);
        overrideFailCount++;
        continue;
      }
      const normDoc = normalizeText(doc);
      const normQuote = normalizeText(ov.quote);
      if (!normDoc.includes(normQuote)) {
        console.error(`[OVERRIDE FAIL] ${ov.file} (${ov.field}): Quote not found in source text:\n  "${ov.quote}"`);
        overrideFailCount++;
      } else {
        console.log(`[OVERRIDE PASS] ${ov.file} (${ov.field}): Quote verified.`);
      }
    }
  }

  // Check script-verified status rule
  for (const [carId, rec] of Object.entries(records)) {
    if (rec.review?.status === 'script-verified') {
      const stats = perCarStats[carId];
      if (!stats || stats.notFound > 0 || stats.noQuote > 0 || stats.found < stats.published) {
        console.error(`[FAIL] Record '${carId}' is marked 'script-verified' but has unverified published figures: found ${stats.found}/${stats.published}, notFound: ${stats.notFound}, noQuote: ${stats.noQuote}`);
        scriptVerifiedErrors++;
      }
    }
    if (rec.review?.status === 'reviewed') {
      console.error(`[FAIL] Record '${carId}' is marked 'reviewed'. Only the owner may mark reviewed!`);
      scriptVerifiedErrors++;
    }
  }

  // Write updates if requested
  if (shouldWrite) {
    for (const [id, rec] of Object.entries(records)) {
      const p = path.join(VEHICLES_DIR, `${id}.json`);
      fs.writeFileSync(p, JSON.stringify(rec, null, 2) + '\n', 'utf8');
    }
    console.log(`\nUpdated figureFound status across vehicle records.`);
  }

  console.log('\n--- VERIFICATION SUMMARY ---');
  console.log(`Total Published Figures: ${totalPublished}`);
  console.log(`Found with Valid Quote:   ${totalFound}`);
  console.log(`Not Found / Missing:      ${totalNotFound}`);
  console.log(`No Quote Provided:        ${totalNoQuote}`);
  console.log(`Homepage Citations:       ${homepagePublishedCitations}`);
  console.log(`Story Quotes Verified:    ${storyPassCount}/20 (Failures: ${storyFailCount})`);

  console.log('\n--- PER-CAR QUOTE STATUS (Sample & Overview) ---');
  const carEntries = Object.entries(perCarStats);
  const carsWithQuotes = carEntries.filter(([, s]) => s.found > 0);
  console.log(`Cars with verified quotes: ${carsWithQuotes.length}/${carEntries.length}`);
  for (const [carId, s] of carEntries.slice(0, 10)) {
    console.log(`  ${carId.padEnd(35)}: ${s.found} verified / ${s.published} published (${s.noQuote} unquoted)`);
  }
  if (carEntries.length > 10) {
    console.log(`  ... and ${carEntries.length - 10} more catalog vehicles.`);
  }

  let failed = false;
  if (homepagePublishedCitations > 0) {
    console.error(`[FAILED] Published figures citing bare homepages found: ${homepagePublishedCitations}`);
    failed = true;
  }
  if (scriptVerifiedErrors > 0) {
    console.error(`[FAILED] Invalid script-verified or reviewed records: ${scriptVerifiedErrors}`);
    failed = true;
  }
  if (storyFailCount > 0) {
    console.error(`[FAILED] Stories failed quote verification: ${storyFailCount}`);
    failed = true;
  }
  if (overrideFailCount > 0) {
    console.error(`[FAILED] Overrides failed quote verification: ${overrideFailCount}`);
    failed = true;
  }

  if (failed) {
    console.error('\n[VERIFY:SOURCES FAILED]');
    if (process.env.EXIT_ON_FAIL !== 'false') {
      process.exit(1);
    }
  } else {
    console.log('\n[VERIFY:SOURCES PASSED]');
  }
}

if (require.main === module) {
  verifyAllSources().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
