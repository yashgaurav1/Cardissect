import { useCallback, useEffect, useRef } from 'react';
import { EngineAudio, type VehicleAudioConfig } from '../../audio/EngineAudio';
import { DrivingFoleyEngine } from '../../audio/drivingFoley';
import type { VehicleDynamicState } from '../../driving/vehicleState';

/** Engine, tyres, wind and knocks, kept in step with the car every frame. */
export function useDriveSound(cfg: VehicleAudioConfig, on: boolean) {
  const engine = useRef<EngineAudio | null>(null);
  const world = useRef<DrivingFoleyEngine | null>(null);
  const gear = useRef(1);
  useEffect(() => {
    engine.current = new EngineAudio(cfg);
    world.current = new DrivingFoleyEngine();
    return () => {
      engine.current?.dispose();
      world.current?.dispose();
    };
  }, [cfg]);

  /** Must be called from a click or key press, or the browser keeps the page silent. */
  const begin = useCallback(() => {
    void engine.current?.start().catch(() => undefined);
    world.current?.start(0.55);
    world.current?.playIgnitionCrank(!!cfg.isElectric);
  }, [cfg]);

  const update = useCallback((s: VehicleDynamicState, seated: boolean, quiet: boolean) => {
    const silent = !on || quiet;
    engine.current?.setMuted(silent);
    engine.current?.update(s.engineRunning ? s.rpm : 0, s.shiftLeftS > 0 ? 0.15 : s.throttle, s.speedKMH, seated ? 'interior' : 'exterior');
    if (!silent) {
      if (s.gear !== gear.current) world.current?.playGearShift(gear.current, s.gear, !!cfg.isElectric);
      if (s.damage.lastImpactMS > 1.8) world.current?.playCollisionImpact(s.damage.lastImpactMS);
    }
    gear.current = s.gear;
    const slide = Math.max(0, Math.max(s.slipFront, s.slipRear) - 0.8) * 0.75 + (s.absActive ? 0.25 : 0) + Math.min(1, s.scrapeMS / 25);
    world.current?.update(s.speedKMH, Math.min(1, slide), 0.55, silent, s.surface, seated);
  }, [on, cfg]);

  return { begin, update };
}
