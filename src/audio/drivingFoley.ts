import type { SurfaceKind } from '../driving/vehicleDynamics';

/**
 * Multi-Bus Procedural Driving Foley & Surface Audio Engine (Synthesized Web Audio):
 * Separate wind, tyre squeal, kerb rumble, grass/gravel scrub, gear-shift transients,
 * collision impacts, and cockpit acoustic enclosure filtering behind a dynamics compressor.
 */
export class DrivingFoleyEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private cabinFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private tyreGain: GainNode | null = null;
  private tyreFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private kerbGain: GainNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private kerbOsc: OscillatorNode | null = null;
  private started = false;

  public start(volume = 0.6): void {
    if (this.started || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-10, ctx.currentTime);
    comp.ratio.setValueAtTime(6, ctx.currentTime);
    comp.connect(ctx.destination);
    this.compressor = comp;

    const cabin = ctx.createBiquadFilter();
    cabin.type = 'lowpass';
    cabin.frequency.setValueAtTime(7500, ctx.currentTime);
    cabin.connect(comp);
    this.cabinFilter = cabin;

    const master = ctx.createGain();
    master.gain.setValueAtTime(volume, ctx.currentTime);
    master.connect(cabin);
    this.masterGain = master;

    // Shared 2-second white-noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(420, ctx.currentTime);
    windFilter.Q.setValueAtTime(0.7, ctx.currentTime);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0, ctx.currentTime);
    src.connect(windFilter).connect(windGain).connect(master);

    const tyreFilter = ctx.createBiquadFilter();
    tyreFilter.type = 'bandpass';
    tyreFilter.frequency.setValueAtTime(1250, ctx.currentTime);
    tyreFilter.Q.setValueAtTime(3.2, ctx.currentTime);
    const tyreGain = ctx.createGain();
    tyreGain.gain.setValueAtTime(0, ctx.currentTime);
    src.connect(tyreFilter).connect(tyreGain).connect(master);

    const surfaceFilter = ctx.createBiquadFilter();
    surfaceFilter.type = 'bandpass';
    surfaceFilter.frequency.setValueAtTime(620, ctx.currentTime);
    surfaceFilter.Q.setValueAtTime(0.9, ctx.currentTime);
    const surfaceGain = ctx.createGain();
    surfaceGain.gain.setValueAtTime(0, ctx.currentTime);
    src.connect(surfaceFilter).connect(surfaceGain).connect(master);

    // Kerb rumble oscillator (low thump modulated by speed)
    const kerbOsc = ctx.createOscillator();
    kerbOsc.type = 'triangle';
    kerbOsc.frequency.setValueAtTime(32, ctx.currentTime);
    const kerbGain = ctx.createGain();
    kerbGain.gain.setValueAtTime(0, ctx.currentTime);
    kerbOsc.connect(kerbGain).connect(master);
    kerbOsc.start();

    src.start();
    this.noiseNode = src;
    this.kerbOsc = kerbOsc;
    this.windFilter = windFilter;
    this.windGain = windGain;
    this.tyreFilter = tyreFilter;
    this.tyreGain = tyreGain;
    this.surfaceFilter = surfaceFilter;
    this.surfaceGain = surfaceGain;
    this.kerbGain = kerbGain;
    this.started = true;
  }

  public playIgnitionCrank(isElectric: boolean): void {
    if (!this.ctx || !this.masterGain || isElectric) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    osc.frequency.linearRampToValueAtTime(102, t + 0.42);
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.55);
  }

  public playGearShift(fromGear: number, toGear: number, isElectric: boolean): void {
    if (!this.ctx || !this.masterGain || isElectric || fromGear === toGear) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const isDownshift = toGear < fromGear && toGear > 0;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownshift ? 185 : 95, t);
    osc.frequency.exponentialRampToValueAtTime(isDownshift ? 115 : 58, t + 0.09);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playCollisionImpact(impactMS: number): void {
    if (!this.ctx || !this.compressor || impactMS < 1.8) return;
    const t = this.ctx.currentTime;
    const sev = Math.min(1, impactMS / 24);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 + sev * 40, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.22);
    gain.gain.setValueAtTime(0.18 + sev * 0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain).connect(this.compressor);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public update(
    speedKMH: number,
    lateralSlip: number,
    volume: number,
    muted: boolean,
    surface: SurfaceKind = 'asphalt',
    isCockpit = false
  ): void {
    if (!this.ctx || !this.masterGain || !this.windGain || !this.windFilter || !this.tyreGain || !this.surfaceGain || !this.kerbGain || !this.cabinFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : volume, t, 0.04);
    this.cabinFilter.frequency.setTargetAtTime(isCockpit ? 1750 : 7500, t, 0.08);

    const speedNorm = Math.min(1, speedKMH / 280);
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1450, t, 0.06);
    this.windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.16, t, 0.06);

    const slip = Math.max(0, Math.min(1, lateralSlip));
    this.tyreGain.gain.setTargetAtTime(slip * 0.18 * (speedKMH > 10 ? 1 : 0), t, 0.04);

    // Surface-specific rolling/scrub sound
    const moving = speedKMH > 6 ? Math.min(1, speedKMH / 120) : 0;
    if (surface === 'grass') {
      this.surfaceFilter?.frequency.setTargetAtTime(480 + speedNorm * 520, t, 0.06);
      this.surfaceGain.gain.setTargetAtTime(moving * 0.18, t, 0.05);
      this.kerbGain.gain.setTargetAtTime(0, t, 0.04);
    } else if (surface === 'kerb') {
      this.kerbOsc?.frequency.setTargetAtTime(22 + speedNorm * 34, t, 0.04);
      this.kerbGain.gain.setTargetAtTime(moving * 0.14, t, 0.04);
      this.surfaceGain.gain.setTargetAtTime(moving * 0.05, t, 0.05);
    } else {
      this.surfaceFilter?.frequency.setTargetAtTime(260 + speedNorm * 320, t, 0.06);
      this.surfaceGain.gain.setTargetAtTime(moving * 0.035, t, 0.05);
      this.kerbGain.gain.setTargetAtTime(0, t, 0.04);
    }
  }

  public dispose(): void {
    try { this.noiseNode?.stop(); } catch {}
    try { this.kerbOsc?.stop(); } catch {}
    if (this.ctx && this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
    this.ctx = null;
    this.started = false;
  }
}
