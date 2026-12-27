import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  return ctx ? [c, ctx] : null;
}

/** Procedural 2x2 twill carbon-fiber weave bump map for splitters, diffusers, valances, and wings. */
export function createCarbonBumpTexture(): THREE.CanvasTexture | null {
  const res = makeCanvas(64, 64);
  if (!res) return null;
  const [c, ctx] = res;
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, 64, 64);
  const cell = 8;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 64; x += cell) {
      const ix = x / cell;
      const iy = y / cell;
      const warp = ((ix + iy) % 4) < 2;
      const g = warp
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);
      g.addColorStop(0, '#383838');
      g.addColorStop(0.5, warp ? '#d8d8d8' : '#b8b8b8');
      g.addColorStop(1, '#383838');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural circumferential rain-channel + tread block bump map for tyres. */
export function createTyreBumpTexture(): THREE.CanvasTexture | null {
  const res = makeCanvas(128, 128);
  if (!res) return null;
  const [c, ctx] = res;
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(0, 0, 128, 128);
  // Four subtle circumferential water-evacuation grooves
  ctx.fillStyle = '#282828';
  for (const gx of [24, 48, 80, 104]) {
    ctx.fillRect(gx, 0, 5, 128);
  }
  // Angled shoulder sipes
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 3;
  for (let y = -16; y < 144; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(22, y + 7);
    ctx.moveTo(128, y);
    ctx.lineTo(106, y + 7);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural micro-fluted Fresnel prism bump map for realistic headlamp diffuser lenses. */
export function createLampBumpTexture(): THREE.CanvasTexture | null {
  const res = makeCanvas(128, 64);
  if (!res) return null;
  const [c, ctx] = res;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 64; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#d8d8d8' : '#404040';
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 12) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 2, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG so procedural surface grains look organic and identical across renders. */
function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Subtle metallic micro-flake bump map for automotive clearcoat lacquer (inspired by Khronos ClearCoatCarPaint). */
export function createClearcoatFlakeTexture(): THREE.CanvasTexture | null {
  const res = makeCanvas(128, 128);
  if (!res) return null;
  const [c, ctx] = res;
  const img = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const v = Math.round(112 + hash2D(x, y) * 32);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  return tex;
}

/** Fine horizontal brushed satin grain for grille vanes, DRL blades, and alloy brightwork. */
export function createBrushedMetalTexture(): THREE.CanvasTexture | null {
  const res = makeCanvas(128, 64);
  if (!res) return null;
  const [c, ctx] = res;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 64; y++) {
    const shade = Math.round(98 + hash2D(13, y) * 60);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 128, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  tex.needsUpdate = true;
  return tex;
}

/** Micro-bead sand-cast grain for engine blocks, cylinder heads, gearbox casings, and uprights. */
export function createCastMetalTexture(): THREE.CanvasTexture | null {
  const res = makeCanvas(128, 128);
  if (!res) return null;
  const [c, ctx] = res;
  const img = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const coarse = hash2D(x >> 1, y >> 1) * 0.55;
      const fine = hash2D(x + 71, y + 19) * 0.45;
      const v = Math.round(92 + (coarse + fine) * 72);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}
