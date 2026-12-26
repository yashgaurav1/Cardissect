/**
 * scripts/measure/measure-sound-perf.ts
 *
 * Measures runtime frame rate (FPS) and click latency with sound enabled
 * using the verified R3F demand-invalidation loop from dissect-check.ts.
 */

import { chromium } from 'playwright';

async function main() {
  console.log('--- AUDIO PERFORMANCE & LATENCY BENCHMARK ---');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling'],
  }).catch(() => chromium.launch({ headless: true }));

  const page = await browser.newPage();
  await page.addInitScript('window.__name = (fn) => fn; window.__QA_MODE__ = true;');
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992?level=4');

  await page.waitForTimeout(2500);

  // 1. Turn Sound ON and Start Engine
  await page.evaluate(() => {
    const stores = (window as any).__cardissectStores;
    if (stores?.ui?.getState) {
      stores.ui.getState().setSoundEnabled(true);
      stores.ui.getState().setEngineRunning(true);
    }
    if (stores?.sim?.getState) {
      stores.sim.getState().setPlaying(true);
    }
  });

  console.log('Audio activated on Level 4 (Moving)... Measuring FPS over 3 seconds...');

  // 2. Measure Orbit FPS with audio running
  const fpsResult = await page.evaluate(async () => {
    const ms = 3000;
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
    const fps = Math.round((rAfCount / totalElapsedSec) * 10) / 10;
    return { fps, rAfCount, elapsed: totalElapsedSec, rendererStr };
  });

  console.log(`  GPU Renderer: ${fpsResult.rendererStr}`);
  console.log(`  Level 4 Moving FPS (Sound ON): ${fpsResult.fps} FPS (${fpsResult.rAfCount} frames in ${fpsResult.elapsed.toFixed(1)}s)`);

  // 3. Measure Part Click Latency with sound running
  console.log('Measuring Part Selection Click Latency with sound running...');
  const clickLatencies: number[] = [];

  for (let i = 0; i < 5; i++) {
    const latency = await page.evaluate(async () => {
      const stores = (window as any).__cardissectStores;
      const t0 = performance.now();
      stores.vehicle.getState().selectPart('20-10-C-boxer6-crankcase');
      await new Promise((r) => requestAnimationFrame(r));
      const t1 = performance.now();
      stores.vehicle.getState().selectPart(null);
      await new Promise((r) => requestAnimationFrame(r));
      return t1 - t0;
    });
    clickLatencies.push(latency);
  }

  const avgLatency = clickLatencies.reduce((a, b) => a + b, 0) / clickLatencies.length;
  console.log(`  Click latency (avg of 5 runs): ${avgLatency.toFixed(2)} ms (Budget: <= 50 ms)`);

  await browser.close();

  const fpsPass = fpsResult.fps >= 50.0;
  const latencyPass = avgLatency <= 50.0;

  console.log('\n--- PERFORMANCE SUMMARY ---');
  console.log(`FPS:           ${fpsResult.fps} FPS -> ${fpsPass ? 'PASS (Budget >= 50 FPS)' : 'FAIL'}`);
  console.log(`Click Latency: ${avgLatency.toFixed(2)} ms  -> ${latencyPass ? 'PASS (Budget <= 50 ms)' : 'FAIL'}`);
  console.log('---------------------------\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
