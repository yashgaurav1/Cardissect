'use client';

import dynamic from 'next/dynamic';
import React, { useState, useRef, useEffect } from 'react';
import { useVehicleStore, DissectionLevel } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { Armchair, ListFilter, SlidersHorizontal, Sun, Moon, Volume2, VolumeX, Power } from 'lucide-react';

/** Loads when first opened. */
const WorkbenchToolsPopover = dynamic(() => import('./WorkbenchToolsPopover').then((m) => m.WorkbenchToolsPopover), { ssr: false });

interface WorkbenchControlsProps {
  partsCount: number;
  onTogglePartsDrawer: () => void;
  isPartsDrawerOpen: boolean;
  onToggleCluster?: () => void;
  isClusterOpen?: boolean;
}

export function WorkbenchControls({
  partsCount,
  onTogglePartsDrawer,
  isPartsDrawerOpen,
  onToggleCluster,
  isClusterOpen = false,
}: WorkbenchControlsProps) {
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const setDissectionLevel = useVehicleStore((s) => s.setDissectionLevel);
  const explodeAmount = useVehicleStore((s) => s.explodeAmount);
  const setExplodeAmount = useVehicleStore((s) => s.setExplodeAmount);
  const isolatePart = useVehicleStore((s) => s.isolatePart);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const showAllHiddenParts = useVehicleStore((s) => s.showAllHiddenParts);
  const sectionPlanes = useVehicleStore((s) => s.sectionPlanes);
  const setSectionPlanes = useVehicleStore((s) => s.setSectionPlanes);

  const cameraPreset = useUIStore((s) => s.cameraPreset);
  const studioBackdrop = useUIStore((s) => s.studioBackdrop);
  const setStudioBackdrop = useUIStore((s) => s.setStudioBackdrop);
  const setCameraPreset = useUIStore((s) => s.setCameraPreset);
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const toggleSound = useUIStore((s) => s.toggleSound);
  const engineRunning = useUIStore((s) => s.engineRunning);
  const setEngineRunning = useUIStore((s) => s.setEngineRunning);

  const [toolsOpen, setToolsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const toolsButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (popoverRef.current && !popoverRef.current.contains(target) && !toolsButtonRef.current?.contains(target)) {
        setToolsOpen(false);
      }
    }
    if (toolsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [toolsOpen]);

  const levels: { level: DissectionLevel; label: string }[] = [
    { level: 0, label: 'Outside' },
    { level: 1, label: 'Body off' },
    { level: 2, label: 'Systems' },
    { level: 3, label: 'Parts' },
    { level: 4, label: 'Moving' },
  ];

  const handleReset = () => {
    isolatePart(null);
    selectPart(null);
    showAllHiddenParts();
    setExplodeAmount(0);
    setDissectionLevel(0);
    setCameraPreset('three_quarter');
    useUIStore.getState().setTurntableActive(false);
    if (sectionPlanes.enabled) {
      setSectionPlanes({ enabled: false });
    }
    setToolsOpen(false);
  };

  const light = studioBackdrop === 'white' || studioBackdrop === 'neutral';
  const seated = cameraPreset === 'driver';
  const startStop = () => {
    if (!engineRunning && !soundEnabled) toggleSound(); // starting an engine you cannot hear would look broken
    setEngineRunning(!engineRunning);
  };
  const stepOut = () => {
    isolatePart(null);
    selectPart(null);
    setDissectionLevel(0);
    setCameraPreset('three_quarter');
  };
  const action = (on: boolean) => `inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap px-2.5 text-[14px] transition-colors sm:px-3 ${on ? 'text-ivory' : 'text-ivory-muted hover:text-ivory'}`;

  return (
    <div className="relative z-40 flex w-full select-none flex-col gap-1 border-t border-surface-border bg-background px-3 py-1.5 font-sans pointer-events-auto lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-5">
      {/* How far the car is opened */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-5">
        <div className="relative grid w-full grid-cols-5 sm:w-auto" role="tablist" aria-label="Inspection layers">
          <span aria-hidden className="absolute -top-1.5 left-0 h-[2px] w-1/5 px-3 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: `translateX(${dissectionLevel * 100}%)` }}><span className="block h-full bg-titanium" /></span>
          {levels.map((item) => (
            <button
              key={item.level}
              role="tab"
              aria-selected={dissectionLevel === item.level}
              onClick={() => setDissectionLevel(item.level)}
              className={`min-h-[44px] whitespace-nowrap px-1 text-[14px] transition-colors sm:px-5 sm:text-[15px] ${dissectionLevel === item.level ? 'text-ivory' : 'text-ivory-muted hover:text-ivory'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {(dissectionLevel === 2 || dissectionLevel === 3) && (
          <label className="flex items-center gap-3 px-1 text-[14px] text-ivory-muted sm:px-0">
            <span>Spread</span>
            <input
              type="range" min={0} max={1} step={0.01} value={explodeAmount}
              onChange={(e) => setExplodeAmount(Number(e.target.value))}
              className="min-w-0 flex-1 sm:w-40 sm:flex-none" aria-label="Explode amount"
            />
          </label>
        )}
      </div>

      {/* What you can do with it */}
      <div className="flex items-center justify-between lg:relative lg:justify-end">
        {dissectionLevel < 2 && (
          <button onClick={() => (seated ? stepOut() : setCameraPreset('driver'))} aria-pressed={seated} aria-label={seated ? 'Step out' : 'Sit inside'} className={action(seated)}>
            <Armchair size={16} aria-hidden /> <span className="hidden sm:inline">{seated ? 'Step out' : 'Sit inside'}</span>
          </button>
        )}
        <button onClick={startStop} aria-pressed={engineRunning} className={action(engineRunning)}>
          <Power size={15} className={engineRunning ? 'text-titanium' : ''} aria-hidden />
          <span>{engineRunning ? 'Stop' : 'Start'}<span className="hidden xl:inline"> engine</span></span>
        </button>
        {(engineRunning || dissectionLevel === 4) && (
          <button onClick={toggleSound} className={action(soundEnabled)} aria-label={soundEnabled ? 'Mute sound (M)' : 'Enable sound (M)'} title={soundEnabled ? 'Mute (M)' : 'Turn sound on (M)'}>
            {soundEnabled ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
          </button>
        )}
        <button
          onClick={() => setStudioBackdrop(light ? 'dark' : 'white')}
          className={action(false)} aria-pressed={light} title={light ? 'Dark studio' : 'Light studio'}
          aria-label={light ? 'Switch to dark backdrop' : 'Switch to white backdrop'}
        >
          {light ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />}
          <span className="hidden sm:inline">{light ? 'Dark' : 'White'}<span className="hidden xl:inline"> studio</span></span>
        </button>
        <button onClick={onTogglePartsDrawer} aria-expanded={isPartsDrawerOpen} className={action(isPartsDrawerOpen)}>
          <ListFilter size={16} aria-hidden />
          <span>Parts <span className="tabular-nums">{partsCount}</span></span>
        </button>
        <button ref={toolsButtonRef} onClick={() => setToolsOpen(!toolsOpen)} className={action(toolsOpen)} aria-expanded={toolsOpen} aria-label="Open specialist tools">
          <SlidersHorizontal size={15} aria-hidden /> <span>Tools</span>
        </button>

        {toolsOpen && (
          <WorkbenchToolsPopover
            popoverRef={popoverRef}
            onReset={handleReset}
            onToggleCluster={onToggleCluster}
            isClusterOpen={isClusterOpen}
          />
        )}
      </div>
    </div>
  );
}
