'use client';

import { VehicleRecord } from '../types/vehicle';

export type EngineAcousticProfile = 'boxer6' | 'w16' | 'v12' | 'v10' | 'v8' | 'v16' | 'v6' | 'i6' | 'ev';
export type AcousticListeningMode = 'cockpit' | 'trackside';

export interface DopplerState {
  distanceX: number; // longitudinal position relative to microphone (meters, -150 to +150)
  radialVelocity: number; // m/s towards microphone (positive approaching, negative receding)
  dopplerMultiplier: number; // frequency ratio f / f0
  pitchShiftPct: number; // relative pitch change in percent (e.g. +31.8% or -19.4%)
  distanceTotal: number; // Euclidean distance in meters
  attenuationGain: number; // 0.0 to 1.0 (inverse-square acoustic distance model)
  stereoPan: number; // -1.0 (hard left) to +1.0 (hard right)
}

/**
 * Pure physical Doppler shift calculation based on acoustic metrology.
 * Evaluates radial velocity along vector to microphone placed lateralOffsetM off track.
 */
export function calculateDopplerShift(
  speedKMH: number,
  distanceX: number,
  lateralOffsetM: number = 6.0,
  speedOfSoundMS: number = 343.2
): DopplerState {
  const v = speedKMH / 3.6; // m/s
  const r = Math.sqrt(distanceX * distanceX + lateralOffsetM * lateralOffsetM);
  // Radial velocity towards observer: positive approaching (distanceX < 0)
  const radialVelocity = distanceX === 0 ? 0 : - (distanceX / r) * v;
  // Doppler frequency ratio: f / f0 = c / (c - vr)
  const clampedVr = Math.min(radialVelocity, speedOfSoundMS * 0.95);
  const dopplerMultiplier = speedOfSoundMS / (speedOfSoundMS - clampedVr);
  const pitchShiftPct = (dopplerMultiplier - 1.0) * 100;
  // Distance attenuation with inverse law: 1.0 at CPA (lateralOffsetM)
  const attenuationGain = Math.min(1.0, lateralOffsetM / r);
  // Stereo pan: normalized across [-40m, +40m]
  const stereoPan = distanceX === 0 ? 0 : Math.max(-0.95, Math.min(0.95, distanceX / 35));

  return {
    distanceX,
    radialVelocity,
    dopplerMultiplier,
    pitchShiftPct,
    distanceTotal: r,
    attenuationGain,
    stereoPan,
  };
}

export interface SpatialAcousticState {
  stereoPan: number; // -1.0 (left) to +1.0 (right)
  distanceGain: number; // 0.15 to 1.0 (inverse-distance model)
  distanceM: number;
}

/**
 * Calculates 3D spatial stereo panning and distance attenuation from a mechanical sound source
 * to the orbit camera position. Uses normalized camera forward and right vectors relative to datum [0, 0.4, 0].
 */
export function calculateSpatialAcoustics(
  sourcePos: [number, number, number],
  cameraPos: [number, number, number] = [0, 1.5, 4.5],
  targetPos: [number, number, number] = [0, 0.4, 0],
  referenceDistM: number = 3.5
): SpatialAcousticState {
  const dx = sourcePos[0] - cameraPos[0];
  const dy = sourcePos[1] - cameraPos[1];
  const dz = sourcePos[2] - cameraPos[2];
  const distanceM = Math.max(0.1, Math.sqrt(dx * dx + dy * dy + dz * dz));

  // Camera forward vector towards target
  const fx = targetPos[0] - cameraPos[0];
  const fy = targetPos[1] - cameraPos[1];
  const fz = targetPos[2] - cameraPos[2];
  const fLen = Math.max(0.001, Math.sqrt(fx * fx + fy * fy + fz * fz));
  const fwdX = fx / fLen;
  const fwdZ = fz / fLen;

  // Camera right vector = forward x world up (0, 1, 0)
  const rX = -fwdZ;
  const rZ = fwdX;
  const rLen = Math.max(0.001, Math.sqrt(rX * rX + rZ * rZ));
  const rightX = rX / rLen;
  const rightZ = rZ / rLen;

  // Lateral projection of source offset along camera right vector
  const lateralOffset = dx * rightX + dz * rightZ;
  const rawPan = distanceM > 0 ? lateralOffset / distanceM : 0;
  const stereoPan = Math.max(-0.95, Math.min(0.95, rawPan * 1.5));

  // Inverse distance attenuation
  const distanceGain = Math.max(0.18, Math.min(1.0, referenceDistM / distanceM));

  return {
    stereoPan: Number(stereoPan.toFixed(3)),
    distanceGain: Number(distanceGain.toFixed(3)),
    distanceM: Number(distanceM.toFixed(2)),
  };
}

export const ENGINE_PROFILES_META: Record<EngineAcousticProfile, { name: string; desc: string; cylinders: string; redline: string }> = {
  boxer6: { name: 'Flat-6 Boxer', desc: 'Even-firing opposed cylinder pulse; 9,000 RPM metallic scream', cylinders: '6 Cylinders', redline: '9,000 RPM' },
  v12: { name: '65° Naturally Aspirated V12', desc: 'Overlapping 6th order firing cadence with high-frequency acoustic overtone', cylinders: '12 Cylinders', redline: '9,500 RPM' },
  v10: { name: '72° / 90° Racing V10', desc: 'Exotic uneven harmonic pulses; pure mechanical banshee wail', cylinders: '10 Cylinders', redline: '9,250 RPM' },
  v8: { name: 'Flat-Plane / Crossplane V8', desc: 'Deep baritone exhaust pressure waves transition to barking race bark', cylinders: '8 Cylinders', redline: '8,600 RPM' },
  w16: { name: '8.0L Quad-Turbo W16', desc: 'Twin VR8 banks with quad turbocharger boost resonance; locomotive roar', cylinders: '16 Cylinders', redline: '7,100 RPM' },
  v16: { name: '8.3L Cosworth V16', desc: 'High-revving 16-cylinder crescendo with desmodromic intake pulse', cylinders: '16 Cylinders', redline: '9,000 RPM' },
  i6: { name: 'TwinPower Inline-6', desc: 'Inherent primary and secondary dynamic balance; buttery turbine howl', cylinders: '6 Cylinders', redline: '7,600 RPM' },
  v6: { name: '120° Hybrid Turbo V6', desc: 'Wide-angle turbo V6 with electric MGU-K motor boost undertone', cylinders: '6 Cylinders', redline: '8,500 RPM' },
  ev: { name: 'Multi-Motor PMSM Radial Inverter', desc: 'High-frequency switching pulse width modulation and planetary gear whine', cylinders: 'Electric E-Motors', redline: '20,000 RPM' },
};

export class EngineAcousticSynthesizer {
  private static instance: EngineAcousticSynthesizer | null = null;
  private audioCtx: AudioContext | null = null;
  private isRunning = false;
  private profileOverride: EngineAcousticProfile | null = null;
  private listeningMode: AcousticListeningMode = 'cockpit';

  // Audio Nodes
  private masterGain: GainNode | null = null;
  private flybyGain: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private analyser: AnalyserNode | null = null;
  private baseOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;

  private currentProfile: EngineAcousticProfile = 'boxer6';
  private activeFlybyAnimId: number | null = null;
  private currentFlybyState: DopplerState | null = null;
  private onFlybyProgress: ((state: DopplerState) => void) | null = null;

  private constructor() {}

  public static getInstance(): EngineAcousticSynthesizer {
    if (!EngineAcousticSynthesizer.instance) {
      EngineAcousticSynthesizer.instance = new EngineAcousticSynthesizer();
    }
    return EngineAcousticSynthesizer.instance;
  }

  public setListeningMode(mode: AcousticListeningMode): void {
    this.listeningMode = mode;
    if (mode === 'cockpit') {
      this.cancelFlyby();
      if (this.panner && this.audioCtx) {
        this.panner.pan.setTargetAtTime(0, this.audioCtx.currentTime, 0.05);
      }
      if (this.flybyGain && this.audioCtx) {
        this.flybyGain.gain.setTargetAtTime(1.0, this.audioCtx.currentTime, 0.05);
      }
    }
  }

  public getListeningMode(): AcousticListeningMode {
    return this.listeningMode;
  }

  public getCurrentFlybyState(): DopplerState | null {
    return this.currentFlybyState;
  }

  public setProfileOverride(profile: EngineAcousticProfile | null): void {
    this.profileOverride = profile;
    if (this.isRunning && this.audioCtx && profile) {
      this.reconfigureProfile(profile);
    }
  }

  public getProfileOverride(): EngineAcousticProfile | null {
    return this.profileOverride;
  }

  public getEffectiveProfile(vehicle: VehicleRecord | null): EngineAcousticProfile {
    if (this.profileOverride) return this.profileOverride;
    return this.detectProfile(vehicle);
  }

  public reconfigureProfile(profile: EngineAcousticProfile): void {
    if (!this.isRunning || !this.audioCtx) return;
    this.currentProfile = profile;
    const t = this.audioCtx.currentTime;
    if (this.baseOsc && this.harmonicOsc) {
      if (profile === 'ev') {
        this.baseOsc.type = 'sine';
        this.harmonicOsc.type = 'triangle';
        if (this.subOsc) {
          this.subOsc.frequency.setTargetAtTime(10, t, 0.05);
        }
      } else {
        this.baseOsc.type = profile === 'v12' || profile === 'v16' ? 'sawtooth' : 'triangle';
        this.harmonicOsc.type = 'sawtooth';
      }
    }
  }

  public detectProfile(vehicle: VehicleRecord | null): EngineAcousticProfile {
    if (!vehicle) return 'boxer6';
    if (!vehicle.engine && vehicle.electricDrive) return 'ev';

    const arch = vehicle.engine?.architecture.toLowerCase() || '';
    if (arch.includes('flat-6') || arch.includes('boxer')) return 'boxer6';
    if (arch.includes('w16')) return 'w16';
    if (arch.includes('v16')) return 'v16';
    if (arch.includes('v12')) return 'v12';
    if (arch.includes('v10')) return 'v10';
    if (arch.includes('v8')) return 'v8';
    if (arch.includes('v6')) return 'v6';
    if (arch.includes('i6') || arch.includes('slant-6')) return 'i6';
    return 'v8';
  }

  public start(vehicle: VehicleRecord | null): void {
    if (this.isRunning && this.audioCtx && this.audioCtx.state === 'running') return;

    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return;

      this.audioCtx = new AudioCtxClass();
      this.currentProfile = this.getEffectiveProfile(vehicle);

      // Analyser Node for Real-Time Acoustic FFT Spectrum Analysis
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.8;

      // Master Gain with soft-in ramp
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.setValueAtTime(0.001, this.audioCtx.currentTime);
      this.masterGain.gain.exponentialRampToValueAtTime(0.12, this.audioCtx.currentTime + 0.1);

      // Flyby dynamic distance attenuation gain node
      this.flybyGain = this.audioCtx.createGain();
      this.flybyGain.gain.setValueAtTime(1.0, this.audioCtx.currentTime);

      // Spatial Stereo Panner Node for Left/Right trackside Doppler flyby sweeps
      if (typeof this.audioCtx.createStereoPanner === 'function') {
        this.panner = this.audioCtx.createStereoPanner();
        this.panner.pan.setValueAtTime(0, this.audioCtx.currentTime);
        this.masterGain.connect(this.flybyGain);
        this.flybyGain.connect(this.panner);
        this.panner.connect(this.analyser);
      } else {
        this.masterGain.connect(this.flybyGain);
        this.flybyGain.connect(this.analyser);
      }
      this.analyser.connect(this.audioCtx.destination);

      // Low-pass Filter simulating intake & exhaust muffler resonance
      this.filter = this.audioCtx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.setValueAtTime(800, this.audioCtx.currentTime);
      this.filter.Q.setValueAtTime(2.5, this.audioCtx.currentTime);
      this.filter.connect(this.masterGain);

      if (this.currentProfile === 'ev') {
        // EV Multi-Motor Inverter & Gear Whine
        this.baseOsc = this.audioCtx.createOscillator();
        this.baseOsc.type = 'sine';
        this.baseOsc.frequency.setValueAtTime(400, this.audioCtx.currentTime);
        this.baseOsc.connect(this.filter);
        this.baseOsc.start();

        this.harmonicOsc = this.audioCtx.createOscillator();
        this.harmonicOsc.type = 'triangle';
        this.harmonicOsc.frequency.setValueAtTime(1200, this.audioCtx.currentTime);
        this.harmonicOsc.connect(this.filter);
        this.harmonicOsc.start();
      } else {
        // Internal Combustion Engine (ICE / Hybrid)
        this.baseOsc = this.audioCtx.createOscillator();
        this.baseOsc.type = this.currentProfile === 'v12' || this.currentProfile === 'v16' ? 'sawtooth' : 'triangle';
        this.baseOsc.frequency.setValueAtTime(60, this.audioCtx.currentTime);
        this.baseOsc.connect(this.filter);
        this.baseOsc.start();

        // Sub-harmonic fundamental for low-end exhaust rumble
        this.subOsc = this.audioCtx.createOscillator();
        this.subOsc.type = 'sine';
        this.subOsc.frequency.setValueAtTime(30, this.audioCtx.currentTime);
        this.subOsc.connect(this.filter);
        this.subOsc.start();

        // Valve-train / Induction secondary harmonic
        this.harmonicOsc = this.audioCtx.createOscillator();
        this.harmonicOsc.type = 'sawtooth';
        this.harmonicOsc.frequency.setValueAtTime(120, this.audioCtx.currentTime);
        this.harmonicOsc.connect(this.filter);
        this.harmonicOsc.start();

        // Turbocharger Spool Whistle
        this.turboOsc = this.audioCtx.createOscillator();
        this.turboOsc.type = 'sine';
        this.turboOsc.frequency.setValueAtTime(1200, this.audioCtx.currentTime);

        this.turboGain = this.audioCtx.createGain();
        this.turboGain.gain.setValueAtTime(0.001, this.audioCtx.currentTime);

        this.turboOsc.connect(this.turboGain);
        this.turboGain.connect(this.masterGain);
        this.turboOsc.start();
      }

      this.isRunning = true;
    } catch (e) {
      console.warn('EngineAcousticSynthesizer init failed:', e);
    }
  }

  public update(
    rpm: number,
    speedKMH: number,
    boostBar: number,
    accelG: number,
    vehicle: VehicleRecord | null,
    dopplerFactor: number = 1.0
  ): void {
    if (!this.isRunning || !this.audioCtx || this.audioCtx.state !== 'running') return;

    const t = this.audioCtx.currentTime;
    const profile = this.getEffectiveProfile(vehicle);
    this.currentProfile = profile;

    // Apply Doppler pitch multiplier
    const effectiveDoppler = this.currentFlybyState ? this.currentFlybyState.dopplerMultiplier : dopplerFactor;

    if (profile === 'ev') {
      // Inverter pitch tied to wheel speed & Doppler factor
      const inverterFreq = (300 + (speedKMH / 400) * 2800) * effectiveDoppler;
      const gearFreq = (800 + (speedKMH / 400) * 4500) * effectiveDoppler;
      this.baseOsc?.frequency.setTargetAtTime(inverterFreq, t, 0.05);
      this.harmonicOsc?.frequency.setTargetAtTime(gearFreq, t, 0.05);

      const filterCutoff = Math.min(12000, (1200 + (speedKMH / 400) * 5000) * effectiveDoppler);
      this.filter?.frequency.setTargetAtTime(filterCutoff, t, 0.06);
      return;
    }

    // ICE Pulse multiplier based on cylinder count
    let pulsesPerRev = 3; // Default Boxer-6
    if (profile === 'w16' || profile === 'v16') pulsesPerRev = 8;
    else if (profile === 'v12') pulsesPerRev = 6;
    else if (profile === 'v10') pulsesPerRev = 5;
    else if (profile === 'v8') pulsesPerRev = 4;
    else if (profile === 'v6' || profile === 'i6') pulsesPerRev = 3;

    // Combustion fundamental frequency scaled by physical Doppler factor
    const rawFundamental = Math.max(25, (rpm * pulsesPerRev) / 60);
    const fundamentalFreq = rawFundamental * effectiveDoppler;

    this.baseOsc?.frequency.setTargetAtTime(fundamentalFreq, t, 0.04);
    this.subOsc?.frequency.setTargetAtTime(fundamentalFreq * 0.5, t, 0.04);

    // High-RPM acoustic overtone scream for racing V12s / high-output GTs
    const overtoneMult = (profile === 'v12' || profile === 'v10') && rpm > 6500 ? 3.0 : 2.0;
    this.harmonicOsc?.frequency.setTargetAtTime(fundamentalFreq * overtoneMult, t, 0.04);

    // Filter opens with RPM and throttle acceleration (accelG)
    const throttleMod = Math.max(0, accelG * 600);
    const filterFreq = Math.min(9500, (450 + (rpm / 9000) * 3200 + throttleMod) * effectiveDoppler);
    this.filter?.frequency.setTargetAtTime(filterFreq, t, 0.05);

    // Turbocharger whistle volume & pitch based on boost
    if (this.turboOsc && this.turboGain) {
      if (boostBar > 0.1) {
        const turboPitch = (1200 + (boostBar / 2.5) * 3200) * effectiveDoppler;
        const turboVol = Math.min(0.04, (boostBar / 2.5) * 0.04);
        this.turboOsc.frequency.setTargetAtTime(turboPitch, t, 0.08);
        this.turboGain.gain.setTargetAtTime(turboVol, t, 0.08);
      } else {
        this.turboGain.gain.setTargetAtTime(0.0001, t, 0.1);
      }
    }
  }

  /**
   * Executes a high-speed trackside Doppler flyby simulation passing the metrology microphone.
   * Modulates spatial stereo pan, radial velocity Doppler frequency shift, and distance attenuation gain.
   */
  public triggerFlyby(
    speedKMH: number = 295,
    vehicle: VehicleRecord | null = null,
    onProgress?: (state: DopplerState) => void,
    onComplete?: () => void
  ): void {
    if (!this.isRunning || !this.audioCtx) {
      this.start(vehicle);
    }
    this.cancelFlyby();
    this.setListeningMode('trackside');

    const totalDurationSec = 3.0; // 3 seconds pass
    const tCPA = 1.4; // Closest point of approach at t = 1.4s
    const vMS = speedKMH / 3.6; // e.g. 295 km/h = 81.9 m/s
    const startTime = performance.now();

    const flybyLoop = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      if (elapsedSec >= totalDurationSec) {
        this.currentFlybyState = null;
        if (this.flybyGain && this.audioCtx) {
          this.flybyGain.gain.setTargetAtTime(1.0, this.audioCtx.currentTime, 0.1);
        }
        if (this.panner && this.audioCtx) {
          this.panner.pan.setTargetAtTime(0, this.audioCtx.currentTime, 0.1);
        }
        if (onComplete) onComplete();
        return;
      }

      // Longitudinal distance x(t): negative approaching, 0 at CPA, positive receding
      const distanceX = (elapsedSec - tCPA) * vMS;
      const state = calculateDopplerShift(speedKMH, distanceX, 6.0);
      this.currentFlybyState = state;

      // Update Web Audio nodes
      if (this.audioCtx) {
        const audioTime = this.audioCtx.currentTime;
        if (this.panner) {
          this.panner.pan.setTargetAtTime(state.stereoPan, audioTime, 0.03);
        }
        if (this.flybyGain) {
          // Attenuation gain with distance swell
          const targetVol = Math.max(0.08, state.attenuationGain);
          this.flybyGain.gain.setTargetAtTime(targetVol, audioTime, 0.03);
        }
      }

      // Rev engine at peak power RPM during the high-speed flyby
      const flybyRPM = 8400;
      this.update(flybyRPM, speedKMH, 1.4, 0.9, vehicle, state.dopplerMultiplier);

      if (onProgress) {
        onProgress(state);
      }

      this.activeFlybyAnimId = requestAnimationFrame(flybyLoop);
    };

    this.activeFlybyAnimId = requestAnimationFrame(flybyLoop);
  }

  public cancelFlyby(): void {
    if (this.activeFlybyAnimId !== null) {
      cancelAnimationFrame(this.activeFlybyAnimId);
      this.activeFlybyAnimId = null;
    }
    this.currentFlybyState = null;
    if (this.flybyGain && this.audioCtx) {
      this.flybyGain.gain.setValueAtTime(1.0, this.audioCtx.currentTime);
    }
    if (this.panner && this.audioCtx) {
      this.panner.pan.setValueAtTime(0, this.audioCtx.currentTime);
    }
  }

  public stop(): void {
    this.cancelFlyby();
    if (!this.isRunning || !this.audioCtx) return;

    try {
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, this.audioCtx.currentTime + 0.08);
      }
      setTimeout(() => {
        this.baseOsc?.stop();
        this.subOsc?.stop();
        this.harmonicOsc?.stop();
        this.turboOsc?.stop();
        this.audioCtx?.close();
        this.audioCtx = null;
        this.isRunning = false;
      }, 100);
    } catch (e) {
      this.isRunning = false;
    }
  }

  public getByteFrequencyData(array: Uint8Array): void {
    if (this.analyser && this.isRunning) {
      this.analyser.getByteFrequencyData(array as any);
    } else {
      array.fill(0);
    }
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  /**
   * Helper to ensure AudioContext is active for kinematic SFX
   */
  private getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.audioCtx) {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtxClass) return null;
        this.audioCtx = new AudioCtxClass();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /**
   * Generates a short procedural white noise buffer for realistic mechanical transients
   */
  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Current 3D Orbit Camera Position in Metrology Space [X, Y, Z]
   */
  private cameraPosition: [number, number, number] = [0, 1.5, 4.5];

  public setSpatialCameraPosition(x: number, y: number, z: number): void {
    this.cameraPosition[0] = x;
    this.cameraPosition[1] = y;
    this.cameraPosition[2] = z;
  }

  public getSpatialCameraPosition(): [number, number, number] {
    return [this.cameraPosition[0], this.cameraPosition[1], this.cameraPosition[2]];
  }

  /**
   * Routes a synthesized mechanical sound effect through an authentic 3D spatial panner & distance gain node.
   */
  private createSpatialChannel(ctx: AudioContext, sourcePos: [number, number, number]): AudioNode {
    try {
      const spatial = calculateSpatialAcoustics(sourcePos, this.cameraPosition);
      if (typeof ctx.createStereoPanner === 'function') {
        const panNode = ctx.createStereoPanner();
        panNode.pan.setValueAtTime(spatial.stereoPan, ctx.currentTime);
        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(spatial.distanceGain, ctx.currentTime);
        panNode.connect(gainNode);
        gainNode.connect(ctx.destination);
        return panNode;
      } else {
        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(spatial.distanceGain, ctx.currentTime);
        gainNode.connect(ctx.destination);
        return gainNode;
      }
    } catch (e) {
      return ctx.destination;
    }
  }

  /**
   * Procedural German Coachbuilt Door Latch & Soft-Close Closure Thunk SFX
   * Spatially located at physical hinge datum: Left [-0.84, 0.65, -0.45], Right [+0.84, 0.65, -0.45]
   */
  public playDoorLatchSound(
    isOpening: boolean,
    side: 'left' | 'right' | 'both' = 'both',
    customPos?: [number, number, number]
  ): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sourcePos: [number, number, number] =
      customPos ||
      (side === 'left'
        ? [-0.84, 0.65, -0.45]
        : side === 'right'
        ? [0.84, 0.65, -0.45]
        : [0.0, 0.65, -0.45]);

    const outputNode = this.createSpatialChannel(ctx, sourcePos);

    try {
      if (isOpening) {
        // Metallic handle latch click
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'sine';
        clickOsc.frequency.setValueAtTime(1800, t);
        clickOsc.frequency.exponentialRampToValueAtTime(700, t + 0.045);
        clickGain.gain.setValueAtTime(0.25, t);
        clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        clickOsc.connect(clickGain);
        clickGain.connect(outputNode);
        clickOsc.start(t);
        clickOsc.stop(t + 0.05);

        // Soft rubber seal decompression whoosh
        const noise = ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(ctx, 0.22);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(750, t);
        filter.frequency.linearRampToValueAtTime(250, t + 0.22);
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.12, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(outputNode);
        noise.start(t);
      } else {
        // Door Close: Initial striker click
        const strikerOsc = ctx.createOscillator();
        const strikerGain = ctx.createGain();
        strikerOsc.type = 'triangle';
        strikerOsc.frequency.setValueAtTime(1350, t);
        strikerOsc.frequency.exponentialRampToValueAtTime(500, t + 0.035);
        strikerGain.gain.setValueAtTime(0.3, t);
        strikerGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        strikerOsc.connect(strikerGain);
        strikerGain.connect(outputNode);
        strikerOsc.start(t);
        strikerOsc.stop(t + 0.04);

        // Coachbuilt Vault Thunk: 62Hz sub-bass resonant punch
        const thunkOsc = ctx.createOscillator();
        const thunkGain = ctx.createGain();
        thunkOsc.type = 'sine';
        thunkOsc.frequency.setValueAtTime(64, t + 0.015);
        thunkOsc.frequency.exponentialRampToValueAtTime(36, t + 0.24);
        thunkGain.gain.setValueAtTime(0.42, t + 0.015);
        thunkGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        thunkOsc.connect(thunkGain);
        thunkGain.connect(outputNode);
        thunkOsc.start(t + 0.015);
        thunkOsc.stop(t + 0.25);

        // Body cavity acoustic resonance
        const bodyNoise = ctx.createBufferSource();
        bodyNoise.buffer = this.createNoiseBuffer(ctx, 0.2);
        const bodyFilter = ctx.createBiquadFilter();
        bodyFilter.type = 'lowpass';
        bodyFilter.frequency.setValueAtTime(130, t + 0.015);
        const bodyGain = ctx.createGain();
        bodyGain.gain.setValueAtTime(0.24, t + 0.015);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        bodyNoise.connect(bodyFilter);
        bodyFilter.connect(bodyGain);
        bodyGain.connect(outputNode);
        bodyNoise.start(t + 0.015);
      }
    } catch (e) {
      // AudioContext safe fallback
    }
  }

  /**
   * Front Bonnet / Frunk Release Cable Ping & Gas Strut Hiss SFX
   * Spatially located at front latch datum: [0.0, 0.76, -1.45]
   */
  public playBonnetReleaseSound(isOpening: boolean, customPos?: [number, number, number]): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sourcePos = customPos || ([0.0, 0.76, -1.45] as [number, number, number]);
    const outputNode = this.createSpatialChannel(ctx, sourcePos);

    try {
      // Interior release handle ping
      const pingOsc = ctx.createOscillator();
      const pingGain = ctx.createGain();
      pingOsc.type = 'triangle';
      pingOsc.frequency.setValueAtTime(1450, t);
      pingOsc.frequency.exponentialRampToValueAtTime(750, t + 0.06);
      pingGain.gain.setValueAtTime(0.28, t);
      pingGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      pingOsc.connect(pingGain);
      pingGain.connect(outputNode);
      pingOsc.start(t);
      pingOsc.stop(t + 0.065);

      if (isOpening) {
        // Dual gas strut elevation hiss
        const strutNoise = ctx.createBufferSource();
        strutNoise.buffer = this.createNoiseBuffer(ctx, 0.32);
        const strutFilter = ctx.createBiquadFilter();
        strutFilter.type = 'bandpass';
        strutFilter.frequency.setValueAtTime(1350, t + 0.04);
        strutFilter.Q.setValueAtTime(2.2, t + 0.04);
        const strutGain = ctx.createGain();
        strutGain.gain.setValueAtTime(0.16, t + 0.04);
        strutGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        strutNoise.connect(strutFilter);
        strutFilter.connect(strutGain);
        strutGain.connect(outputNode);
        strutNoise.start(t + 0.04);
      }
    } catch (e) {}
  }

  /**
   * Rear Engine Bay Decklid Release & Carbon Strut SFX
   * Spatially located at rear engine decklid datum: [0.0, 0.95, 1.25]
   */
  public playEngineDecklidSound(isOpening: boolean, customPos?: [number, number, number]): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sourcePos = customPos || ([0.0, 0.95, 1.25] as [number, number, number]);
    const outputNode = this.createSpatialChannel(ctx, sourcePos);

    try {
      const snapOsc = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snapOsc.type = 'sine';
      snapOsc.frequency.setValueAtTime(950, t);
      snapOsc.frequency.exponentialRampToValueAtTime(420, t + 0.05);
      snapGain.gain.setValueAtTime(0.3, t);
      snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      snapOsc.connect(snapGain);
      snapGain.connect(outputNode);
      snapOsc.start(t);
      snapOsc.stop(t + 0.055);

      if (isOpening) {
        const carbonNoise = ctx.createBufferSource();
        carbonNoise.buffer = this.createNoiseBuffer(ctx, 0.28);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(620, t + 0.03);
        filter.Q.setValueAtTime(2.5, t + 0.03);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        carbonNoise.connect(filter);
        filter.connect(gain);
        gain.connect(outputNode);
        carbonNoise.start(t + 0.03);
      }
    } catch (e) {}
  }

  /**
   * Active Aero Rear Wing Electric Stepper Servo Whine & Lock Click SFX
   * Spatially located at wing actuator datum: [0.0, 1.35, 2.05]
   */
  public playWingServoSound(customPos?: [number, number, number]): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sourcePos = customPos || ([0.0, 1.35, 2.05] as [number, number, number]);
    const outputNode = this.createSpatialChannel(ctx, sourcePos);

    try {
      // Primary motor frequency sweep
      const servoOsc1 = ctx.createOscillator();
      const servoGain1 = ctx.createGain();
      servoOsc1.type = 'sine';
      servoOsc1.frequency.setValueAtTime(860, t);
      servoOsc1.frequency.exponentialRampToValueAtTime(680, t + 0.3);
      servoGain1.gain.setValueAtTime(0.16, t);
      servoGain1.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      servoOsc1.connect(servoGain1);
      servoGain1.connect(outputNode);
      servoOsc1.start(t);
      servoOsc1.stop(t + 0.31);

      // Secondary harmonic shimmer
      const servoOsc2 = ctx.createOscillator();
      const servoGain2 = ctx.createGain();
      servoOsc2.type = 'triangle';
      servoOsc2.frequency.setValueAtTime(1720, t);
      servoOsc2.frequency.exponentialRampToValueAtTime(1360, t + 0.3);
      servoGain2.gain.setValueAtTime(0.07, t);
      servoGain2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      servoOsc2.connect(servoGain2);
      servoGain2.connect(outputNode);
      servoOsc2.start(t);
      servoOsc2.stop(t + 0.31);

      // Hydraulic / Stepper locking detent click
      const lockOsc = ctx.createOscillator();
      const lockGain = ctx.createGain();
      lockOsc.type = 'sine';
      lockOsc.frequency.setValueAtTime(1150, t + 0.29);
      lockOsc.frequency.exponentialRampToValueAtTime(450, t + 0.33);
      lockGain.gain.setValueAtTime(0.22, t + 0.29);
      lockGain.gain.exponentialRampToValueAtTime(0.001, t + 0.33);
      lockOsc.connect(lockGain);
      lockGain.connect(outputNode);
      lockOsc.start(t + 0.29);
      lockOsc.stop(t + 0.34);
    } catch (e) {}
  }

  /**
   * Hydraulic Suspension Pump Buzz & Pneumatic Relief Valve Exhaust SFX
   * Spatially located at front axle hydraulic pump datum: [0.0, 0.35, -1.22]
   */
  public playHydraulicLiftSound(mode: 'lift' | 'track' | 'normal', customPos?: [number, number, number]): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sourcePos = customPos || ([0.0, 0.35, -1.22] as [number, number, number]);
    const outputNode = this.createSpatialChannel(ctx, sourcePos);

    try {
      if (mode === 'lift') {
        // High-pressure 12V hydraulic pump motor hum
        const pumpOsc = ctx.createOscillator();
        const pumpGain = ctx.createGain();
        pumpOsc.type = 'sawtooth';
        pumpOsc.frequency.setValueAtTime(124, t);
        pumpOsc.frequency.linearRampToValueAtTime(138, t + 0.45);
        const pumpFilter = ctx.createBiquadFilter();
        pumpFilter.type = 'lowpass';
        pumpFilter.frequency.setValueAtTime(420, t);
        pumpGain.gain.setValueAtTime(0.22, t);
        pumpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        pumpOsc.connect(pumpFilter);
        pumpFilter.connect(pumpGain);
        pumpGain.connect(outputNode);
        pumpOsc.start(t);
        pumpOsc.stop(t + 0.46);

        // Sub pump rumble
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(62, t);
        subGain.gain.setValueAtTime(0.2, t);
        subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        subOsc.connect(subGain);
        subGain.connect(outputNode);
        subOsc.start(t);
        subOsc.stop(t + 0.46);
      } else {
        // Solenoid release valve click + pneumatic air exhaust hiss
        const valveOsc = ctx.createOscillator();
        const valveGain = ctx.createGain();
        valveOsc.type = 'sine';
        valveOsc.frequency.setValueAtTime(880, t);
        valveOsc.frequency.exponentialRampToValueAtTime(320, t + 0.03);
        valveGain.gain.setValueAtTime(0.22, t);
        valveGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
        valveOsc.connect(valveGain);
        valveGain.connect(outputNode);
        valveOsc.start(t);
        valveOsc.stop(t + 0.035);

        // High-pressure air relief "psssht"
        const airNoise = ctx.createBufferSource();
        airNoise.buffer = this.createNoiseBuffer(ctx, 0.28);
        const airFilter = ctx.createBiquadFilter();
        airFilter.type = 'bandpass';
        airFilter.frequency.setValueAtTime(2400, t + 0.015);
        airFilter.Q.setValueAtTime(1.8, t + 0.015);
        const airGain = ctx.createGain();
        airGain.gain.setValueAtTime(0.2, t + 0.015);
        airGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        airNoise.connect(airFilter);
        airFilter.connect(airGain);
        airGain.connect(outputNode);
        airNoise.start(t + 0.015);
      }
    } catch (e) {}
  }
}
