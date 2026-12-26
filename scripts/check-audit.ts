/**
 * scripts/check-audit.ts
 *
 * Runs `npm audit --json` and validates findings against `.audit-waiver.json`.
 * Enforces that no new high/critical vulnerabilities enter the repository.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const waiverPath = path.resolve(__dirname, '..', '.audit-waiver.json');
if (!fs.existsSync(waiverPath)) {
  console.error('[AUDIT FAIL] Missing .audit-waiver.json file.');
  process.exit(1);
}

const waiver = JSON.parse(fs.readFileSync(waiverPath, 'utf-8'));
const waivedPackages: Set<string> = new Set(waiver.waivedPackages || []);

console.log('[AUDIT INFO] Running npm audit --audit-level=high...');

let auditOutput = '';
try {
  auditOutput = execSync('npm audit --json', { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] });
} catch (err: any) {
  // npm audit exits with non-zero if vulnerabilities are found
  auditOutput = err.stdout?.toString() || '';
}

if (!auditOutput.trim()) {
  console.log('[AUDIT PASS] npm audit reported zero vulnerabilities.');
  process.exit(0);
}

let parsed: any;
try {
  parsed = JSON.parse(auditOutput);
} catch {
  console.error('[AUDIT FAIL] Failed to parse npm audit JSON output.');
  process.exit(1);
}

const vulnerabilities = parsed.vulnerabilities || {};
const untrackedHighOrCritical: string[] = [];
const trackedFindings: string[] = [];

for (const [pkgName, details] of Object.entries<any>(vulnerabilities)) {
  const severity = details.severity;
  if (severity === 'high' || severity === 'critical') {
    if (!waivedPackages.has(pkgName)) {
      untrackedHighOrCritical.push(`${pkgName} (${severity})`);
    } else {
      trackedFindings.push(`${pkgName} (${severity})`);
    }
  }
}

console.log(`[AUDIT INFO] Tracked waived vulnerabilities: ${trackedFindings.join(', ') || 'none'}`);

if (untrackedHighOrCritical.length > 0) {
  console.error(`\x1b[31m[AUDIT FAIL] Untracked high/critical vulnerabilities detected: ${untrackedHighOrCritical.join(', ')}\x1b[0m`);
  console.error('[AUDIT FAIL] Investigate immediately or update .audit-waiver.json with explicit justification.');
  process.exit(1);
}

console.log(`\x1b[32m[AUDIT PASS] All high/critical vulnerabilities match tracked waiver (${trackedFindings.length} tracked).\x1b[0m`);
process.exit(0);
