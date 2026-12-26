/** Browser capability checks shared by the 3D view. Safe to call during SSR (returns defaults). */
import { useEffect, useState } from 'react';

let reducedMotionListenerInitialized = false;
let currentReducedMotion = false;

function initReducedMotionListener() {
  if (reducedMotionListenerInitialized || typeof window === 'undefined') return;
  reducedMotionListenerInitialized = true;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  currentReducedMotion = mq.matches;
  mq.addEventListener('change', (e) => {
    currentReducedMotion = e.matches;
  });
}

/** Synchronous check for reduced motion setting, subscribed to OS setting changes (U9). */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  initReducedMotionListener();
  return currentReducedMotion;
}

/** React hook subscribing dynamically to prefers-reduced-motion media query changes (U9). */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return reduced;
}

let webglCache: boolean | null = null;
export function hasWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  if (webglCache !== null) return webglCache;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    webglCache = !!gl;
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    webglCache = false;
  }
  return webglCache;
}
