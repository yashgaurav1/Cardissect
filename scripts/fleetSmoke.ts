import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { getFleetModel } from '../src/vehicles/fleet/fleetModel';
import rawPorscheAnatomy from '../src/vehicles/porsche-911-gt3-rs-992/anatomy.json';
import { flattenAnatomyTree, type AnatomyNode } from '../src/types/anatomy';
import { verifyFraming } from './acceptanceChecks';

const ROOT = path.resolve(__dirname, '..');

export interface FleetSmokeRow {
  slug: string;
  passed: boolean;
  firstFrameMs: number;
  avgFpsL3: number;
  drawCallsL3: number;
  maxDrawCalls: number;
  trianglesL3: number;
  levelsOk: boolean;
  partsTested: number;
  partsPassed: number;
  consoleErrors: number;
  failures: string[];
}

interface TargetPart {
  id: string;
  name: string;
  system: string;
}

function getAllSlugs(): string[] {
  const dir = path.join(ROOT, 'src', 'data', 'vehicles');
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''))
    .sort();
}

function pickThreeParts(slug: string): TargetPart[] {
  if (slug === 'porsche-911-gt3-rs-992') {
    const parts = flattenAnatomyTree(rawPorscheAnatomy as unknown as AnatomyNode);
    const ids = ['20-10-C-boxer6-crankcase', '55-10-RL-wheel-rim-forged', '60-10-C-central-racing-radiator'];
    return ids.map((id) => {
      const node = parts.find((n) => n.id === id);
      return { id, name: node?.name ?? id, system: id.slice(0, 2) };
    });
  }

  const recordPath = path.join(ROOT, 'src', 'data', 'vehicles', `${slug}.json`);
  const record = JSON.parse(fs.readFileSync(recordPath, 'utf-8'));
  const model = getFleetModel(record);

  const chosen: TargetPart[] = [];
  const usedSystems = new Set<string>(['15']); // skip exterior body shell (hidden at L3)
  const preferredOrder = ['20', '25', '30', '35', '40', '50', '55', '60', '10', '45', '70', '80'];

  // First pass: prefer record-linked parts in distinct systems
  for (const sys of preferredOrder) {
    if (chosen.length >= 3) break;
    const match = model.parts.find((p) => p.system === sys && !!p.recordId && !usedSystems.has(sys));
    if (match) {
      usedSystems.add(sys);
      chosen.push({ id: match.id, name: match.name, system: match.system });
    }
  }

  // Second pass: fill remaining slots with any non-body modelled part in a distinct system
  for (const sys of preferredOrder) {
    if (chosen.length >= 3) break;
    if (usedSystems.has(sys)) continue;
    const match = model.parts.find((p) => p.system === sys);
    if (match) {
      usedSystems.add(sys);
      chosen.push({ id: match.id, name: match.name, system: match.system });
    }
  }

  return chosen;
}

async function waitForFirstFrame(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      if (/Loading model/i.test(document.body.textContent || '')) return false;
      const r3f = (window as any).__cardissect_r3f || (window as any).__r3f;
      const gl = r3f?.gl;
      if (!gl) return false;
      const ctx = gl.getContext();
      if (!ctx) return false;
      const w = ctx.drawingBufferWidth;
      const h = ctx.drawingBufferHeight;
      if (w <= 0 || h <= 0) return false;

      const sampleW = Math.min(200, w);
      const sampleH = Math.min(200, h);
      const startX = Math.floor((w - sampleW) / 2);
      const startY = Math.floor((h - sampleH) / 2);
      const pixels = new Uint8Array(sampleW * sampleH * 4);
      ctx.readPixels(startX, startY, sampleW, sampleH, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
      for (let j = 0; j < pixels.length; j += 4) {
        const r = pixels[j], g = pixels[j + 1], b = pixels[j + 2], a = pixels[j + 3];
        const isWhite = r >= 235 && g >= 235 && b >= 230;
        const isDark = r <= 24 && g <= 22 && b <= 20;
        if (a !== 0 && !isWhite && !isDark) return true;
      }
      return false;
    },
    null,
    { timeout: 30000, polling: 'raf' }
  );
}

async function measureAvgFps(page: Page, durationMs = 3000) {
  return page.evaluate(async (ms: number) => {
    const r3f = (window as any).__cardissect_r3f || (window as any).__r3f;
    const gl = r3f?.gl;
    const invalidate = r3f?.invalidate;
    const controls = (window as any).__cardissect_controls || r3f?.controls;
    const glCtx = gl?.getContext?.();
    let rendererStr = 'Unknown';
    if (glCtx) {
      const dbg = glCtx.getExtension('WEBGL_debug_renderer_info');
      if (dbg) rendererStr = glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'Unknown';
    }

    if (controls && typeof controls.rotate === 'function') controls.rotate(0.005, 0, false);
    if (typeof invalidate === 'function') invalidate();
    await new Promise((r) => requestAnimationFrame(r));

    const startTime = performance.now();
    let lastTime = startTime;
    let frames = 0;

    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        if (now - startTime >= ms) {
          resolve();
          return;
        }
        frames++;
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        if (controls && typeof controls.rotate === 'function') controls.rotate(0.4 * dt, 0, false);
        else if (controls && typeof controls.azimuthAngle === 'number') controls.azimuthAngle += 0.4 * dt;
        if (typeof invalidate === 'function') invalidate();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    const elapsedSec = Math.max(0.1, (performance.now() - startTime) / 1000);
    const fps = Math.round((frames / elapsedSec) * 10) / 10;
    const calls = (window as any).__cardissect_render_info?.calls ?? gl?.info?.render?.calls ?? 0;
    const triangles = (window as any).__cardissect_render_info?.triangles ?? gl?.info?.render?.triangles ?? 0;
    const valid = fps > 0 && fps <= 240 && !rendererStr.toLowerCase().includes('swiftshader');
    return { fps, calls, triangles, rendererStr, valid };
  }, durationMs);
}

async function checkSceneHealth(page: Page) {
  return page.evaluate(() => {
    const r3f = (window as any).__cardissect_r3f || (window as any).__r3f;
    const scene = r3f?.scene;
    const gl = r3f?.gl;
    let hasNaN = false;
    let visibleMeshes = 0;
    if (scene) {
      scene.traverse((o: any) => {
        if (isNaN(o.position.x) || isNaN(o.position.y) || isNaN(o.position.z)) hasNaN = true;
        if (o.isMesh && o.visible) visibleMeshes++;
      });
    }
    const calls = (window as any).__cardissect_render_info?.calls ?? gl?.info?.render?.calls ?? 0;
    const triangles = (window as any).__cardissect_render_info?.triangles ?? gl?.info?.render?.triangles ?? 0;
    return { hasNaN, visibleMeshes, calls, triangles };
  });
}

async function verifyHighlightInScene(page: Page, partId: string): Promise<boolean> {
  return page.evaluate((id) => {
    const inspector =
      document.querySelector('div.md\\:flex aside[aria-labelledby="inspector-title"]') ||
      document.querySelector('aside[aria-labelledby="inspector-title"]');
    if (!inspector || inspector.getAttribute('data-part-id') !== id) return false;

    const r3f = (window as any).__cardissect_r3f || (window as any).__r3f;
    const THREE = (window as any).THREE;
    const scene = r3f?.scene;
    if (!scene || !THREE) return false;

    const tmpColor = new THREE.Color();
    let highlighted = false;
    scene.traverse((o: any) => {
      if (highlighted || !o.isMesh) return;
      let visible = true;
      for (let p = o; p; p = p.parent) if (p.visible === false) visible = false;
      if (!visible) return;
      const pid = o.userData?.partId || o.name;
      const alias = o.userData?.aliasId;
      if (pid === id || alias === id) {
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        const hasEmissive = mat?.emissive && (mat.emissive.r > 0.01 || mat.emissive.g > 0.01 || mat.emissive.b > 0.01);
        const isBrightSelected = mat?.color && mat.color.r > 0.7 && mat.color.g > 0.65 && mat.color.b > 0.55;
        if (hasEmissive || isBrightSelected) highlighted = true;
      }
      if (o.isBatchedMesh && typeof o.getColorAt === 'function' && o._colorsTexture) {
        const count = o.instanceCount ?? o._instanceInfo?.length ?? 0;
        for (let k = 0; k < count; k++) {
          try {
            if (typeof o.getVisibleAt === 'function' && !o.getVisibleAt(k)) continue;
            o.getColorAt(k, tmpColor);
            if (tmpColor.r > 0.8 && tmpColor.g > 0.75 && tmpColor.b > 0.65) {
              highlighted = true;
              break;
            }
          } catch {
            // Uninitialized instance slot or missing color texture
          }
        }
      }
    });
    return highlighted;
  }, partId);
}

function csvCell(v: string | number | boolean): string {
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function runFleetSmoke(browser: Browser, baseUrl: string, outputDir: string): Promise<number> {
  fs.mkdirSync(outputDir, { recursive: true });
  const onlySlug = process.argv.find((a) => a.startsWith('--slug='))?.split('=')[1];
  // --shard=1/2 runs every other car, so two runs can share the work
  const [shard, of] = (process.argv.find((a) => a.startsWith('--shard='))?.split('=')[1] ?? '1/1').split('/').map(Number);
  const slugs = onlySlug ? [onlySlug] : getAllSlugs().filter((_, i) => i % of === shard - 1);
  const rows: FleetSmokeRow[] = [];

  console.log(`\n========================================`);
  console.log(`FLEET SMOKE WALKTHROUGH (${slugs.length} CARS)`);
  console.log(`Target: ${baseUrl}`);
  console.log(`========================================\n`);

  const levelTabs = ['Outside', 'Body off', 'Systems', 'Parts', 'Moving'] as const;

  for (let idx = 0; idx < slugs.length; idx++) {
    const slug = slugs[idx];
    const failures: string[] = [];
    const consoleErrors: string[] = [];
    let firstFrameMs = -1;
    let avgFpsL3 = 0;
    let drawCallsL3 = 0;
    let maxDrawCalls = 0;
    let trianglesL3 = 0;
    let levelsOk = true;
    let partsTested = 0;
    let partsPassed = 0;

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      (window as any).__name = (fn: any) => fn;
      (window as any).__cardissect_qa = true;
      (window as any).__QA_MODE__ = true;
      window.localStorage.setItem('cardissect.backdrop', 'white');
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon') && !msg.text().includes('React DevTools')) {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    try {
      const t0 = performance.now();
      await page.goto(`${baseUrl}/car/${slug}`, { waitUntil: 'domcontentloaded' });
      await waitForFirstFrame(page);
      firstFrameMs = Math.round(performance.now() - t0);
      await page.waitForTimeout(400);

      for (let lvl = 0; lvl < levelTabs.length; lvl++) {
        const tabName = levelTabs[lvl];
        const tab = page
          .locator(`div[role="tablist"][aria-label="Inspection layers"] button[role="tab"]:has-text("${tabName}")`)
          .first();
        await tab.click();
        await page.waitForTimeout(lvl === 2 || lvl === 3 ? 750 : 450);

        const health = await checkSceneHealth(page);
        if (health.hasNaN) {
          levelsOk = false;
          failures.push(`L${lvl} NaN position`);
        }
        if (health.visibleMeshes === 0) {
          levelsOk = false;
          failures.push(`L${lvl} blank (0 visible meshes)`);
        }
        maxDrawCalls = Math.max(maxDrawCalls, health.calls);
        if (health.calls > 150) {
          levelsOk = false;
          failures.push(`L${lvl} drawCalls ${health.calls} > 150`);
        }

        if (lvl === 3) {
          const perf = await measureAvgFps(page, 3000);
          avgFpsL3 = perf.fps;
          drawCallsL3 = perf.calls;
          trianglesL3 = perf.triangles;
          maxDrawCalls = Math.max(maxDrawCalls, perf.calls);
          if (!perf.valid) {
            levelsOk = false;
            failures.push(`Invalid FPS/GPU telemetry (${perf.fps} fps, ${perf.rendererStr})`);
          }
          if (perf.calls > 150) {
            levelsOk = false;
            failures.push(`L3 drawCalls ${perf.calls} > 150`);
          }
        }
      }

      // Click 3 parts via the Parts drawer at Level 3
      const partsTab = page
        .locator('div[role="tablist"][aria-label="Inspection layers"] button[role="tab"]:has-text("Parts")')
        .first();
      await partsTab.click();
      await page.waitForTimeout(700);

      const threeParts = pickThreeParts(slug);
      partsTested = threeParts.length;

      for (const tp of threeParts) {
        try {
          const drawer = page.locator('div.md\\:flex aside[aria-label="Parts directory"]').first();
          if (!(await drawer.isVisible().catch(() => false))) {
            await page.locator('button:visible').filter({ hasText: /^Parts\s*\(\d+\)$/ }).first().click();
            await drawer.waitFor({ state: 'visible', timeout: 4000 });
          }

          const searchInput = drawer.locator('input[type="text"]').first();
          await searchInput.fill(tp.id);
          await page.waitForTimeout(200);

          const row = drawer.locator('div.cursor-pointer').filter({ hasText: tp.name }).first();
          const targetRow = (await row.count()) > 0 ? row : drawer.locator('div.cursor-pointer').first();
          await targetRow.waitFor({ state: 'visible', timeout: 4000 });
          await targetRow.click();

          // Close parts drawer so framing check reflects clean inspector framing
          await drawer.locator('button[aria-label="Close parts panel"]').click();
          await page.waitForTimeout(1300);

          const isHighlighted = await verifyHighlightInScene(page, tp.id);
          const framing = await verifyFraming(page, tp.id);
          if (isHighlighted && framing.passed) {
            partsPassed++;
          } else {
            const reasons: string[] = [];
            if (!isHighlighted) reasons.push('not highlighted/selected');
            if (!framing.partInsideViewport) reasons.push('partBounds out of frame');
            if (!framing.noOcclusion) reasons.push('occluded');
            if ((framing.selectedPartHeightPercent ?? 0) < 8) reasons.push('too small (<8% h)');
            failures.push(`part ${tp.id}: ${reasons.join(', ') || framing.details}`);
          }
        } catch (err: any) {
          failures.push(`part ${tp.id}: ${err.message}`);
        }
      }
    } catch (err: any) {
      failures.push(`load/runtime error: ${err.message}`);
    } finally {
      await context.close();
    }

    if (consoleErrors.length > 0) {
      failures.push(`consoleErrors(${consoleErrors.length}): ${consoleErrors[0]}`);
    }

    const passed = failures.length === 0 && partsPassed === partsTested;
    rows.push({
      slug,
      passed,
      firstFrameMs,
      avgFpsL3,
      drawCallsL3,
      maxDrawCalls,
      trianglesL3,
      levelsOk,
      partsTested,
      partsPassed,
      consoleErrors: consoleErrors.length,
      failures,
    });

    const status = passed ? 'PASS' : 'FAIL';
    console.log(
      `[${String(idx + 1).padStart(2, ' ')}/${slugs.length}] ${slug.padEnd(34)} ${status} | first=${firstFrameMs}ms | fps=${avgFpsL3} | dc=${drawCallsL3}(max ${maxDrawCalls}) | tris=${trianglesL3} | parts=${partsPassed}/${partsTested}${failures.length ? ` | ${failures.join(' ; ')}` : ''}`
    );
  }

  const csvPath = path.join(outputDir, of > 1 ? `fleet-metrics-${shard}.csv` : 'fleet-metrics.csv');
  const header =
    'slug,passed,first_frame_ms,avg_fps_l3,draw_calls_l3,max_draw_calls,triangles_l3,levels_ok,parts_tested,parts_passed,console_errors,failures';
  const csvLines = rows.map((r) =>
    [
      r.slug,
      r.passed,
      r.firstFrameMs,
      r.avgFpsL3,
      r.drawCallsL3,
      r.maxDrawCalls,
      r.trianglesL3,
      r.levelsOk,
      r.partsTested,
      r.partsPassed,
      r.consoleErrors,
      r.failures.join(' | '),
    ]
      .map(csvCell)
      .join(',')
  );
  fs.writeFileSync(csvPath, [header, ...csvLines].join('\n') + '\n', 'utf-8');

  const failedRows = rows.filter((r) => !r.passed);
  const passedCount = rows.length - failedRows.length;
  console.log(`\n========================================`);
  console.log(`FLEET SMOKE SUMMARY: ${passedCount}/${rows.length} PASSED, ${failedRows.length} FAILED`);
  console.log(`CSV written to: ${csvPath}`);
  console.log(`========================================`);
  if (failedRows.length > 0) {
    console.log('\nFAILURES (listed first):');
    for (const f of failedRows) {
      console.log(`  - ${f.slug}: ${f.failures.join(' | ')}`);
    }
  }
  return failedRows.length;
}
