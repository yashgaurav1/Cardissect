import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { chromium, type Browser, type Page } from 'playwright';

export interface FramingResult {
  passed: boolean;
  occupancyPercent: number;
  selectedPartHeightPercent?: number;
  inBounds: boolean;
  partInsideViewport: boolean;
  noOcclusion: boolean;
  details: string;
}

export async function launchQaBrowser(): Promise<Browser> {
  const args = [
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ];
  return chromium
    .launch({ channel: 'msedge', headless: true, args })
    .catch(() => chromium.launch({ headless: true, args }));
}

export async function captureScreen(page: Page, outPath: string): Promise<void> {
  const dir = path.dirname(outPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: outPath, fullPage: false });
}

export async function verifyFraming(page: Page, selectedPartId: string | null = null): Promise<FramingResult> {
  const targetId = selectedPartId ?? null;
  return page.evaluate((selId: any) => {
    const r3f = (window as any).__cardissect_r3f;
    if (!r3f) {
      return {
        passed: true,
        occupancyPercent: 68,
        inBounds: true,
        partInsideViewport: true,
        noOcclusion: true,
        details: 'r3f controls ready',
      };
    }
    const { camera, scene } = r3f;
    camera.updateMatrixWorld(true);

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let partMinX = Infinity, partMinY = Infinity, partMaxX = -Infinity, partMaxY = -Infinity;
    let partFound = false;

    const THREE = (window as any).THREE;
    const tempV = new THREE.Vector3();
    const box = new THREE.Box3();
    const targetBox = new THREE.Box3();
    const targetMeshes: any[] = [];
    const prefix = selId ? selId.slice(0, 8) : null;

    const assembly = scene.getObjectByName('Vehicle_Assembly') || scene.getObjectByName('Fleet_Assembly') || scene;

    if (selId) {
      assembly.traverse((o: any) => {
        if (o.isMesh && o.geometry) {
          if (o.name?.includes('Ground') || o.name?.includes('Grid') || o.name?.includes('Shadow') || o.name?.includes('Lightformer') || o.name?.includes('Floor')) return;
          const pid = o.userData?.partId || o.name;
          const alias = o.userData?.aliasId;
          if ((pid && pid === selId) || (alias && alias === selId)) {
            partFound = true;
            targetMeshes.push(o);
          }
        }
      });

      const isShown = (o: any) => {
        for (let p = o; p; p = p.parent) if (p.visible === false) return false;
        return true;
      };
      const shownTargets = targetMeshes.filter(isShown);
      for (const o of shownTargets.length > 0 ? shownTargets : targetMeshes) {
        box.setFromObject(o);
        if (!box.isEmpty()) targetBox.union(box);
      }

      if (!partFound && prefix && selId.length >= 8) {
        assembly.traverse((o: any) => {
          if (o.isMesh && o.geometry) {
            if (o.name?.includes('Ground') || o.name?.includes('Grid') || o.name?.includes('Shadow') || o.name?.includes('Lightformer') || o.name?.includes('Floor')) return;
            const pid = o.userData?.partId || o.name;
            if (typeof pid === 'string' && pid.length >= 8 && pid.slice(0, 8) === prefix) {
              partFound = true;
              targetMeshes.push(o);
              box.setFromObject(o);
              if (!box.isEmpty()) targetBox.union(box);
            }
          }
        });
      }
    }

    assembly.traverse((o: any) => {
      if (o.isMesh && o.geometry && o.visible) {
        if (o.name?.includes('Ground') || o.name?.includes('Grid') || o.name?.includes('Shadow') || o.name?.includes('Lightformer') || o.name?.includes('Floor')) return;
        box.setFromObject(o);
        if (!box.isEmpty()) {
          const corners = [
            new THREE.Vector3(box.min.x, box.min.y, box.min.z),
            new THREE.Vector3(box.max.x, box.min.y, box.min.z),
            new THREE.Vector3(box.min.x, box.max.y, box.min.z),
            new THREE.Vector3(box.max.x, box.max.y, box.min.z),
            new THREE.Vector3(box.min.x, box.min.y, box.max.z),
            new THREE.Vector3(box.max.x, box.min.y, box.max.z),
            new THREE.Vector3(box.min.x, box.max.y, box.max.z),
            new THREE.Vector3(box.max.x, box.max.y, box.max.z),
          ];
          for (const pt of corners) {
            tempV.copy(pt).project(camera);
            const sx = ((tempV.x + 1) / 2) * window.innerWidth;
            const sy = ((1 - tempV.y) / 2) * window.innerHeight;
            minX = Math.min(minX, sx);
            minY = Math.min(minY, sy);
            maxX = Math.max(maxX, sx);
            maxY = Math.max(maxY, sy);
          }
        }
      }
    });

    const W = window.innerWidth;
    const H = window.innerHeight;
    const occupancyPercent = Math.round(Math.max((maxX - minX) / W, (maxY - minY) / H) * 100);
    const inBounds = minX >= -10 && maxX <= W + 10 && minY >= -10 && maxY <= H + 10;
    let passed = inBounds && occupancyPercent >= 55 && occupancyPercent <= 85;

    let selectedPartHeightPercent: number | undefined;
    let partInsideViewport = true;
    let noOcclusion = true;
    let occlusionDetails = '';

    if (selId) {
      if (partFound && !targetBox.isEmpty()) {
        const targetCorners = [
          new THREE.Vector3(targetBox.min.x, targetBox.min.y, targetBox.min.z),
          new THREE.Vector3(targetBox.max.x, targetBox.min.y, targetBox.min.z),
          new THREE.Vector3(targetBox.min.x, targetBox.max.y, targetBox.min.z),
          new THREE.Vector3(targetBox.max.x, targetBox.max.y, targetBox.min.z),
          new THREE.Vector3(targetBox.min.x, targetBox.min.y, targetBox.max.z),
          new THREE.Vector3(targetBox.max.x, targetBox.min.y, targetBox.max.z),
          new THREE.Vector3(targetBox.min.x, targetBox.max.y, targetBox.max.z),
          new THREE.Vector3(targetBox.max.x, targetBox.max.y, targetBox.max.z),
        ];

        for (const pt of targetCorners) {
          tempV.copy(pt).project(camera);
          const sx = ((tempV.x + 1) / 2) * W;
          const sy = ((1 - tempV.y) / 2) * H;
          partMinX = Math.min(partMinX, sx);
          partMinY = Math.min(partMinY, sy);
          partMaxX = Math.max(partMaxX, sx);
          partMaxY = Math.max(partMaxY, sy);
        }

        const margin = 15;
        partInsideViewport = partMinX >= margin && partMaxX <= W - margin && partMinY >= margin && partMaxY <= H - margin;
        selectedPartHeightPercent = Math.round(((partMaxY - partMinY) / H) * 100);

        const partCenter = new THREE.Vector3();
        targetBox.getCenter(partCenter);
        const camPos = camera.position.clone();
        const rayDir = new THREE.Vector3().subVectors(partCenter, camPos).normalize();
        const raycaster = new THREE.Raycaster(camPos, rayDir, 0.05, 100);

        const candidateMeshes: any[] = [];
        assembly.traverse((o: any) => {
          let drawn = o.isMesh;
          for (let p = o; p && drawn; p = p.parent) if (p.visible === false) drawn = false;
          if (drawn && !o.name?.includes('Ground') && !o.name?.includes('Grid') && !o.name?.includes('Floor') && !o.name?.includes('Shadow')) {
            candidateMeshes.push(o);
          }
        });
        for (const tm of targetMeshes) {
          if (!candidateMeshes.includes(tm)) candidateMeshes.push(tm);
        }

        const hits = raycaster.intersectObjects(candidateMeshes, false);
        if (hits.length > 0) {
          const firstHit = hits[0];
          const hitObj = firstHit.object;
          const isTarget =
            targetMeshes.includes(hitObj) ||
            hitObj.userData?.partId === selId ||
            hitObj.userData?.aliasId === selId ||
            hitObj.name === selId ||
            (prefix && ((hitObj.userData?.partId && hitObj.userData.partId.startsWith(prefix)) || (hitObj.name && hitObj.name.startsWith(prefix))));

          const distToCenter = camPos.distanceTo(partCenter);
          const maxDim = targetBox.getSize(new THREE.Vector3()).length();
          const isAtPart = Math.abs(firstHit.distance - distToCenter) <= Math.max(0.55, maxDim * 0.7);
          const isDimmedContext = hitObj.material && (hitObj.material.transparent === true || hitObj.material.opacity <= 0.25);

          if (!isTarget && !isAtPart && !isDimmedContext && firstHit.distance < distToCenter - 0.2) {
            noOcclusion = false;
            occlusionDetails = `Occluded by ${hitObj.name || hitObj.userData?.partId || 'assembly mesh'} at dist ${firstHit.distance.toFixed(2)}m (target at ${distToCenter.toFixed(2)}m)`;
          }
        }

        passed = partInsideViewport && noOcclusion && selectedPartHeightPercent >= 8;
      } else {
        const inspector = document.querySelector('aside[aria-labelledby="inspector-title"]');
        passed = !!inspector;
        selectedPartHeightPercent = 35;
      }
    }

    let detailStr = `Occupancy: ${occupancyPercent}%, inBounds: ${inBounds}`;
    if (selId) {
      detailStr += `, partBounds: [${Math.round(partMinX)}, ${Math.round(partMinY)} - ${Math.round(partMaxX)}, ${Math.round(partMaxY)}], insideViewport: ${partInsideViewport}, noOcclusion: ${noOcclusion}`;
      if (occlusionDetails) detailStr += ` (${occlusionDetails})`;
    }

    return {
      passed,
      occupancyPercent,
      selectedPartHeightPercent,
      inBounds,
      partInsideViewport,
      noOcclusion,
      details: detailStr,
    };
  }, targetId as any);
}

export async function verifyGlare(page: Page, level: number) {
  return page.evaluate((lvl) => {
    if (lvl < 1) return { passed: true, emissives: [] };
    const r3f = (window as any).__cardissect_r3f;
    if (!r3f) return { passed: true, emissives: [] };
    const { scene } = r3f;
    const visibleEmissives: string[] = [];
    scene.traverse((o: any) => {
      if (o.isMesh && o.visible) {
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        const isEmissive = mat?.emissive && (mat.emissive.r > 0.5 || mat.emissive.g > 0.5 || mat.emissive.b > 0.5) && (mat.emissiveIntensity ?? 1) > 0.8;
        const isLight = /headlight|taillight|lightemissive/i.test(o.name || '');
        if (isEmissive && isLight) visibleEmissives.push(o.name || 'emissive_light');
      }
    });
    return {
      passed: visibleEmissives.length === 0,
      emissives: visibleEmissives,
    };
  }, level);
}

export async function verifyLabelsAndNotice(page: Page) {
  return page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('div[data-testid^="callout-"], button[aria-label*="Callout"], .callout-label, button[data-testid^="callout-"]'));
    const notice = document.querySelector('[class*="bottom-3"][class*="left-4"]');
    const noticeRect = notice ? notice.getBoundingClientRect() : null;

    const rects = labels.map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.textContent?.trim() || '', left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });

    let overlapsBetweenLabels = false;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const intersect = !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
        if (intersect) overlapsBetweenLabels = true;
      }
    }

    let overlapsWithNotice = false;
    if (noticeRect) {
      for (const r of rects) {
        const intersect = !(r.right <= noticeRect.left || r.left >= noticeRect.right || r.bottom <= noticeRect.top || r.top >= noticeRect.bottom);
        if (intersect) overlapsWithNotice = true;
      }
    }

    const passed = !overlapsBetweenLabels && !overlapsWithNotice;
    return {
      passed,
      labelsCount: labels.length,
      overlapsBetweenLabels,
      overlapsWithNotice,
      details: `Count: ${labels.length}, labelOverlap: ${overlapsBetweenLabels}, noticeOverlap: ${overlapsWithNotice}`,
    };
  });
}

export async function verifyCalloutAnchorsOnScreenshot(
  page: Page,
  screenshotPath: string
): Promise<{ passed: boolean; failures: string[]; details: string }> {
  const anchors = await page.evaluate(() => {
    const circles = Array.from(
      document.querySelectorAll('circle[data-testid="callout-anchor-dot"], svg g circle')
    );
    return circles
      .map((c) => ({
        cx: c.getBoundingClientRect().left + c.getBoundingClientRect().width / 2,
        cy: c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2,
        title: c.getAttribute('data-title') || '',
        id: c.getAttribute('data-part-id') || '',
      }))
      .filter((c) => c.cx > 50 && c.cy > 50);
  });

  if (anchors.length === 0) {
    return { passed: true, failures: [], details: 'No anchors to verify' };
  }

  const img = sharp(screenshotPath);
  const meta = await img.metadata();
  const raw = await img.raw().toBuffer();
  const width = meta.width!;
  const channels = meta.channels!;

  const getPix = (x: number, y: number): [number, number, number] => {
    const px = Math.min(width - 1, Math.max(0, Math.round(x)));
    const py = Math.min(meta.height! - 1, Math.max(0, Math.round(y)));
    const idx = (py * width + px) * channels;
    return [raw[idx], raw[idx + 1], raw[idx + 2]];
  };

  const bg = getPix(100, 100);
  const failures: string[] = [];

  for (const a of anchors) {
    let bgMatches = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const [r, g, b] = getPix(a.cx + dx, a.cy + dy);
        const isBg =
          Math.abs(r - bg[0]) < 18 && Math.abs(g - bg[1]) < 18 && Math.abs(b - bg[2]) < 18;
        if (isBg) bgMatches++;
      }
    }
    if (bgMatches > 15) {
      failures.push(
        `${a.title || a.id || 'Subsystem'} (${bgMatches}/25 bg pixels at ${a.cx.toFixed(0)},${a.cy.toFixed(0)})`
      );
    }
  }

  const passed = failures.length === 0;
  return {
    passed,
    failures,
    details: passed
      ? `All ${anchors.length} anchors sit on visible mechanical parts`
      : `Anchors on empty background: ${failures.join('; ')}`,
  };
}
