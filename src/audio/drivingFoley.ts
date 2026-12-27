/**
 * Procedural Driving Foley Layer (Synthesized Web Audio):
 * Ignition starter crank, speed-proportional wind rush, tyre scrub, and upshift transient.
 */
export class DrivingFoleyEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private tyreGain: GainNode | null = null;
  private tyreFilter: BiquadFilterNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private started = false;

  public start(volume = 0.6): void {
    if (this.started || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const master = ctx.createGain();
    master.gain.setValueAtTime(volume, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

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
    src.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    const tyreFilter = ctx.createBiquadFilter();
    tyreFilter.type = 'bandpass';
    tyreFilter.frequency.setValueAtTime(1150, ctx.currentTime);
    tyreFilter.Q.setValueAtTime(2.6, ctx.currentTime);
    const tyreGain = ctx.createGain();
    tyreGain.gain.setValueAtTime(0, ctx.currentTime);
    src.connect(tyreFilter);
    tyreFilter.connect(tyreGain);
    tyreGain.connect(master);

    src.start();
    this.noiseNode = src;
    this.windFilter = windFilter;
    this.windGain = windGain;
    this.tyreFilter = tyreFilter;
    this.tyreGain = tyreGain;
    this.started = true;
  }

  public playIgnitionCrank(isElectric: boolean): void {
    if (!this.ctx || !this.masterGain || isElectric) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    osc.frequency.linearRampToValueAtTime(98, t + 0.42);
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.55);
  }

  public update(speedKMH: number, lateralSlip: number, volume: number, muted: boolean): void {
    if (!this.ctx || !this.masterGain || !this.windGain || !this.windFilter || !this.tyreGain) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : volume, t, 0.04);
    const speedNorm = Math.min(1, speedKMH / 280);
    this.windFilter.frequency.setTargetAtTime(300 + speedNorm * 1400, t, 0.06);
    this.windGain.gain.setTargetAtTime(speedNorm * 0.14, t, 0.06);
    const slip = Math.max(0, Math.min(1, lateralSlip));
    this.tyreGain.gain.setTargetAtTime(slip * 0.16 * (speedKMH > 12 ? 1 : 0), t, 0.04);
  }

  public dispose(): void {
    try { this.noiseNode?.stop(); } catch {}
    if (this.ctx && this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
    this.ctx = null;
    this.started = false;
  }
}
