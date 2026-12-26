'use client';

import React, { useState, useMemo, useRef, useCallback } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import benchmarkVehicle from '../data/vehicles/porsche-911-gt3-rs-992.json';
import { Sliders, Activity, TrendingUp, Info, MoveHorizontal } from 'lucide-react';

export function AeroPolarCurve() {
  const [plotMode, setPlotMode] = useState<'polar' | 'aoa'>('polar');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [pointerCoords, setPointerCoords] = useState<{ x: number; y: number } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const { telemetry } = useSimulationStore();
  const { vehicleData, closures, setClosure } = useVehicleStore();
  const currentVehicle = vehicleData || (benchmarkVehicle as any);

  const cdBase = currentVehicle.aerodynamics?.dragCoefficientCd?.value ?? 0.38;
  const frontalArea = currentVehicle.aerodynamics?.frontalAreaM2?.value ?? 2.15;
  const speedKMH = telemetry.speedKMH ?? 0;
  const refSpeedKMH = speedKMH > 20 ? speedKMH : 200; // Benchmark at 200 km/h or live speed
  const refSpeedMS = refSpeedKMH / 3.6;
  const dynPressureQ = 0.5 * 1.225 * Math.pow(refSpeedMS, 2);

  // Active wing angle from telemetry or closures HUD
  const isBrakingHard = (telemetry.accelG || 0) < -0.4;
  const manualWingDeg = Math.round((closures.activeWing ?? 0.35) * 34);
  const activeWingAngleDeg = isBrakingHard
    ? 34
    : (telemetry.activeAeroWingDeg || 0) > 0
    ? telemetry.activeAeroWingDeg
    : manualWingDeg;

  // Additional coachwork drag from open closures
  const coachworkDeltaCd =
    (closures.doors || 0) * 0.42 +
    (closures.bonnet || 0) * 0.18 +
    (closures.engineCover || 0) * 0.12;

  // Compute polar trajectory points for alpha from 0 to 34 deg
  const polarData = useMemo(() => {
    const pts = [];
    for (let a = 0; a <= 34; a += 1) {
      const f = a / 34;
      // Downforce coefficient Cl: baseline floor ~0.65, scales up to 1.70 with wing AoA
      const cl = Number((0.65 + 1.05 * Math.sin(f * (Math.PI / 2))).toFixed(3));

      // Drag coefficient Cd: DRS slot reduction below 4°, linear induced drag expansion up to 34°
      const wingDelta = a <= 4 ? -0.05 : (a / 34) * 0.31;
      const cd = Number((cdBase + wingDelta + coachworkDeltaCd).toFixed(3));
      const lod = Number((cl / cd).toFixed(2));

      // Aerodynamic forces at benchmark reference speed
      const fDownforceN = Math.round(dynPressureQ * frontalArea * cl);
      const fDownforceKG = Math.round(fDownforceN / 9.81);
      const fDragN = Math.round(dynPressureQ * frontalArea * cd);

      pts.push({ alpha: a, cd, cl, lod, fDownforceN, fDownforceKG, fDragN });
    }
    return pts;
  }, [cdBase, coachworkDeltaCd, dynPressureQ, frontalArea]);

  // Current live operating point
  const currentPoint = useMemo(() => {
    const clampedAngle = Math.max(0, Math.min(34, activeWingAngleDeg));
    const pt = polarData[clampedAngle] || polarData[0];
    return pt;
  }, [activeWingAngleDeg, polarData]);

  // Chart dimensions & scaling
  const width = 340;
  const height = 150;
  const padLeft = 38;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  // SVG Coordinates for Polar (Cl vs Cd)
  // X: Cd in [0.25, 0.75], Y: Cl in [0.5, 1.8]
  const toPolarSVG = useCallback((cd: number, cl: number) => {
    const x = padLeft + ((cd - 0.25) / 0.5) * plotW;
    const y = padTop + plotH - ((cl - 0.5) / 1.3) * plotH;
    return { x, y };
  }, [padLeft, plotW, padTop, plotH]);

  // SVG Coordinates for AoA (alpha in [0, 34], val in [0.0, 2.0])
  const toAoASVG = useCallback((alpha: number, val: number) => {
    const x = padLeft + (alpha / 34) * plotW;
    const y = padTop + plotH - (val / 2.0) * plotH;
    return { x, y };
  }, [padLeft, plotW, padTop, plotH]);

  // SVG Polyline paths
  const polarPath = useMemo(() => {
    return polarData
      .map((p, idx) => {
        const { x, y } = toPolarSVG(p.cd, p.cl);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [polarData, toPolarSVG]);

  const aoaClPath = useMemo(() => {
    return polarData
      .map((p, idx) => {
        const { x, y } = toAoASVG(p.alpha, p.cl);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [polarData, toAoASVG]);

  const aoaCdPath = useMemo(() => {
    return polarData
      .map((p, idx) => {
        const { x, y } = toAoASVG(p.alpha, p.cd);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [polarData, toAoASVG]);

  // Current operating point coordinate in current mode
  const currentPos = useMemo(() => {
    return plotMode === 'polar'
      ? toPolarSVG(currentPoint.cd, currentPoint.cl)
      : toAoASVG(currentPoint.alpha, currentPoint.cl);
  }, [plotMode, currentPoint, toPolarSVG, toAoASVG]);

  // Continuous pointer scrubbing calculation
  const updateAngleFromPointer = useCallback((clientX: number, target: SVGSVGElement) => {
    const rect = target.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const relX = Math.max(0, Math.min(1, (clickX - padLeft) / plotW));

    let targetAngle = 0;
    if (plotMode === 'aoa') {
      targetAngle = Math.round(relX * 34);
    } else {
      // In Polar mode: map X (Cd in [0.25, 0.75]) to closest point on trajectory
      const targetCd = 0.25 + relX * 0.5;
      let bestPt = polarData[0];
      let bestDist = 999;
      for (const p of polarData) {
        const dist = Math.abs(p.cd - targetCd);
        if (dist < bestDist) {
          bestDist = dist;
          bestPt = p;
        }
      }
      targetAngle = bestPt.alpha;
    }

    // Set closure in vehicle store (0 to 1 normalized)
    setClosure('activeWing', targetAngle / 34);
  }, [padLeft, plotW, plotMode, polarData, setClosure]);

  // Pointer drag event handlers with pointer capture
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setIsDragging(true);
    updateAngleFromPointer(e.clientX, e.currentTarget);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPointerCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    if (isDragging) {
      updateAngleFromPointer(e.clientX, e.currentTarget);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
    }
  };

  return (
    <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2 select-none font-mono">
      {/* Header & Mode Switcher */}
      <div className="flex items-center justify-between text-[9px]">
        <div className="flex items-center gap-1.5">
          <TrendingUp size={11} className="text-cyan-400" />
          <span className="font-bold uppercase tracking-wider text-ivory">
            Aerodynamic Polar & Efficiency Curve
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[7.5px] px-1 py-0.2 rounded bg-cyan-950/40 border border-cyan-800 text-cyan-300">
            <MoveHorizontal size={8} /> Drag Scrub
          </span>
        </div>

        <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8px]">
          <button
            onClick={() => setPlotMode('polar')}
            className={`px-1.5 py-0.5 rounded transition-all ${
              plotMode === 'polar'
                ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                : 'text-ivory-dim hover:text-ivory'
            }`}
          >
            Cl vs Cd Polar
          </button>
          <button
            onClick={() => setPlotMode('aoa')}
            className={`px-1.5 py-0.5 rounded transition-all ${
              plotMode === 'aoa'
                ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                : 'text-ivory-dim hover:text-ivory'
            }`}
          >
            AoA vs Coeffs
          </button>
        </div>
      </div>

      {/* SVG Interactive Polar Plot with Continuous Pointer Dragging */}
      <div className="relative bg-surface-elevated/40 border border-surface-border rounded p-1 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className={`w-full h-auto touch-none transition-colors ${
            isDragging ? 'cursor-grabbing' : 'cursor-crosshair'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onPointerEnter={() => setIsHovered(true)}
          onPointerLeave={() => {
            setIsHovered(false);
            if (!isDragging) setPointerCoords(null);
          }}
        >
          {/* Subtle plot background */}
          <rect
            x={padLeft}
            y={padTop}
            width={plotW}
            height={plotH}
            fill="rgba(15, 23, 42, 0.35)"
            stroke="none"
          />

          {/* Grid lines & Labels */}
          {plotMode === 'polar' ? (
            <>
              {/* Horizontal gridlines (Cl) */}
              {[0.5, 0.8, 1.1, 1.4, 1.7].map((val) => {
                const { y } = toPolarSVG(0.25, val);
                return (
                  <g key={val}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={padLeft + plotW}
                      y2={y}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="2,2"
                    />
                    <text
                      x={padLeft - 4}
                      y={y + 3}
                      fill="rgba(255,255,255,0.35)"
                      fontSize="7"
                      textAnchor="end"
                    >
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical gridlines (Cd) */}
              {[0.3, 0.4, 0.5, 0.6, 0.7].map((val) => {
                const { x } = toPolarSVG(val, 0.5);
                return (
                  <g key={val}>
                    <line
                      x1={x}
                      y1={padTop}
                      x2={x}
                      y2={padTop + plotH}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="2,2"
                    />
                    <text
                      x={x}
                      y={padTop + plotH + 12}
                      fill="rgba(255,255,255,0.35)"
                      fontSize="7"
                      textAnchor="middle"
                    >
                      {val.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* Axis Titles */}
              <text
                x={padLeft + plotW / 2}
                y={height - 3}
                fill="rgba(255,255,255,0.5)"
                fontSize="7.5"
                textAnchor="middle"
              >
                Drag Coefficient (Cd) &rarr;
              </text>
              <text
                x={10}
                y={padTop + plotH / 2}
                fill="rgba(255,255,255,0.5)"
                fontSize="7.5"
                textAnchor="middle"
                transform={`rotate(-90 10 ${padTop + plotH / 2})`}
              >
                &uarr; Downforce (Cl)
              </text>

              {/* Iso-efficiency L/D reference rays from origin */}
              <line
                x1={toPolarSVG(0.25, 0.75).x}
                y1={toPolarSVG(0.25, 0.75).y}
                x2={toPolarSVG(0.55, 1.65).x}
                y2={toPolarSVG(0.55, 1.65).y}
                stroke="rgba(16,185,129,0.25)"
                strokeDasharray="3,3"
              />
              <text
                x={toPolarSVG(0.56, 1.68).x}
                y={toPolarSVG(0.56, 1.68).y}
                fill="#10b981"
                fontSize="6.5"
              >
                L/D=3.0
              </text>

              {/* Main Polar Trajectory Curve */}
              <path d={polarPath} fill="none" stroke="#38bdf8" strokeWidth="2.0" />
            </>
          ) : (
            <>
              {/* AoA Mode Grid */}
              {[0, 10, 20, 30].map((deg) => {
                const { x } = toAoASVG(deg, 0);
                return (
                  <g key={deg}>
                    <line
                      x1={x}
                      y1={padTop}
                      x2={x}
                      y2={padTop + plotH}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="2,2"
                    />
                    <text
                      x={x}
                      y={padTop + plotH + 12}
                      fill="rgba(255,255,255,0.35)"
                      fontSize="7"
                      textAnchor="middle"
                    >
                      {deg}&deg;
                    </text>
                  </g>
                );
              })}

              {[0.5, 1.0, 1.5, 2.0].map((val) => {
                const { y } = toAoASVG(0, val);
                return (
                  <g key={val}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={padLeft + plotW}
                      y2={y}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="2,2"
                    />
                    <text
                      x={padLeft - 4}
                      y={y + 3}
                      fill="rgba(255,255,255,0.35)"
                      fontSize="7"
                      textAnchor="end"
                    >
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Axis Titles */}
              <text
                x={padLeft + plotW / 2}
                y={height - 3}
                fill="rgba(255,255,255,0.5)"
                fontSize="7.5"
                textAnchor="middle"
              >
                Wing Angle of Attack (&alpha;) &rarr;
              </text>

              {/* Curves */}
              <path d={aoaClPath} fill="none" stroke="#38bdf8" strokeWidth="2.0" />
              <path d={aoaCdPath} fill="none" stroke="#f59e0b" strokeWidth="1.8" />
            </>
          )}

          {/* Crosshairs when Hovering or Dragging */}
          {(isDragging || isHovered) && (
            <g opacity="0.6">
              <line
                x1={currentPos.x}
                y1={padTop}
                x2={currentPos.x}
                y2={padTop + plotH}
                stroke="#38bdf8"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              <line
                x1={padLeft}
                y1={currentPos.y}
                x2={padLeft + plotW}
                y2={currentPos.y}
                stroke="#38bdf8"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
            </g>
          )}

          {/* Current Operating Point Animated Indicator */}
          <circle
            cx={currentPos.x}
            cy={currentPos.y}
            r={isDragging ? 9 : 7}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={isDragging ? 2.0 : 1.5}
            className="animate-ping"
            opacity={isDragging ? 0.9 : 0.6}
          />
          <circle
            cx={currentPos.x}
            cy={currentPos.y}
            r={isDragging ? 5 : 4}
            fill={isDragging ? '#06b6d4' : '#38bdf8'}
            stroke="#ffffff"
            strokeWidth="1.5"
          />

          {/* Floating Tooltip HUD inside SVG when actively scrubbing/hovering */}
          {(isDragging || isHovered) && (
            <g
              transform={`translate(${
                currentPos.x > width - 110 ? currentPos.x - 105 : currentPos.x + 8
              }, ${currentPos.y > height - 45 ? currentPos.y - 38 : currentPos.y - 8})`}
            >
              <rect
                x="0"
                y="0"
                width="98"
                height="32"
                rx="3"
                fill="rgba(10, 15, 30, 0.92)"
                stroke="#06b6d4"
                strokeWidth="0.8"
              />
              <text x="6" y="10" fill="#38bdf8" fontSize="7" fontWeight="bold">
                AoA: {currentPoint.alpha}&deg; ({activeWingAngleDeg <= 4 ? 'DRS' : activeWingAngleDeg >= 30 ? 'Airbrake' : 'Cruise'})
              </text>
              <text x="6" y="19" fill="#e2e8f0" fontSize="6.5">
                Cl: {currentPoint.cl} | Cd: {currentPoint.cd}
              </text>
              <text x="6" y="27" fill="#10b981" fontSize="6.5" fontWeight="bold">
                L/D: {currentPoint.lod} | Fz: {currentPoint.fDownforceKG}kg
              </text>
            </g>
          )}
        </svg>

        {/* Drag scrub instructional hint bar */}
        <div className="flex items-center justify-between text-[7.5px] text-ivory-dim/70 px-1 pt-0.5">
          <span>&larr; Drag along curve to scrub wing deflection</span>
          <span className="text-cyan-400/90 font-mono">
            {refSpeedKMH} km/h Datum: {currentPoint.fDownforceKG} kg Downforce / {currentPoint.fDragN} N Drag
          </span>
        </div>
      </div>

      {/* Real-time Telemetry & Quick Preset Chips */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[9px]">
        <div className="flex items-center gap-2">
          <div>
            <span className="text-ivory-dim text-[8px] block">Downforce:</span>
            <span className="font-bold text-cyan-400">{currentPoint.cl} Cl</span>
          </div>
          <div>
            <span className="text-ivory-dim text-[8px] block">Drag:</span>
            <span className="font-bold text-amber-400">{currentPoint.cd} Cd</span>
          </div>
          <div>
            <span className="text-ivory-dim text-[8px] block">Efficiency:</span>
            <span className="font-bold text-emerald-400">{currentPoint.lod} : 1 L/D</span>
          </div>
        </div>

        {/* Quick Angle Presets */}
        <div className="flex items-center gap-1 text-[8px]">
          <button
            onClick={() => setClosure('activeWing', 0)}
            className={`px-1.5 py-0.5 rounded border transition-all ${
              activeWingAngleDeg <= 4
                ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-bold'
                : 'border-surface-border hover:border-surface-active text-ivory-dim hover:text-ivory'
            }`}
            title="Drag Reduction System (0°)"
          >
            DRS (0&deg;)
          </button>
          <button
            onClick={() => setClosure('activeWing', 12 / 34)}
            className={`px-1.5 py-0.5 rounded border transition-all ${
              activeWingAngleDeg > 4 && activeWingAngleDeg <= 20
                ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 font-bold'
                : 'border-surface-border hover:border-surface-active text-ivory-dim hover:text-ivory'
            }`}
            title="Cruise Downforce (12°)"
          >
            Cruise (12&deg;)
          </button>
          <button
            onClick={() => setClosure('activeWing', 1.0)}
            className={`px-1.5 py-0.5 rounded border transition-all ${
              activeWingAngleDeg >= 30
                ? 'bg-rose-950/60 border-rose-500 text-rose-300 font-bold'
                : 'border-surface-border hover:border-surface-active text-ivory-dim hover:text-ivory'
            }`}
            title="Airbrake Attack (34°)"
          >
            Airbrake (34&deg;)
          </button>
        </div>
      </div>
    </div>
  );
}
