'use client';

import React, { useState } from 'react';
import { Sliders, RotateCw } from 'lucide-react';

type DriveMode = 'NORMAL' | 'SPORT' | 'TRACK';
type EscTcMode = 'ON' | 'TC 1' | 'TC 2' | 'TC 3' | 'TC 4' | 'TC 5' | 'TC 6' | 'TC 7' | 'ESC OFF' | 'ALL OFF';

/**
 * Interactive 4-Dial Steering Wheel Controller
 * Embodying the technical illustration and model-driven integrity principles of wheresryan22/anatomy:
 * The 4 knurled steering wheel rotary switches on the 911 GT3 RS:
 * 1. DRIVE MODE: Normal, Sport, Track
 * 2. PASM: Damping stiffness (Compression & Rebound scale: -4 to +4)
 * 3. PTV+: Electronic differential lockup (-4 to +4)
 * 4. ESC/TC: Dynamic multi-stage traction control (7 slip levels + Off)
 */
export function SteeringDialsWidget() {
  const [driveMode, setDriveMode] = useState<DriveMode>('TRACK');
  const [pasmRebound, setPasmRebound] = useState<number>(0);
  const [pasmCompression, setPasmCompression] = useState<number>(0);
  const [ptvCoast, setPtvCoast] = useState<number>(0);
  const [ptvPower, setPtvPower] = useState<number>(0);
  const [escTc, setEscTc] = useState<EscTcMode>('TC 4');

  const cycleDriveMode = () => {
    const modes: DriveMode[] = ['NORMAL', 'SPORT', 'TRACK'];
    const idx = modes.indexOf(driveMode);
    setDriveMode(modes[(idx + 1) % modes.length]);
  };

  const cycleEscTc = () => {
    const modes: EscTcMode[] = ['ON', 'TC 1', 'TC 3', 'TC 4', 'TC 6', 'TC 7', 'ESC OFF', 'ALL OFF'];
    const idx = modes.indexOf(escTc);
    setEscTc(modes[(idx + 1) % modes.length]);
  };

  const adjustVal = (curr: number, delta: number, min = -4, max = 4) => {
    return Math.max(min, Math.min(max, curr + delta));
  };

  return (
    <div className="border-t border-surface-border pt-4 space-y-3 font-sans">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-titanium">
          <Sliders size={13} aria-hidden />
          <h3 className="font-sans text-[12px] uppercase tracking-wider font-semibold">
            Steering Wheel Rotary Dials
          </h3>
        </div>
        <span className="font-mono text-[12px] text-stone">4-Dial Cockpit Interface</span>
      </div>

      <p className="text-[13px] leading-[18px] text-stone">
        Four knurled dials on the steering wheel allow immediate adjustment of chassis dynamics:
      </p>

      {/* 2x2 Grid of Dial Controls */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        {/* Dial 1: Drive Mode */}
        <div className="bg-surface-elevated border border-surface-border rounded-xs p-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone text-[12px]">
            <span className="uppercase tracking-wider font-mono">Drive Mode</span>
            <button
              onClick={cycleDriveMode}
              className="text-stone hover:text-ivory transition-colors p-0.5"
              title="Cycle Drive Mode"
              aria-label="Cycle Drive Mode"
            >
              <RotateCw size={11} />
            </button>
          </div>
          <button
            onClick={cycleDriveMode}
            className="my-2 py-1.5 px-2 bg-surface border border-surface-active rounded-xs text-center hover:border-titanium transition-colors"
          >
            <span className="font-serif text-[18px] text-titanium-bright block leading-none">
              {driveMode}
            </span>
            <span className="font-mono text-[12px] text-stone tracking-widest mt-0.5 block">
              ROTARY 01
            </span>
          </button>
          <span className="text-[12px] text-stone text-center">
            {driveMode === 'TRACK' ? 'Full aero & active DRS' : driveMode === 'SPORT' ? 'Exhaust valves open' : 'Standard compliance'}
          </span>
        </div>

        {/* Dial 2: ESC / TC Switch */}
        <div className="bg-surface-elevated border border-surface-border rounded-xs p-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone text-[12px]">
            <span className="uppercase tracking-wider font-mono">ESC / TC</span>
            <button
              onClick={cycleEscTc}
              className="text-stone hover:text-ivory transition-colors p-0.5"
              title="Cycle Traction Control Mode"
              aria-label="Cycle Traction Control Mode"
            >
              <RotateCw size={11} />
            </button>
          </div>
          <button
            onClick={cycleEscTc}
            className="my-2 py-1.5 px-2 bg-surface border border-surface-active rounded-xs text-center hover:border-titanium transition-colors"
          >
            <span className="font-serif text-[18px] text-titanium-bright block leading-none">
              {escTc}
            </span>
            <span className="font-mono text-[12px] text-stone tracking-widest mt-0.5 block">
              ROTARY 02
            </span>
          </button>
          <span className="text-[12px] text-stone text-center">
            {escTc === 'ON' ? 'Full stability intervention' : escTc.includes('OFF') ? 'Unassisted driver threshold' : '7-stage rear slip bias'}
          </span>
        </div>

        {/* Dial 3: PASM Damper Stiffness */}
        <div className="bg-surface-elevated border border-surface-border rounded-xs p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-stone text-[12px]">
            <span className="uppercase tracking-wider font-mono">PASM Damping</span>
            <span className="font-mono text-[12px] text-titanium">ROTARY 03</span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone">Reb:</span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  onClick={() => setPasmRebound((v) => adjustVal(v, -1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  -
                </button>
                <span className="text-ivory w-5 text-center">{pasmRebound > 0 ? `+${pasmRebound}` : pasmRebound}</span>
                <button
                  onClick={() => setPasmRebound((v) => adjustVal(v, 1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  +
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone">Comp:</span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  onClick={() => setPasmCompression((v) => adjustVal(v, -1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  -
                </button>
                <span className="text-ivory w-5 text-center">{pasmCompression > 0 ? `+${pasmCompression}` : pasmCompression}</span>
                <button
                  onClick={() => setPasmCompression((v) => adjustVal(v, 1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <span className="text-[12px] text-stone text-center block pt-0.5">
            Individual bump/rebound rates
          </span>
        </div>

        {/* Dial 4: PTV+ Differential Lockup */}
        <div className="bg-surface-elevated border border-surface-border rounded-xs p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-stone text-[12px]">
            <span className="uppercase tracking-wider font-mono">PTV+ Lock</span>
            <span className="font-mono text-[12px] text-titanium">ROTARY 04</span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone">Power:</span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  onClick={() => setPtvPower((v) => adjustVal(v, -1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  -
                </button>
                <span className="text-ivory w-5 text-center">{ptvPower > 0 ? `+${ptvPower}` : ptvPower}</span>
                <button
                  onClick={() => setPtvPower((v) => adjustVal(v, 1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  +
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone">Coast:</span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  onClick={() => setPtvCoast((v) => adjustVal(v, -1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  -
                </button>
                <span className="text-ivory w-5 text-center">{ptvCoast > 0 ? `+${ptvCoast}` : ptvCoast}</span>
                <button
                  onClick={() => setPtvCoast((v) => adjustVal(v, 1))}
                  className="px-1.5 py-0.5 bg-surface border border-surface-border hover:border-ivory text-ivory text-[12px]"
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <span className="text-[12px] text-stone text-center block pt-0.5">
            Turn-in & traction lock rates
          </span>
        </div>
      </div>
    </div>
  );
}
