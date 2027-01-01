import * as THREE from 'three';
import { noise, seeded } from './ground';

function sheet(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void, colour = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** Asphalt seen close: stones set in tar. Tiles over four metres. */
export function asphaltTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rand = seeded(4242);
  const height = new Float32Array(size * size).fill(0.35);
  for (let i = 0; i < 15000; i++) {
    const [cx, cy, r, top] = [rand() * size, rand() * size, 1.2 + rand() * 2.6, 0.5 + rand() * 0.5];
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d > 1) continue;
        const at = ((y + size) % size) * size + ((x + size) % size);
        height[at] = Math.max(height[at], top * Math.sqrt(1 - d * d * 0.8));
      }
    }
  }
  const fill = (pick: (i: number, x: number, y: number) => [number, number, number]) => (ctx: CanvasRenderingContext2D) => {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const [r, g, b] = pick(i, x, y);
        img.data.set([r, g, b, 255], i * 4);
      }
    }
    ctx.putImageData(img, 0, 0);
  };
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  return {
    map: sheet(size, size, fill((i, x, y) => {
      const v = 118 + height[i] * 58 + (corner(x, y) - 0.5) * 26;
      return [v, v * 0.985, v * 0.96];
    })),
    normal: sheet(size, size, fill((_, x, y) => [128 + (at(x - 1, y) - at(x + 1, y)) * 110, 128 + (at(x, y - 1) - at(x, y + 1)) * 110, 235]), false),
  };
}

const corner = (x: number, y: number) => {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Mown grass: short strokes over uneven ground. White-based, so the mesh's own colours tint it. */
export function grassTexture(): THREE.CanvasTexture {
  const size = 512;
  return sheet(size, size, (ctx) => {
    const rand = seeded(77);
    ctx.fillStyle = 'rgb(168,168,168)';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 26000; i++) {
      const [x, y] = [rand() * size, rand() * size];
      const v = 105 + 105 * rand() + 40 * noise(x / 60, y / 60);
      ctx.strokeStyle = `rgba(${v},${v},${v * 0.86},0.55)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 5, y - 2 - rand() * 6);
      ctx.stroke();
    }
  });
}

/** Kerb blocks in two stone tones: only the car's paint is allowed a strong colour here. */
export const kerbTexture = (): THREE.CanvasTexture =>
  sheet(256, 64, (ctx) => {
    ctx.fillStyle = '#ded8ca';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#33302c';
    ctx.fillRect(128, 0, 128, 64);
    const rand = seeded(9);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(20,18,16,${0.05 + rand() * 0.16})`;
      ctx.fillRect(rand() * 256, rand() * 64, 4 + rand() * 22, 1);
    }
  });

export const startLineTexture = (): THREE.CanvasTexture =>
  sheet(512, 64, (ctx) => {
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#ece7db' : '#1b1a18';
        ctx.fillRect(x * 32, y * 32, 32, 32);
      }
    }
  });

/** One clump of leaves on a clear card; each tree is a cloud of these. */
export function leafTexture(): THREE.CanvasTexture {
  const size = 256;
  const t = sheet(size, size, (ctx) => {
    const rand = seeded(31);
    for (let i = 0; i < 620; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * size * 0.43 * (0.72 + 0.28 * Math.sin(a * 5 + 1));
      const [x, y] = [size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r];
      const v = 110 + 110 * (1 - y / size) + 35 * rand();
      ctx.fillStyle = `rgb(${v * 0.96},${v},${v * 0.8})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + rand() * 7, 2 + rand() * 3.5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Soft round smoke, and the dark pool under a car. */
export function softDot(inner: string, outer: string): THREE.CanvasTexture {
  return sheet(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function makeContactShadowTexture(): THREE.CanvasTexture {
  return sheet(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    g.addColorStop(0, 'rgba(5,5,6,0.95)');
    g.addColorStop(0.62, 'rgba(5,5,6,0.72)');
    g.addColorStop(1, 'rgba(8,8,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** Lettering for boards and the start gantry. */
export function signTexture(text: string, back: string, ink: string, w = 1024, h = 128, px = 56): THREE.CanvasTexture {
  const t = sheet(w, h, (ctx) => {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    ctx.font = `400 ${px}px "Instrument Serif", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + px * 0.05);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
