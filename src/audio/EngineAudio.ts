/**
 * Unified Powertrain Audio System
 * Coordinates synthesized and sampled engines with acoustic perspective filtering.
 */

import { PowertrainSynthEngine, SynthParams } from './synthEngine';
import { SamplePowertrainEngine } from './sampleEngine';
import { AcousticPerspectiveManager, AudioPerspective } from './effects';

export interface VehicleAudioConfig {
  slug: string;
  make: string;
  model: string;
  cylinders: number;
  architecture: string;
  firingOrder?: string;
  redlineRpm: number;
  idleRpm?: number;
  turboCount?: number;
  isElectric?: boolean;
  isHybrid?: boolean;
  reductionRatio?: number;
}

export class EngineAudio {
  private ctx: AudioContext | null = null;
  private config: VehicleAudioConfig;

  private synthEngine: PowertrainSynthEngine | null = null;
  private sampleEngine: SamplePowertrainEngine | null = null;
  private perspectiveManager: AcousticPerspectiveManager | null = null;

  private isMuted = false;
  private masterVolume = 0.8;
  private isRunning = false;
  private isSampledActive = false;

  private activeLabel = 'Synthesised from cylinder count and firing order, not a recording of this car';

  constructor(config: VehicleAudioConfig) {
    this.config = config;
  }

  private initAudioContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public async start(): Promise<void> {
    const ctx = this.initAudioContext();
    if (this.isRunning) return;

    if (!this.perspectiveManager) {
      this.perspectiveManager = new AcousticPerspectiveManager(ctx);
      this.perspectiveManager.outputNode.connect(ctx.destination);
    }

    if (!this.sampleEngine) {
      this.sampleEngine = new SamplePowertrainEngine(ctx);
      this.sampleEngine.outputNode.connect(this.perspectiveManager.inputNode);
    }

    if (!this.synthEngine) {
      const synthParams: SynthParams = {
        architecture: this.config.architecture,
        cylinders: this.config.cylinders,
        firingOrder: this.config.firingOrder,
        redlineRpm: this.config.redlineRpm || 7000,
        idleRpm: this.config.idleRpm || 850,
        turboCount: this.config.turboCount || 0,
        isElectric: this.config.isElectric,
        isHybrid: this.config.isHybrid,
        reductionRatio: this.config.reductionRatio,
      };
      this.synthEngine = new PowertrainSynthEngine(ctx, synthParams);
      this.synthEngine.outputNode.connect(this.perspectiveManager.inputNode);
    }

    this.isRunning = true;
    if (this.sampleEngine.hasLoops()) {
      this.sampleEngine.start();
      this.isSampledActive = true;
    } else {
      this.synthEngine.start();
      this.isSampledActive = false;
    }

    this.perspectiveManager.setVolume(this.isMuted ? 0 : this.masterVolume);
  }

  public stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.synthEngine) this.synthEngine.stop();
    if (this.sampleEngine) this.sampleEngine.stop();
  }

  public update(rpm: number, throttle = 0, speedKmh = 0, perspective: AudioPerspective = 'exterior'): void {
    if (!this.isRunning) return;
    if (this.perspectiveManager) {
      this.perspectiveManager.setPerspective(perspective);
    }
    if (this.isSampledActive && this.sampleEngine) {
      this.sampleEngine.update(rpm, throttle);
    } else if (this.synthEngine) {
      this.synthEngine.update(rpm, throttle, speedKmh);
    }
  }

  public playShiftUp(): void {
    if (this.sampleEngine && this.isSampledActive) {
      this.sampleEngine.playOneShot('shift-up', 0.85);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.perspectiveManager) {
      this.perspectiveManager.setVolume(muted ? 0 : this.masterVolume);
    }
  }

  public setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.perspectiveManager && !this.isMuted) {
      this.perspectiveManager.setVolume(this.masterVolume);
    }
  }

  public setAudioLabel(label: string): void {
    this.activeLabel = label;
  }

  public getAudioLabel(): string {
    return this.activeLabel;
  }

  public isAudioRunning(): boolean {
    return this.isRunning;
  }

  public dispose(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

export function getVehicleAudioConfig(slug: string, vehicle: any): VehicleAudioConfig {
  const isElectric = !vehicle?.engine && !!vehicle?.electricDrive;
  const isHybrid = !!vehicle?.engine && !!vehicle?.electricDrive;
  const arch = vehicle?.engine?.architecture ?? (isElectric ? 'Electric' : 'V8');
  let cylinders = 8;
  if (arch === 'Flat-6' || arch === 'I6' || arch === 'V6') cylinders = 6;
  else if (arch === 'V10') cylinders = 10;
  else if (arch === 'V12') cylinders = 12;
  else if (arch === 'W16' || arch === 'V16') cylinders = 16;

  let turboCount = 0;
  if (vehicle?.engine?.aspiration === 'Twin-Turbo') turboCount = 2;
  else if (vehicle?.engine?.aspiration === 'Quad-Turbo') turboCount = 4;
  else if (vehicle?.engine?.aspiration === 'Supercharged') turboCount = 1;

  return {
    slug,
    make: vehicle?.make ?? '',
    model: vehicle?.model ?? '',
    cylinders,
    architecture: arch,
    firingOrder: vehicle?.engine?.firingOrder,
    redlineRpm: vehicle?.engine?.redlineRPM?.value ?? 8500,
    idleRpm: 850,
    turboCount,
    isElectric,
    isHybrid,
    reductionRatio: 9.0,
  };
}
