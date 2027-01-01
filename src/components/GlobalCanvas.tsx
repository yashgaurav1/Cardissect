'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { APPROVED_MODELS, getApprovedModel } from '../data/approvedModels';
import { ModelStatusOverlay } from './ModelStatusOverlay';
import { STUDIO_BG_HEX, useUIStore } from '../stores/uiStore';
import { hasWebGL } from '../utils/environment';
import { useVehicleStore } from '../stores/vehicleStore';
import { hasMechanics } from '../vehicles/fleet/blenderBodies';

const StudioCanvas = dynamic(
  () => import('../scene/StudioCanvas').then((mod) => mod.StudioCanvas),
  {
    ssr: false,
    loading: () => null,
  }
);

/** Matches the sm:w-[320px] panel in PartInspector. */
const INSPECTOR_WIDTH = 320;

export function GlobalCanvas() {
  const pathname = usePathname() || '';
  const leftDockOpen = useUIStore((s) => s.leftDockOpen);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const studioBackdrop = useUIStore((s) => s.studioBackdrop);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('cardissect.backdrop');
      if (saved === 'white' || saved === 'neutral' || saved === 'dark' || saved === 'dramatic') {
        useUIStore.setState({ studioBackdrop: saved });
      }
    } catch {
      /* storage unavailable: use the default */
    }
  }, []);
  const [windowWidth, setWindowWidth] = useState(1440);
  const [webgl, setWebgl] = useState(true);
  useEffect(() => {
    // Without WebGL the 3D view cannot run; the page stays fully usable and says so.
    if (!hasWebGL()) {
      setWebgl(false);
      useUIStore.setState({ modelLoadError: 'webgl' });
    }
  }, []);

  useEffect(() => {
    function handleResize() {
      setWindowWidth(window.innerWidth);
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Extract slug if on /car/[slug]
  // Every car page is a 3D workbench; its specifications page lives at /car/<slug>/specs.
  const carMatch = pathname.match(/^\/car\/([^/]+)\/?$/);
  const carSlug = carMatch ? carMatch[1] : null;
  const isApprovedCar = !!carSlug;
  const bottomDockPx = useUIStore((s) => s.bottomDockPx);
  const isLanding = pathname === '/';
  // The landing shows the first car with a model; a workbench shows its own car.
  // /lab/model mounts its own canvas, so the global one stays off there.
  const modelSlug = isApprovedCar ? carSlug : isLanding ? APPROVED_MODELS[0]?.slug ?? null : null;
  const is3DActive = isLanding || isApprovedCar;

  if (!is3DActive) {
    return null;
  }

  const isInteractiveWorkbench = isApprovedCar;

  // Viewport push calculation: panels push the 3D viewport canvas so the model is never covered
  let leftOffset = 0;
  let rightOffset = 0;
  let topOffset = 0;
  let bottomOffset = 0;

  if (isApprovedCar) {
    topOffset = 56;
    bottomOffset = bottomDockPx;

    if (windowWidth < 768) {
      // phone: panels are a sheet below, already part of bottomDockPx
    } else if (windowWidth < 1366) {
      // 1280 wide constraint: only one side panel may be open at any time
      if (selectedPartId) {
        rightOffset = INSPECTOR_WIDTH;
      } else if (leftDockOpen) {
        leftOffset = 320;
      }
    } else {
      // 1440+ wide: both panels can push viewport concurrently
      if (leftDockOpen) leftOffset = 320;
      if (selectedPartId) rightOffset = INSPECTOR_WIDTH;
    }
  }

  const pushStyle: React.CSSProperties = isApprovedCar
    ? {
        top: topOffset,
        bottom: bottomOffset,
        left: leftOffset,
        right: rightOffset,
        transition: 'left 280ms cubic-bezier(0.22, 1, 0.36, 1), right 280ms cubic-bezier(0.22, 1, 0.36, 1), bottom 280ms cubic-bezier(0.22, 1, 0.36, 1)',
      }
    : {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
      };

  const canvasAriaLabel = isInteractiveWorkbench
    ? `Interactive 3D view${getApprovedModel(modelSlug)?.standIn ? ' (stand-in body, not the real car)' : getApprovedModel(modelSlug) ? ' (our own model from published dimensions, not manufacturer CAD)' : hasMechanics(modelSlug) ? ' (our own body and mechanical parts, drawn by eye to the car\'s dimensions)' : ' (our own body drawn by eye to its dimensions, with an illustrative layout inside)'}. Drag to orbit, scroll to zoom. Parts are also listed in the parts panel.`
    : undefined;

  return (
    <div
      className={`fixed z-0 ${
        isInteractiveWorkbench ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={isApprovedCar ? { ...pushStyle, background: STUDIO_BG_HEX[studioBackdrop] } : pushStyle}
      data-studio={isApprovedCar ? studioBackdrop : undefined}
      aria-hidden={!isInteractiveWorkbench}
    >
      {webgl && (
        <StudioCanvas
          modelSlug={modelSlug}
          framing={isLanding ? 'landing' : 'workbench'}
          ariaLabel={canvasAriaLabel}
        />
      )}
      <ModelStatusOverlay interactive={isInteractiveWorkbench} />
    </div>
  );
}
