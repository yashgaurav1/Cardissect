import * as THREE from 'three';
import type { CockpitStyle } from './cockpitStyle';
import type { Finish } from './cabinSurfaces';

function picture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void, repeat: number, colour = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat); // the cabin's texture coordinates are metres
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Repeatable random numbers, so a cabin looks the same each time. */
function seeded(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Small irregular cells, like grained hide. */
function grain(ctx: CanvasRenderingContext2D, n: number) {
  const rnd = seeded(7);
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(0, 0, n, n);
  const step = n / 26;
  for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
    const [x, y, r] = [(i + 0.5 + (rnd() - 0.5) * 0.7) * step, (j + 0.5 + (rnd() - 0.5) * 0.7) * step, step * (0.42 + rnd() * 0.22)];
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      if (x + ox < -step || x + ox > n + step || y + oy < -step || y + oy > n + step) continue;
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, 'rgba(190,190,190,0.95)');
      g.addColorStop(0.7, 'rgba(160,160,160,0.8)');
      g.addColorStop(1, 'rgba(90,90,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Fine short pile of suede. */
function nap(ctx: CanvasRenderingContext2D, n: number) {
  const rnd = seeded(31);
  const img = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = 110 + rnd() * 60; img.data.set([v, v, v, 255], i * 4); }
  ctx.putImageData(img, 0, 0);
}

/** Long wavy grain of an open-pore veneer. */
function veneer(ctx: CanvasRenderingContext2D, n: number) {
  const rnd = seeded(11);
  ctx.fillStyle = '#4b2f1d';
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 150; i++) {
    const y = rnd() * n;
    const [a, p] = [2 + rnd() * 5, rnd() * 6];
    ctx.strokeStyle = rnd() < 0.55 ? `rgba(24,13,7,${0.15 + rnd() * 0.4})` : `rgba(128,84,50,${0.12 + rnd() * 0.25})`;
    ctx.lineWidth = 0.6 + rnd() * 2;
    for (const oy of [-n, 0, n]) {
      ctx.beginPath();
      for (let x = 0; x <= n; x += 8) ctx.lineTo(x, y + oy + Math.sin((x / n) * Math.PI * 2 + p) * a + Math.sin((x / n) * Math.PI * 4 + p * 2) * a * 0.4);
      ctx.stroke();
    }
  }
}

/** Two-by-two twill. */
function weave(ctx: CanvasRenderingContext2D, n: number) {
  const k = n / 8;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const warp = (i + j) % 4 < 2;
    const g = warp ? ctx.createLinearGradient(i * k, 0, (i + 1) * k, 0) : ctx.createLinearGradient(0, j * k, 0, (j + 1) * k);
    const [edge, mid] = warp ? ['#131314', '#2e2e30'] : ['#0c0c0d', '#1b1b1d'];
    g.addColorStop(0, edge);
    g.addColorStop(0.5, mid);
    g.addColorStop(1, edge);
    ctx.fillStyle = g;
    ctx.fillRect(i * k, j * k, k, k);
  }
}

export interface CabinMaterials { by: Record<Finish, THREE.Material>; /** The same covering, lit up for a picked part. */ lit: (finish: Finish) => THREE.Material; dispose: () => void }

/** The coverings of one cabin. A little of each colour glows, standing in for light that bounces around a closed cabin. */
export function createCabinMaterials(style: CockpitStyle, paint: THREE.Color, lift = 0.3): CabinMaterials {
  const suede = style.upper === '#232221';
  const hide = picture(256, grain, 22);
  const pile = picture(128, nap, 20);
  const extra: THREE.Texture[] = [hide, pile];
  const soft = (color: string, cloth = false, rough = 0.62) => new THREE.MeshStandardMaterial({
    color, roughness: cloth ? 0.96 : rough, bumpMap: cloth ? pile : hide, bumpScale: cloth ? 0.5 : 0.9, emissive: color, emissiveIntensity: lift, side: THREE.DoubleSide,
  });
  const look = (texture: THREE.Texture | null, color: THREE.ColorRepresentation, more: THREE.MeshPhysicalMaterialParameters) => {
    if (texture) extra.push(texture);
    return new THREE.MeshPhysicalMaterial({ map: texture, color, side: THREE.DoubleSide, ...more });
  };
  const trims: Record<CockpitStyle['trim'], () => THREE.Material> = {
    carbon: () => look(picture(128, weave, 62, true), '#ffffff', { roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12 }),
    wood: () => look(picture(512, veneer, 4.2, true), '#ffffff', { roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.25, emissive: '#2a180d', emissiveIntensity: lift }),
    metal: () => look(null, '#85827c', { roughness: 0.38, metalness: 0.92 }),
    gloss: () => look(null, '#0d0d0e', { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    paint: () => look(null, paint, { roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 }),
  };
  const by: Record<Finish, THREE.Material> = {
    upper: soft(style.upper, suede, 0.72),
    lower: soft(style.lower),
    hide: soft(style.hide, suede, 0.56),
    accent: soft(style.accent, suede, 0.6),
    trim: trims[style.trim](),
    metal: new THREE.MeshStandardMaterial({ color: '#a5a29b', roughness: 0.3, metalness: 0.95, side: THREE.DoubleSide }),
    carpet: soft('#' + new THREE.Color(style.lower).multiplyScalar(0.45).getHexString(), true),
    rim: soft(style.wheel === 'grand' || style.wheel === 'vintage' ? style.upper : '#1d1b1a', suede, 0.6),
    dark: new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.7, side: THREE.DoubleSide }),
    gloss: new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
    stitch: new THREE.MeshStandardMaterial({ color: style.stitch, roughness: 0.8, emissive: style.stitch, emissiveIntensity: lift * 0.6 }),
  };
  const bright = new Map<Finish, THREE.Material>();
  const lit = (finish: Finish) => {
    let m = bright.get(finish) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = (by[finish] as THREE.MeshStandardMaterial).clone();
      m.emissive = new THREE.Color('#a8763a');
      m.emissiveIntensity = 0.2;
      bright.set(finish, m);
    }
    return m;
  };
  return { by, lit, dispose: () => { extra.forEach((t) => t.dispose()); Object.values(by).forEach((m) => m.dispose()); bright.forEach((m) => m.dispose()); } };
}
