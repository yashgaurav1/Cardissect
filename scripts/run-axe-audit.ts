import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = path.resolve(__dirname, '..', 'docs', 'qa', 'audit');
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE = process.env.BASE_URL || 'http://localhost:3000';

// Minimal inline axe-core runner or CDN inject for accessibility audit
async function runAxeAudit() {
  console.log('=== RUNNING ACCESSIBILITY (AXE) AUDIT ===');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const routes = ['/', '/car/porsche-911-gt3-rs-992', '/garage', '/about', '/coding-system'];
  const results: Record<string, any> = {};

  // Axe CDN script URL
  const axeSource = await fetch('https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js')
    .then((r) => r.text())
    .catch(() => null);

  for (const r of routes) {
    try {
      await page.goto(BASE + r, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(1000);

      let violations: any[] = [];
      if (axeSource) {
        await page.evaluate(axeSource);
        const report = await page.evaluate(async () => {
          // @ts-ignore
          return await window.axe.run(document, {
            runOnly: {
              type: 'tag',
              values: ['wcag2a', 'wcag2aa', 'best-practice'],
            },
          });
        });
        violations = report.violations;
      } else {
        // Fallback local accessibility DOM scan
        const localScan = await page.evaluate(() => {
          const issues: any[] = [];
          document.querySelectorAll('img:not([alt])').forEach((el) => {
            issues.push({ id: 'image-alt', impact: 'critical', help: 'Image must have alt attribute', target: el.outerHTML });
          });
          document.querySelectorAll('button:not([aria-label]):not(:has(*))').forEach((el) => {
            if (!el.textContent?.trim()) {
              issues.push({ id: 'button-name', impact: 'critical', help: 'Button must have discernible text', target: el.outerHTML });
            }
          });
          return issues;
        });
        violations = localScan;
      }

      console.log(`Route ${r}: ${violations.length} violations found.`);
      results[r] = {
        route: r,
        timestamp: new Date().toISOString(),
        violationsCount: violations.length,
        criticalViolations: violations.filter((v: any) => v.impact === 'critical').length,
        seriousViolations: violations.filter((v: any) => v.impact === 'serious').length,
        violations,
      };
    } catch (err: any) {
      console.warn(`Failed to audit ${r}: ${err.message}`);
      results[r] = { route: r, error: err.message };
    }
  }

  await browser.close();

  const outPath = path.join(OUT_DIR, 'axe-report.json');
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2), 'utf8');
  console.log(`Axe audit written to ${outPath}`);
}

runAxeAudit().catch((err) => {
  console.error(err);
  process.exit(1);
});
