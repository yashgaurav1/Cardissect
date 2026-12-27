import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateFlakeNormalTexture(): THREE.CanvasTexture {
  if (typeof document === 'undefined') return new THREE.CanvasTexture(null as any);
  const size = 256;
  const rand = mulberry32(992911);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size * 4; i += 4) {
    img.data[i] = 128 + Math.floor((rand() - 0.5) * 22);
    img.data[i + 1] = 128 + Math.floor((rand() - 0.5) * 22);
    img.data[i + 2] = 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  return tex;
}

function generateCarbonWeaveTexture(): THREE.CanvasTexture {
  if (typeof document === 'undefined') return new THREE.CanvasTexture(null as any);
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1c1f';
  ctx.fillRect(0, 0, size, size);
  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const phase = ((x / cell) + (y / cell)) % 4;
      ctx.fillStyle = phase < 2 ? '#24262a' : '#161719';
      ctx.fillRect(x, y, cell - 1, cell - 1);
      ctx.fillStyle = phase < 2 ? '#2a2d32' : '#1b1d20';
      ctx.fillRect(x + 1, y + 1, cell - 3, Math.floor((cell - 2) / 2));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(96, 96);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function generateRotorTexture(): THREE.CanvasTexture {
  if (typeof document === 'undefined') return new THREE.CanvasTexture(null as any);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  ctx.fillStyle = '#2d2c29';
  ctx.fillRect(0, 0, size, size);
  for (let r = 36; r < 124; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? '#3a3834' : '#252421';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#11100e';
  for (let i = 0; i < 12; i++) {
    const base = (i * Math.PI * 2) / 12;
    for (let j = 0; j < 4; j++) {
      const rr = 58 + j * 16;
      const a = base + j * 0.08;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Precision Automotive PBR Material Suite — rich clearcoat, satin CFRP, brushed alloys, optical glass. */
export class MaterialLibrary {
  private static instance: MaterialLibrary;
  private flakeTexture?: THREE.CanvasTexture;
  private carbonTexture?: THREE.CanvasTexture;
  private rotorTexture?: THREE.CanvasTexture;
  private constructor() {}

  public static getInstance(): MaterialLibrary {
    if (!MaterialLibrary.instance) MaterialLibrary.instance = new MaterialLibrary();
    return MaterialLibrary.instance;
  }

  private getFlakeTexture() {
    if (!this.flakeTexture && typeof document !== 'undefined') this.flakeTexture = generateFlakeNormalTexture();
    return this.flakeTexture!;
  }

  public getCarbonTexture() {
    if (!this.carbonTexture && typeof document !== 'undefined') this.carbonTexture = generateCarbonWeaveTexture();
    return this.carbonTexture!;
  }

  private getRotorTexture() {
    if (!this.rotorTexture && typeof document !== 'undefined') this.rotorTexture = generateRotorTexture();
    return this.rotorTexture!;
  }

  public createCarPaint(colorHex = 0x8b231e, paintType: 'solid' | 'metallic' | 'pearl' = 'metallic'): THREE.MeshPhysicalMaterial {
    const isSolid = paintType === 'solid';
    const isPearl = paintType === 'pearl';
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      metalness: isSolid ? 0.0 : isPearl ? 0.36 : 0.48,
      roughness: isSolid ? 0.16 : isPearl ? 0.22 : 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: 0.048,
      reflectivity: isSolid ? 0.55 : 0.85,
      envMapIntensity: 1.22,
      normalMap: isSolid ? null : typeof document !== 'undefined' ? this.getFlakeTexture() : null,
      normalScale: new THREE.Vector2(0.022, 0.022),
      sheen: isPearl ? 0.5 : 0.0,
      sheenRoughness: isPearl ? 0.25 : 0.0,
      ...(isPearl ? { sheenColor: new THREE.Color(0xf5d996) } : {}),
    });
  }

  public createAutomotiveGlass(tintHex = 0x18212b): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(tintHex),
      transparent: true,
      opacity: 0.48,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.04,
      ior: 1.52,
      reflectivity: 0.88,
      envMapIntensity: 1.15,
      depthWrite: false,
    });
  }

  public createCarbonFiber(): THREE.MeshPhysicalMaterial {
    const tex = typeof document !== 'undefined' ? this.getCarbonTexture() : null;
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffffff),
      metalness: 0.1,
      roughness: 0.62,
      clearcoat: 0.18,
      clearcoatRoughness: 0.38,
      map: tex,
      bumpMap: tex,
      bumpScale: 0.015,
      envMapIntensity: 0.42,
    });
  }

  public createBrushedAluminum() {
    return new THREE.MeshStandardMaterial({ color: 0xd2d9e0, metalness: 0.9, roughness: 0.24, envMapIntensity: 1.25 });
  }

  public createForgedSteel() {
    return new THREE.MeshStandardMaterial({ color: 0x6e7682, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.15 });
  }

  public createBrushedCopper() {
    return new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.2 });
  }

  public createTitanium() {
    return new THREE.MeshStandardMaterial({ color: 0x9aa6b6, metalness: 0.88, roughness: 0.25, envMapIntensity: 1.2 });
  }

  public createBrushedTitanium() {
    return this.createTitanium();
  }

  public createPolishedChrome() {
    return new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.96, roughness: 0.08, envMapIntensity: 1.6 });
  }

  public createCarbonCeramicRotor(): THREE.MeshStandardMaterial {
    const tex = typeof document !== 'undefined' ? this.getRotorTexture() : null;
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.24,
      roughness: 0.62,
      map: tex,
      bumpMap: tex,
      bumpScale: 0.022,
      envMapIntensity: 0.55,
    });
  }

  public createBrakeDisc() {
    return new THREE.MeshStandardMaterial({ color: 0x828892, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.15 });
  }

  public createForgedRim(colorHex = 0x8e887f) {
    return new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.84, roughness: 0.3, envMapIntensity: 0.95 });
  }

  public createBrakeCaliper(colorHex = 0xeab308): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      metalness: 0.22,
      roughness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.1,
    });
  }

  public createTyreRubber() {
    return new THREE.MeshStandardMaterial({ color: 0x161618, metalness: 0.0, roughness: 0.92, envMapIntensity: 0.32 });
  }

  public createHeadlightEmissive(colorHex = 0xffffff, intensity = 2.0) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: intensity,
      roughness: 0.1,
      toneMapped: false,
    });
  }

  public createTaillightEmissive(intensity = 2.2) {
    return new THREE.MeshStandardMaterial({
      color: 0x880808,
      emissive: 0xff1414,
      emissiveIntensity: intensity,
      roughness: 0.12,
      toneMapped: false,
    });
  }

  public createGhostGlass(opacity = 0.15): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      color: 0xa2b0c2,
      transparent: true,
      opacity,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    });
  }

  public createSelected() {
    return new THREE.MeshStandardMaterial({
      color: 0xf2ede4,
      metalness: 0.25,
      roughness: 0.35,
      emissive: 0x4a4640,
      emissiveIntensity: 0.3,
    });
  }

  public createAlcantara(colorHex = 0x222226) {
    return new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.0, roughness: 0.94, envMapIntensity: 0.3 });
  }

  public createMetrologyWireframe() {
    return new THREE.MeshBasicMaterial({ color: 0xd4dde8, wireframe: true, transparent: true, opacity: 0.25 });
  }
}
