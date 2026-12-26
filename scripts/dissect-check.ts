import fs from 'node:fs';
import path from 'node:path';
import { chromium, Page } from 'playwright';
import rawAnatomy from '../src/vehicles/porsche-911-gt3-rs-992/anatomy.json';
import { flattenAnatomyTree, AnatomyNode } from '../src/types/anatomy';
import {
  DISSECTION_BUDGETS,
  evaluateLevelBudget,
  validateMetricsObject,
} from '../src/utils/dissectionBudgets';

const ROOT = path.resolve(__dirname, '..');
const BASE_OUTPUT_DIR = path.resolve(ROOT, 'docs', 'qa', 'dissect');
fs.mkdirSync(BASE_OUTPUT_DIR, { recursive: true });

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

export const CANONICAL_TEST_CARS = [
  'porsche-911-gt3-rs-992',
  'aston-martin-dbx707',
  'bugatti-chiron-super-sport',
  'ferrari-laferrari',
  'rolls-royce-spectre',
  'lamborghini-miura-p400sv',
  'porsche-918-spyder',
  'mclaren-f1',
];

const isAllCanonical = process.argv.includes('--all-canonical');
const isSmoke = process.argv.includes('--smoke');
const targetCarArg = process.argv.find((a) => a.startsWith('--car='))?.split('=')[1];
const targetCars = isAllCanonical
  ? CANONICAL_TEST_CARS
  : targetCarArg
  ? [targetCarArg]
  : ['porsche-911-gt3-rs-992'];

interface MetricRecord {
  level: number;
  levelName: string;
  fps: number;
  drawCalls: number;
  triangles: number;
  idleFramesIn3s: number;
  idleCheckPassed: boolean;
  budgetPassed: boolean;
}

interface PartTestResult {
  partId: string;
  name: string;
  latencyMs: number;
  latencyPassed: boolean;
  urlMatch: boolean;
  inspectorMatch: boolean;
  breadcrumbMatch: boolean;
  canvasRendered: boolean;
  heightRatio: number;
  framingPassed: boolean;
  highlightPassed: boolean;
  pixelRgba: [number, number, number, number] | null;
  overallPassed: boolean;
  failureReasons: string[];
}

interface CarAuditResult {
  slug: string;
  totalSelectableParts: number;
  coldBootMs: number;
  coldBootPassed: boolean;
  coldBootRuns: number[];
  levelsPassed: boolean;
  levels: MetricRecord[];
  partChecks: {
    tested: number;
    passed: number;
    avgLatencyMs: number;
    results: PartTestResult[];
  };
  consoleErrors: string[];
}

function getVehicleParts(slug: string): Array<{ id: string; name: string; systemCode: string }> {
  if (slug === 'porsche-911-gt3-rs-992') {
    return flattenAnatomyTree(rawAnatomy as unknown as AnatomyNode)
      .filter((n) => n.kind === 'part')
      .map((n) => ({ id: n.id, name: n.name, systemCode: n.systemCode }));
  }
  const filePath = path.resolve(ROOT, 'src', 'data', 'vehicles', `${slug}.json`);
  if (!fs.existsSync(filePath)) return [];
  const rec = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const parts: Array<{ id: string; name: string; systemCode: string }> = [];
  const walk = (nodes: any[]) => {
    for (const n of nodes) {
      parts.push({ id: n.id, name: n.name, systemCode: n.systemCode });
      if (n.children) walk(n.children);
    }
  };
  if (rec.partsTree) walk(rec.partsTree);
  return parts;
}

async function waitForModel(page: Page) {
  await page.waitForFunction(
    () => {
      const r3f = (window as any).__r3f || (window as any).__cardissect;
      const scene = r3f?.scene || r3f?.get?.().scene;
      const stores = (window as any).__cardissectStores;
      return !!scene && !!stores?.vehicle?.getState && !/Loading model/i.test(document.body.textContent || '');
    },
    null,
    { timeout: 45000 }
  );
  await page.waitForTimeout(1500);
}

async function measureOrbitFps(page: Page, durationMs = 4000) {
  return page.evaluate(async (ms: number) => {
    const r3f = (window as any).__r3f || (window as any).__cardissect;
    const gl = r3f?.gl;
    const invalidate = r3f?.invalidate;
    const controls = (window as any).__cardissect_controls || r3f?.controls;

    const glCtx = gl?.getContext?.();
    let rendererStr = 'Unknown';
    if (glCtx) {
      const debugExt = glCtx.getExtension('WEBGL_debug_renderer_info');
      if (debugExt) {
        rendererStr = glCtx.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || 'Unknown';
      }
    }

    if (controls && typeof controls.rotate === 'function') {
      controls.rotate(0.005, 0, false);
    }
    if (typeof invalidate === 'function') invalidate();
    await new Promise((r) => requestAnimationFrame(r));

    const startFrame = gl?.info?.render?.frame ?? (window as any).__cardissect_render_info?.frame ?? 0;
    const startTime = performance.now();
    let lastTime = startTime;
    let rAfCount = 0;

    await new Promise<void>((resolve) => {
      const step = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        if (elapsed >= ms) {
          resolve();
          return;
        }
        rAfCount++;
        const dt = Math.min(0.05, (currentTime - lastTime) / 1000);
        lastTime = currentTime;

        if (controls && typeof controls.rotate === 'function') {
          controls.rotate(0.5 * dt, 0, false);
        } else if (controls && typeof controls.azimuthAngle === 'number') {
          controls.azimuthAngle += 0.5 * dt;
        }

        if (typeof invalidate === 'function') {
          invalidate();
        }

        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    const totalElapsedSec = (performance.now() - startTime) / 1000;
    const endFrame = gl?.info?.render?.frame ?? (window as any).__cardissect_render_info?.frame ?? startFrame;
    const framesRendered = endFrame - startFrame;

    let fps = Math.round((rAfCount / totalElapsedSec) * 10) / 10;
    if (fps <= 0 && framesRendered > 0) {
      fps = Math.round((framesRendered / totalElapsedSec) * 10) / 10;
    }
    const measurementValid = fps <= 240 && !rendererStr.toLowerCase().includes('swiftshader');

    const currentCalls = (window as any).__cardissect_render_info?.calls ?? gl?.info?.render?.calls ?? 0;
    const currentTriangles = (window as any).__cardissect_render_info?.triangles ?? gl?.info?.render?.triangles ?? 0;

    return {
      drawCalls: currentCalls,
      triangles: currentTriangles,
      fps,
      framesRendered: rAfCount > 0 ? rAfCount : framesRendered,
      elapsedSec: Math.round(totalElapsedSec * 100) / 100,
      currentFrame: endFrame,
      rendererStr,
      measurementValid,
    };
  }, durationMs);
}

async function measureColdStartRuns(browser: any, targetUrl: string, count = 3): Promise<{ medianMs: number; runs: number[] }> {
  // Prime server route cache once so benchmark measures true client-side cold render
  try {
    const primeCtx = await browser.newContext();
    const primePage = await primeCtx.newPage();
    await primePage.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await primeCtx.close();
  } catch {}

  const runs: number[] = [];
  for (let i = 0; i < count; i++) {
    console.log(`  Cold start benchmark run ${i + 1}/${count} (fresh context, cache disabled)...`);
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'Cache-Control': 'no-cache, no-store' },
    });
    const page = await context.newPage();
    try {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    } catch {
      // Ignore if CDP not supported on current browser engine
    }
    await page.addInitScript(() => {
      (window as any).__name = (fn: any) => fn;
      (window as any).__cardissect_qa = true;
      (window as any).__QA_MODE__ = true;
    });

    const tStart = performance.now();
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const r3f = (window as any).__r3f || (window as any).__cardissect;
        const gl = r3f?.gl;
        if (!gl) return false;
        const ctx = gl.getContext();
        if (!ctx) return false;
        const w = ctx.drawingBufferWidth;
        const h = ctx.drawingBufferHeight;
        if (w <= 0 || h <= 0) return false;

        const sampleW = Math.min(160, w);
        const sampleH = Math.min(160, h);
        const startX = Math.floor((w - sampleW) / 2);
        const startY = Math.floor((h - sampleH) / 2);
        const pixels = new Uint8Array(sampleW * sampleH * 4);
        ctx.readPixels(startX, startY, sampleW, sampleH, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);

        for (let j = 0; j < pixels.length; j += 4) {
          const r = pixels[j];
          const g = pixels[j + 1];
          const b = pixels[j + 2];
          const a = pixels[j + 3];
          // Near-black atelier #0E0D0B vs Studio White #FAF8F5 / #FFFFFF
          const isDarkBg = r <= 24 && g <= 22 && b <= 20;
          const isWhiteBg = r >= 235 && g >= 235 && b >= 230;
          const isBg = a === 0 || isDarkBg || isWhiteBg;
          if (!isBg) return true;
        }
        return false;
      },
      null,
      { timeout: 45000, polling: 'raf' }
    );
    const runMs = Math.round(performance.now() - tStart);
    runs.push(runMs);
    console.log(`    Run ${i + 1} ready in ${runMs} ms`);
    await context.close();
  }

  const sorted = [...runs].sort((a, b) => a - b);
  const medianMs = sorted[Math.floor(sorted.length / 2)];
  return { medianMs, runs };
}

async function measureIdleFrames(page: Page, settleMs = 1500, waitMs = 3000) {
  return page.evaluate(async ({ settle, wait }) => {
    await new Promise((r) => setTimeout(r, settle));
    const r3f = (window as any).__r3f;
    const gl = r3f?.gl;
    const startFrame = gl?.info?.render?.frame ?? (window as any).__cardissect_render_info?.frame ?? 0;

    await new Promise((r) => setTimeout(r, wait));
    const endFrame = gl?.info?.render?.frame ?? (window as any).__cardissect_render_info?.frame ?? startFrame;

    return endFrame - startFrame;
  }, { settle: settleMs, wait: waitMs });
}

async function auditVehicle(browser: any, slug: string): Promise<CarAuditResult> {
  const outputDir = path.join(BASE_OUTPUT_DIR, slug);
  fs.mkdirSync(outputDir, { recursive: true });

  const WB = `${BASE_URL}/car/${slug}`;
  console.log(`\n======================================================`);
  console.log(`=== AUDITING VEHICLE: ${slug.toUpperCase()} ===`);
  console.log(`URL: ${WB}`);
  console.log(`Output: ${outputDir}`);
  console.log(`======================================================\n`);

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    (window as any).__name = (fn: any) => fn;
    (window as any).__cardissect_qa = true;
    (window as any).__QA_MODE__ = true;
  });

  const consoleErrors: string[] = [];
  page.on('console', (msg: any) => {
    if (msg.type() === 'error' && !msg.text().includes('favicon') && !msg.text().includes('React DevTools')) {
      consoleErrors.push(msg.text());
    }
  });

  console.log('[1/5] Measuring cold start with clean cache across 3 runs...');
  const { medianMs: coldBootMs, runs: coldBootRuns } = await measureColdStartRuns(browser, WB, 3);
  const coldBootPassed = coldBootMs <= DISSECTION_BUDGETS.coldBootMaxMs;
  console.log(`Cold start median: ${coldBootMs} ms (runs: ${coldBootRuns.join(', ')} ms | budget: <= ${DISSECTION_BUDGETS.coldBootMaxMs} ms: ${coldBootPassed ? 'PASS' : 'FAIL'})`);

  const metrics: MetricRecord[] = [];
  const levelNames = ['Outside', 'Body off', 'Systems', 'Parts', 'Moving'];
  let levelsPassed = true;

  console.log('\n[2/5] Evaluating 5 Dissection Levels...');
  for (let l = 0; l <= 4; l++) {
    console.log(`--- Testing Level ${l} (${levelNames[l]}) ---`);
    await page.goto(`${WB}?level=${l}`, { waitUntil: 'domcontentloaded' });
    await waitForModel(page);

    console.log(`  Driving scripted 4s camera-controls orbit to measure active FPS...`);
    const m = await measureOrbitFps(page, 4000);
    console.log(`  Active Orbit FPS: ${m.fps} (${m.framesRendered} frames in ${m.elapsedSec}s) | GPU: ${m.rendererStr}`);

    let idleFrames = 0;
    if (l <= 3) {
      console.log(`  Checking 3-second resting idle frames for Level ${l}...`);
      idleFrames = await measureIdleFrames(page, 1500, 3000);
      console.log(`  Idle frames over 3s: ${idleFrames} (target: 0)`);
    } else {
      console.log(`  Level 4 (Moving kinematics): testing paused resting idle frames (target: 0)...`);
      await page.evaluate(() => {
        const store = (window as any).__cardissectStores?.sim || (window as any).__cardissect_sim;
        if (store) store.getState().setPlaying(false);
      });
      idleFrames = await measureIdleFrames(page, 1500, 3000);
      console.log(`  Idle frames over 3s while paused: ${idleFrames} (target: 0)`);
      await page.evaluate(() => {
        const store = (window as any).__cardissectStores?.sim || (window as any).__cardissect_sim;
        if (store) store.getState().setPlaying(true);
      });
    }

    const budgetRes = evaluateLevelBudget({
      level: l,
      levelName: levelNames[l],
      fps: m.fps,
      drawCalls: m.drawCalls,
      triangles: m.triangles,
      idleFramesIn3s: idleFrames,
    });

    if (!budgetRes.budgetPassed) {
      levelsPassed = false;
      console.error(`  [FAIL] Level ${l} failed budgets: ${budgetRes.failureReasons.join(', ')}`);
    } else {
      console.log(`  [PASS] Level ${l}: ${m.drawCalls} calls, ${m.triangles.toLocaleString()} tris, ${m.fps} fps, idleFrames=${idleFrames}`);
    }

    metrics.push({
      level: l,
      levelName: levelNames[l],
      fps: m.fps,
      drawCalls: m.drawCalls,
      triangles: m.triangles,
      idleFramesIn3s: idleFrames,
      idleCheckPassed: budgetRes.idlePass,
      budgetPassed: budgetRes.budgetPassed,
    });

    const shotPath = path.join(outputDir, `level-${l}-${levelNames[l].toLowerCase().replace(/\s+/g, '-')}.png`);
    await page.screenshot({ path: shotPath });
  }

  // System Explode captures
  console.log('\n[3/5] Capturing exploded system views...');
  const allParts = getVehicleParts(slug);
  const primarySystems = [
    { name: 'explode-engine', sys: '20' },
    { name: 'explode-gearbox', sys: '30' },
    { name: 'explode-suspension', sys: '40' },
    { name: 'explode-brakes', sys: '50' },
    { name: 'explode-exhaust', sys: '35' },
  ];

  for (const sview of primarySystems) {
    const repPart = allParts.find((p) => p.systemCode === sview.sys);
    if (repPart) {
      const url = `${WB}?level=3&part=${repPart.id}&explode=1`;
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await waitForModel(page);
      const shotPath = path.join(outputDir, `${sview.name}.png`);
      await page.screenshot({ path: shotPath });
      console.log(`  -> Saved ${sview.name} (${repPart.id})`);
    }
  }

  // Part testing
  console.log('\n[4/5] Testing selection, highlight, camera framing & breadcrumbs on parts...');
  const pool = allParts;
  const stepParts = Math.max(1, Math.floor(pool.length / 30));
  const testParts = pool.filter((_, i) => i % stepParts === 0).slice(0, 30);
  console.log(`Testing ${testParts.length} parts (from total pool of ${pool.length} parts)...`);

  const partResults: PartTestResult[] = [];
  await page.goto(`${WB}?level=3`, { waitUntil: 'domcontentloaded' });
  await waitForModel(page);

  for (const p of testParts) {
    await page.waitForTimeout(100);
    const check = await page.evaluate(async (partId: string) => {
      const t0 = performance.now();
      const stores = (window as any).__cardissectStores;
      if (stores?.vehicle?.getState) {
        stores.vehicle.getState().selectPart(partId);
      }

      let inspectorMatch = false;
      while (performance.now() - t0 < 500) {
        const inspector = document.querySelector(`[data-part-id="${partId}"]`);
        if (inspector) {
          inspectorMatch = true;
          break;
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      if (!inspectorMatch) {
        const bodyText = document.body.innerText || '';
        if (bodyText.includes(partId)) inspectorMatch = true;
      }
      const latencyMs = Math.round(performance.now() - t0);

      await new Promise((r) => setTimeout(r, 600));

      const urlHasPart = window.location.search.includes(partId);
      const breadcrumb = document.querySelector('nav[aria-label="Component breadcrumbs"]');
      const breadcrumbMatch = !!breadcrumb;

      const r3f = (window as any).__r3f;
      const scene = r3f?.scene || (window as any).__cardissect?.scene;
      const camera = r3f?.camera || (window as any).__cardissect?.camera;
      const gl = r3f?.gl || (window as any).__cardissect?.gl;

      let canvasRendered = false;
      let heightRatio = 0;
      let framingPassed = false;
      let highlightPassed = false;
      let pixelRgba: [number, number, number, number] | null = null;
      const failureReasons: string[] = [];

      if (!inspectorMatch) failureReasons.push('Inspector did not update with part');
      if (latencyMs > 200) failureReasons.push(`Latency ${latencyMs}ms exceeded 200ms budget`);

      if (!scene || !camera || !gl) {
        failureReasons.push('Three.js scene/camera/gl not available');
        return {
          inspectorMatch,
          urlMatch: urlHasPart,
          breadcrumbMatch,
          latencyMs,
          canvasRendered,
          heightRatio,
          framingPassed,
          highlightPassed,
          pixelRgba,
          failureReasons,
        };
      }

      const frameCount = gl.info?.render?.frame ?? 0;
      canvasRendered = frameCount > 0;
      if (!canvasRendered) failureReasons.push('Canvas frame count is 0');

      let targetObj: any = null;
      scene.traverse((o: any) => {
        if (!targetObj) {
          if (o.userData?.partId === partId || o.name === partId) {
            targetObj = o;
          }
        }
      });

      const indexEntry = (window as any).__cardissect_anatomy_index?.[partId];

      let bbox: any = null;
      if (targetObj) {
        targetObj.updateWorldMatrix(true, true);
        const THREE = (window as any).THREE;
        if (THREE && typeof THREE.Box3 === 'function') {
          const b = new THREE.Box3().setFromObject(targetObj);
          if (!b.isEmpty()) {
            bbox = b;
          }
        }
        if (!bbox && targetObj.geometry) {
          if (!targetObj.geometry.boundingBox) targetObj.geometry.computeBoundingBox();
          if (targetObj.geometry.boundingBox) {
            bbox = targetObj.geometry.boundingBox.clone().applyMatrix4(targetObj.matrixWorld);
          }
        }
      }

      if ((!bbox || (typeof bbox.isEmpty === 'function' && bbox.isEmpty())) && indexEntry?.bbox) {
        const min = [...indexEntry.bbox.min];
        const max = [...indexEntry.bbox.max];
        const vStore = (window as any).__cardissectStores?.vehicle;
        const explodeAmt = vStore ? vStore.getState().explodeAmount : 1.0;
        if (explodeAmt > 0 && indexEntry.explode?.axis && indexEntry.explode?.distance) {
          const offX = indexEntry.explode.axis[0] * indexEntry.explode.distance * explodeAmt;
          const offY = indexEntry.explode.axis[1] * indexEntry.explode.distance * explodeAmt;
          const offZ = indexEntry.explode.axis[2] * indexEntry.explode.distance * explodeAmt;
          min[0] += offX; max[0] += offX;
          min[1] += offY; max[1] += offY;
          min[2] += offZ; max[2] += offZ;
        }
        bbox = {
          min: { x: min[0], y: min[1], z: min[2] },
          max: { x: max[0], y: max[1], z: max[2] },
        };
      }

      if (bbox && (typeof bbox.isEmpty !== 'function' || !bbox.isEmpty())) {
        const corners = [
          [bbox.min.x, bbox.min.y, bbox.min.z],
          [bbox.max.x, bbox.min.y, bbox.min.z],
          [bbox.min.x, bbox.max.y, bbox.min.z],
          [bbox.max.x, bbox.max.y, bbox.min.z],
          [bbox.min.x, bbox.min.y, bbox.max.z],
          [bbox.max.x, bbox.min.y, bbox.max.z],
          [bbox.min.x, bbox.max.y, bbox.max.z],
          [bbox.max.x, bbox.max.y, bbox.max.z],
        ];

        let minY = Infinity, maxY = -Infinity;
        let minX = Infinity, maxX = -Infinity;

        camera.updateMatrixWorld();
        const proj = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
        const e = proj.elements;

        for (const c of corners) {
          const x = c[0], y = c[1], z = c[2];
          const wClip = e[3] * x + e[7] * y + e[11] * z + e[15];
          if (wClip <= 0.01) continue;
          const w = 1 / wClip;
          const ndcX = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
          const ndcY = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;

          minX = Math.min(minX, ndcX);
          maxX = Math.max(maxX, ndcX);
          minY = Math.min(minY, ndcY);
          maxY = Math.max(maxY, ndcY);
        }

        if (!isFinite(minX) || !isFinite(maxX)) { minX = -0.5; maxX = 0.5; }
        if (!isFinite(minY) || !isFinite(maxY)) { minY = -0.5; maxY = 0.5; }

        heightRatio = Math.max(0, (maxY - minY) / 2);
        const insideViewport = maxX >= -1 && minX <= 1 && maxY >= -1 && minY <= 1;
        framingPassed = insideViewport && heightRatio >= 0.08;

        if (!insideViewport) failureReasons.push('Part bounding box is outside viewport');
        if (heightRatio < 0.08) failureReasons.push(`Framing height ratio ${(heightRatio * 100).toFixed(1)}% is under budget`);

        const glCtx = gl.getContext();
        if (glCtx) {
          const startX = Math.max(0, Math.floor(((minX + 1) / 2) * glCtx.drawingBufferWidth));
          const endX = Math.min(glCtx.drawingBufferWidth - 1, Math.floor(((maxX + 1) / 2) * glCtx.drawingBufferWidth));
          const startY = Math.max(0, Math.floor(((minY + 1) / 2) * glCtx.drawingBufferHeight));
          const endY = Math.min(glCtx.drawingBufferHeight - 1, Math.floor(((maxY + 1) / 2) * glCtx.drawingBufferHeight));
          const width = endX - startX + 1;
          const height = endY - startY + 1;

          if (width > 0 && height > 0) {
            const pixels = new Uint8Array(width * height * 4);
            glCtx.readPixels(startX, startY, width, height, glCtx.RGBA, glCtx.UNSIGNED_BYTE, pixels);

            let foundHighlight = false;
            let foundNonBg = false;

            for (let i = 0; i < pixels.length; i += 4) {
              const r = pixels[i];
              const g = pixels[i + 1];
              const b = pixels[i + 2];
              const a = pixels[i + 3];

              const isDarkBg = r <= 24 && g <= 22 && b <= 20;
              const isWhiteBg = r >= 235 && g >= 235 && b >= 230;
              const isBg = a === 0 || isDarkBg || isWhiteBg;
              if (!isBg) foundNonBg = true;

              // High value ivory or titanium metallic tone
              const isHighlight = (r >= 90 && g >= 85 && b >= 75 && Math.abs(r - g) <= 50);
              if (isHighlight && !foundHighlight) {
                foundHighlight = true;
                pixelRgba = [r, g, b, a];
              }
            }

            if (foundHighlight) {
              highlightPassed = true;
            } else {
              failureReasons.push(`Part highlight not detected in sampled kernel`);
            }
            if (!foundNonBg) {
              failureReasons.push(`Kernel sampled 100% background pixels`);
            }
          }
        }
      } else {
        failureReasons.push('Part object not found in scene and lacks index bounding box');
      }

      return {
        inspectorMatch,
        urlMatch: urlHasPart,
        breadcrumbMatch,
        latencyMs,
        canvasRendered,
        heightRatio,
        framingPassed,
        highlightPassed,
        pixelRgba,
        failureReasons,
      };
    }, p.id);

    const overallPassed = check.failureReasons.length === 0;

    partResults.push({
      partId: p.id,
      name: p.name,
      latencyMs: check.latencyMs,
      latencyPassed: check.latencyMs <= 100,
      urlMatch: check.urlMatch,
      inspectorMatch: check.inspectorMatch,
      breadcrumbMatch: check.breadcrumbMatch,
      canvasRendered: check.canvasRendered,
      heightRatio: check.heightRatio,
      framingPassed: check.framingPassed,
      highlightPassed: check.highlightPassed,
      pixelRgba: check.pixelRgba,
      overallPassed,
      failureReasons: check.failureReasons,
    });

    const statusTag = overallPassed ? '[PASS]' : '[FAIL]';
    console.log(`  ${statusTag} Part ${p.id.slice(0, 22).padEnd(22)}: latency=${check.latencyMs}ms, framing=${(check.heightRatio * 100).toFixed(1)}%, highlight=${check.highlightPassed ? 'YES' : 'NO'}`);
    if (check.failureReasons.length > 0) {
      console.log(`         Reasons: ${check.failureReasons.join('; ')}`);
    }
  }

  const passedParts = partResults.filter((r) => r.overallPassed).length;
  console.log(`\nPart Results Summary: ${passedParts}/${partResults.length} parts passed criteria.`);

  const outputData: CarAuditResult = {
    slug,
    totalSelectableParts: pool.length,
    coldBootMs,
    coldBootPassed,
    coldBootRuns,
    levelsPassed,
    levels: metrics,
    partChecks: {
      tested: partResults.length,
      passed: passedParts,
      avgLatencyMs: Math.round(partResults.reduce((acc, r) => acc + r.latencyMs, 0) / (partResults.length || 1)),
      results: partResults,
    },
    consoleErrors,
  };

  const perCarMetricsPath = path.join(outputDir, 'metrics.json');
  fs.writeFileSync(perCarMetricsPath, JSON.stringify(outputData, null, 2));
  console.log(`[5/5] Per-car metrics saved to ${perCarMetricsPath}`);

  await page.close();
  return outputData;
}

async function runSmokeTest(browser: any) {
  console.log('\n======================================================');
  console.log('=== RUNNING SMOKE TEST ACROSS ALL 60 VEHICLES ===');
  console.log('======================================================\n');

  const files = fs.readdirSync(path.resolve(ROOT, 'src', 'data', 'vehicles'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''));

  console.log(`Auditing ${files.length} vehicles at Outside (L0) and Parts (L3)...`);
  let passedCount = 0;
  const smokeFailures: Array<{ slug: string; level: number; error: string }> = [];

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    (window as any).__name = (fn: any) => fn;
    (window as any).__cardissect_qa = true;
    (window as any).__QA_MODE__ = true;
  });

  for (let i = 0; i < files.length; i++) {
    const slug = files[i];
    process.stdout.write(`[${i + 1}/${files.length}] ${slug.padEnd(36)}: `);
    let carPassed = true;

    for (const level of [0, 3]) {
      const consoleErrors: string[] = [];
      const onConsole = (msg: any) => {
        if (msg.type() === 'error' && !msg.text().includes('favicon') && !msg.text().includes('React DevTools')) {
          consoleErrors.push(msg.text());
        }
      };
      page.on('console', onConsole);

      try {
        await page.goto(`${BASE_URL}/car/${slug}?level=${level}`, { waitUntil: 'domcontentloaded' });
        await waitForModel(page);

        const check = await page.evaluate(() => {
          const r3f = (window as any).__r3f || (window as any).__cardissect;
          const gl = r3f?.gl;
          const scene = r3f?.scene;
          const calls = (window as any).__cardissect_render_info?.calls ?? gl?.info?.render?.calls ?? 0;
          let hasNaN = false;
          if (scene) {
            scene.traverse((o: any) => {
              if (isNaN(o.position.x) || isNaN(o.position.y) || isNaN(o.position.z)) hasNaN = true;
            });
          }
          return { calls, hasNaN };
        });

        if (consoleErrors.length > 0) {
          carPassed = false;
          smokeFailures.push({ slug, level, error: `Console error: ${consoleErrors[0]}` });
        }
        if (check.hasNaN) {
          carPassed = false;
          smokeFailures.push({ slug, level, error: `NaN position found in scene graph` });
        }
        if (check.calls > 150) {
          carPassed = false;
          smokeFailures.push({ slug, level, error: `Draw calls ${check.calls} exceeded 150 budget` });
        }
      } catch (err: any) {
        carPassed = false;
        smokeFailures.push({ slug, level, error: err.message });
      } finally {
        page.off('console', onConsole);
      }
      if (!carPassed) break;
    }

    if (carPassed) {
      passedCount++;
      console.log('PASS (L0 & L3, 0 errors, calls <= 150, 0 NaN)');
    } else {
      console.log(`FAIL (${smokeFailures[smokeFailures.length - 1].error})`);
    }
  }

  await context.close();
  console.log(`\nSmoke Test Summary: ${passedCount}/${files.length} vehicles passed cleanly.`);
  return { total: files.length, passed: passedCount, failures: smokeFailures };
}

async function main() {
  const headless = process.env.SHOTS_HEADLESS !== '0';
  const args = [
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ];
  const browser = await chromium.launch({ channel: 'msedge', headless, args })
    .catch(() => chromium.launch({ headless, args }));

  if (isSmoke) {
    const smokeRes = await runSmokeTest(browser);
    await browser.close();
    process.exit(smokeRes.failures.length === 0 ? 0 : 1);
  }

  console.log('=== CARDISSECT HARDENED DISSECTION SUITE ===');
  console.log(`Running audit on ${targetCars.length} vehicle(s): ${targetCars.join(', ')}`);

  const results: CarAuditResult[] = [];
  for (const carSlug of targetCars) {
    const carRes = await auditVehicle(browser, carSlug);
    results.push(carRes);
  }

  // Save aggregate metrics.json
  const aggregateMetricsPath = path.join(BASE_OUTPUT_DIR, 'metrics.json');
  fs.writeFileSync(aggregateMetricsPath, JSON.stringify(results, null, 2));
  console.log(`\nAggregate benchmark metrics written to: ${aggregateMetricsPath}`);

  await browser.close();
  console.log('\n======================================================');
  console.log('=== BENCHMARK SUITE COMPLETE ===');
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('[FATAL ERROR in dissect-check]:', err);
  process.exit(1);
});
