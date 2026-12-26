/**
 * scripts/check-links.ts (R5)
 * Checks external source URLs cited in vehicle records with HEAD/GET requests.
 * Updates sourceStatus ('live' | 'dead' | 'archived') and checkedAt when run with --write.
 */

import fs from 'node:fs';
import path from 'node:path';


const VEHICLES_DIR = path.resolve(__dirname, '..', 'src', 'data', 'vehicles');
const WRITE_MODE = process.argv.includes('--write');
const LIMIT_ARG = process.argv.find((a) => a.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? parseInt(LIMIT_ARG.split('=')[1], 10) : Infinity;

interface LinkCheckResult {
  url: string;
  status: 'live' | 'dead' | 'archived';
  httpCode?: number;
  error?: string;
}

const urlCache = new Map<string, LinkCheckResult>();

async function checkUrl(targetUrl: string): Promise<LinkCheckResult> {
  if (urlCache.has(targetUrl)) {
    return urlCache.get(targetUrl)!;
  }

  try {
    new URL(targetUrl);
  } catch {
    const res: LinkCheckResult = { url: targetUrl, status: 'dead', error: 'Malformed URL' };
    urlCache.set(targetUrl, res);
    return res;
  }

  const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Cardissect-Link-Audit/1.0';

  // Attempt HEAD first, fallback to GET
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    let resp: Response;
    try {
      resp = await fetch(targetUrl, {
        method: 'HEAD',
        headers: { 'User-Agent': userAgent, 'Accept': 'text/html,*/*' },
        signal: controller.signal,
        redirect: 'follow',
      });
      clearTimeout(timeout);
    } catch {
      clearTimeout(timeout);
      // Fallback GET
      const getCtrl = new AbortController();
      const getTimeout = setTimeout(() => getCtrl.abort(), 7000);
      try {
        resp = await fetch(targetUrl, {
          method: 'GET',
          headers: { 'User-Agent': userAgent, 'Accept': 'text/html,*/*', 'Range': 'bytes=0-1000' },
          signal: getCtrl.signal,
          redirect: 'follow',
        });
      } finally {
        clearTimeout(getTimeout);
      }
    }

    // Fallback to GET if HEAD returns 404/405/403/501 (many brand CDNs block HEAD requests)
    if (resp.status === 404 || resp.status === 405 || resp.status === 403 || resp.status === 501) {
      const getCtrl = new AbortController();
      const getTimeout = setTimeout(() => getCtrl.abort(), 7000);
      try {
        resp = await fetch(targetUrl, {
          method: 'GET',
          headers: { 'User-Agent': userAgent, 'Accept': 'text/html,*/*', 'Range': 'bytes=0-1000' },
          signal: getCtrl.signal,
          redirect: 'follow',
        });
      } catch {
        // Keep original HEAD response if GET fails
      } finally {
        clearTimeout(getTimeout);
      }
    }

    const code = resp.status;
    // 2xx, 3xx are live. 403 / 405 often indicates aggressive anti-bot CDN on live brand sites (e.g. Ford, Bentley)
    if (code >= 200 && code < 400) {
      const res: LinkCheckResult = { url: targetUrl, status: 'live', httpCode: code };
      urlCache.set(targetUrl, res);
      return res;
    } else if (code === 403) {
      // WAF / bot protection on live manufacturer site
      const res: LinkCheckResult = { url: targetUrl, status: 'live', httpCode: code };
      urlCache.set(targetUrl, res);
      return res;
    } else {
      const res: LinkCheckResult = {
        url: targetUrl,
        status: 'dead',
        httpCode: code,
        error: `HTTP ${code}`,
      };
      urlCache.set(targetUrl, res);
      return res;
    }
  } catch (err: any) {
    const res: LinkCheckResult = {
      url: targetUrl,
      status: 'dead',
      error: err.name === 'AbortError' ? 'Timeout' : err.message,
    };
    urlCache.set(targetUrl, res);
    return res;
  }
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log(`=== CARDISSECT SOURCE LINK VERIFICATION AUDIT (R5) ===`);
  const files = fs.readdirSync(VEHICLES_DIR).filter((f) => f.endsWith('.json'));

  // Collect all unique URLs
  const urlMap = new Map<string, string[]>(); // url -> files

  for (const file of files) {
    const filePath = path.join(VEHICLES_DIR, file);
    const content = fs.readFileSync(filePath, 'utf-8');
    const json = JSON.parse(content);

    const extractUrls = (obj: any) => {
      if (!obj || typeof obj !== 'object') return;
      if (typeof obj.source === 'string' && obj.source.startsWith('http')) {
        const list = urlMap.get(obj.source) || [];
        list.push(file);
        urlMap.set(obj.source, list);
      }
      for (const val of Object.values(obj)) {
        extractUrls(val);
      }
    };
    extractUrls(json);
  }

  const allUrls = Array.from(urlMap.keys()).slice(0, LIMIT);
  console.log(`Discovered ${urlMap.size} unique cited source URLs across ${files.length} records.`);
  console.log(`Checking ${allUrls.length} links with polite rate limit...\n`);

  let liveCount = 0;
  let deadCount = 0;
  const deadList: LinkCheckResult[] = [];

  for (let i = 0; i < allUrls.length; i++) {
    const u = allUrls[i];
    const res = await checkUrl(u);
    if (res.status === 'live') {
      liveCount++;
      process.stdout.write('.');
    } else {
      deadCount++;
      deadList.push(res);
      process.stdout.write('x');
    }
    // Polite throttle 80ms
    await sleep(80);
  }

  console.log(`\n\nAudit Summary:`);
  console.log(`  Live URLs: ${liveCount}`);
  console.log(`  Dead / unreachable: ${deadCount}`);

  if (deadList.length > 0) {
    console.log(`\nDead links report (${deadList.length}):`);
    for (const d of deadList) {
      const refs = Array.from(new Set(urlMap.get(d.url) || [])).join(', ');
      console.log(`  - [${d.error || d.httpCode}] ${d.url} (in: ${refs})`);
    }
  }

  if (WRITE_MODE) {
    const today = new Date().toISOString().split('T')[0];
    let written = 0;
    for (const file of files) {
      const filePath = path.join(VEHICLES_DIR, file);
      const json = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

      const updateStatuses = (obj: any) => {
        if (!obj || typeof obj !== 'object') return;
        if (typeof obj.source === 'string' && urlCache.has(obj.source)) {
          const checkRes = urlCache.get(obj.source)!;
          if (obj.sourceStatus === 'not-evidence') {
            // Preserve manual non-evidence audits; only refresh checkedAt
          } else if (obj.archiveUrl && checkRes.status === 'dead') {
            obj.sourceStatus = 'archived';
          } else {
            obj.sourceStatus = checkRes.status;
          }
          obj.checkedAt = today;
        }
        for (const val of Object.values(obj)) {
          updateStatuses(val);
        }
      };
      updateStatuses(json);
      fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
      written++;
    }
    console.log(`\nWrote sourceStatus updates to ${written} files.`);
  }

  console.log('\n[LINK AUDIT COMPLETE]');
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
