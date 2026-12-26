/**
 * Granular Sample-Based Powertrain Engine
 * Multi-layer steady-RPM loop playback with equal-power crossfading.
 */

import { computeEqualPowerGains, computePlaybackRate } from './firingModels';

export interface SampleLoopDef {
  role: 'idle' | 'on-load' | 'off-load';
  rpm: number;
  buffer: AudioBuffer;
}

export interface OneShotDef {
  role: 'start' | 'shift-up' | 'shift-down' | 'rev-match' | 'pops' | 'blow-off';
  buffer: AudioBuffer;
}

export class SamplePowertrainEngine {
  private ctx: AudioContext | OfflineAudioContext;
  public outputNode: GainNode;

  private loops: SampleLoopDef[] = [];
  private oneShots: Map<string, AudioBuffer> = new Map();

  // Active looping source nodes & gains
  private activeLoopSources: Map<SampleLoopDef, { source: AudioBufferSourceNode; gain: GainNode }> = new Map();

  private isStarted = false;

  constructor(ctx: AudioContext | OfflineAudioContext) {
    this.ctx = ctx;
    this.outputNode = ctx.createGain();
    this.outputNode.gain.setValueAtTime(0.0, ctx.currentTime);
  }

  public registerLoop(role: 'idle' | 'on-load' | 'off-load', rpm: number, buffer: AudioBuffer): void {
    this.loops.push({ role, rpm, buffer });
    // Sort ascending by RPM
    this.loops.sort((a, b) => a.rpm - b.rpm);
  }

  public registerOneShot(role: string, buffer: AudioBuffer): void {
    this.oneShots.set(role, buffer);
  }

  public start(): void {
    if (this.isStarted || this.loops.length === 0) return;
    this.isStarted = true;
    const t = this.ctx.currentTime;

    // Start all looping tracks at zero gain
    for (const loop of this.loops) {
      const source = this.ctx.createBufferSource();
      source.buffer = loop.buffer;
      source.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0, t);

      source.connect(gain);
      gain.connect(this.outputNode);

      source.start(t);
      this.activeLoopSources.set(loop, { source, gain });
    }

    this.outputNode.gain.setTargetAtTime(1.0, t, 0.05);
  }

  public stop(): void {
    if (!this.isStarted) return;
    const t = this.ctx.currentTime;
    this.outputNode.gain.setTargetAtTime(0.0, t, 0.05);
  }

  public playOneShot(role: string, gainValue = 0.8): void {
    const buffer = this.oneShots.get(role);
    if (!buffer) return;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, this.ctx.currentTime);

    source.connect(gain);
    gain.connect(this.outputNode);
    source.start();
  }

  /**
   * Real-time update: pitch shifts and crossfades nearest recorded RPM loops
   */
  public update(rpm: number, throttle = 0): void {
    if (!this.isStarted || this.loops.length === 0) return;
    const t = this.ctx.currentTime;
    const tc = 0.04;

    // Filter loops by load status
    const currentSet = this.loops.filter((l) =>
      throttle > 0.15 ? l.role === 'on-load' || l.role === 'idle' : l.role === 'off-load' || l.role === 'idle'
    );
    const loopList = currentSet.length > 0 ? currentSet : this.loops;

    // Find the two bracketing loops
    let lower: SampleLoopDef = loopList[0];
    let upper: SampleLoopDef = loopList[loopList.length - 1];

    for (let i = 0; i < loopList.length; i++) {
      if (loopList[i].rpm <= rpm) {
        lower = loopList[i];
      }
      if (loopList[i].rpm >= rpm) {
        upper = loopList[i];
        break;
      }
    }

    const rpmSpan = Math.max(1, upper.rpm - lower.rpm);
    const alpha = (rpm - lower.rpm) / rpmSpan;
    const { gain1, gain2 } = computeEqualPowerGains(alpha);

    // Update playback rates and equal-power crossfade gains
    this.activeLoopSources.forEach((handle, loop) => {
      const rate = computePlaybackRate(rpm, loop.rpm);
      handle.source.playbackRate.setTargetAtTime(rate, t, tc);

      let targetGain = 0;
      if (loop === lower) {
        targetGain = gain1;
      } else if (loop === upper) {
        targetGain = gain2;
      }
      handle.gain.gain.setTargetAtTime(targetGain, t, tc);
    });
  }

  public hasLoops(): boolean {
    return this.loops.length > 0;
  }
}
