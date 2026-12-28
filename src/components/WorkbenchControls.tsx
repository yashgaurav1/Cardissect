'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useVehicleStore, DissectionLevel } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { Armchair, ListFilter, ChevronDown, ChevronUp, Sun, Moon, Volume2, VolumeX, Power } from 'lucide-react';
import { WorkbenchToolsPopover } from './WorkbenchToolsPopover';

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

  return (
    <div className="w-full min-h-[56px] bg-surface border-t border-surface-border pointer-events-auto px-3 py-2 lg:px-8 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4 text-sm font-sans z-40 select-none relative">
      {/* 1. Direction A Cinematic Showroom 5-tab bar with champagne-gold active underline */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
        <div className="relative grid w-full grid-cols-5 border border-surface-border bg-surface-elevated sm:w-auto" role="tablist" aria-label="Inspection layers">
          <span aria-hidden className="absolute bottom-0 left-0 h-[2px] w-1/5 bg-titanium transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: `translateX(${dissectionLevel * 100}%)` }} />
          {levels.map((item) => (
            <button
              key={item.level}
              role="tab"
              aria-selected={dissectionLevel === item.level}
              onClick={() => setDissectionLevel(item.level)}
              className={`relative whitespace-nowrap min-h-[40px] sm:min-h-[36px] px-1 text-[13px] transition-colors sm:px-5 sm:text-[14px] ${dissectionLevel === item.level ? 'text-ivory font-medium' : 'text-ivory-muted hover:text-ivory'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {dissectionLevel < 2 && (
          <button
            onClick={() => setCameraPreset(cameraPreset === 'driver' ? 'three_quarter' : 'driver')}
            aria-pressed={cameraPreset === 'driver'}
            className={`hidden items-center gap-2 whitespace-nowrap border px-3 py-1.5 text-[14px] transition-colors sm:ml-3 sm:inline-flex ${cameraPreset === 'driver' ? 'border-titanium text-ivory' : 'border-surface-border text-ivory-muted hover:text-ivory'}`}
          >
            <Armchair size={14} aria-hidden /> {cameraPreset === 'driver' ? 'Step out' : 'Sit inside'}
          </button>
        )}
        {(dissectionLevel === 2 || dissectionLevel === 3) && (
          <label className="flex items-center gap-3 px-1 text-[13px] text-ivory-muted sm:ml-4 sm:px-0">
            <span>Explode</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={explodeAmount}
              onChange={(e) => setExplodeAmount(Number(e.target.value))}
              className="min-w-0 flex-1 sm:w-32 sm:flex-none"
              aria-label="Explode amount"
            />
          </label>
        )}
      </div>

      {/* 2. Text Action Buttons: Audio, Backdrop, Parts and Tools */}
      <div className="flex items-center justify-between gap-2 lg:relative lg:justify-end">
        <button
          onClick={toggleSound}
          className={`px-3 py-1.5 border text-[13px] sm:text-[14px] flex items-center gap-1.5 transition-colors focus-visible:outline-1 focus-visible:outline-ivory ${
            soundEnabled
              ? 'bg-surface text-ivory border-surface-active font-medium'
              : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
          }`}
          aria-label={soundEnabled ? 'Mute sound (M)' : 'Enable sound (M)'}
          title={soundEnabled ? 'Mute engine audio (M)' : 'Enable engine audio (M)'}
        >
          {soundEnabled ? <Volume2 size={13} aria-hidden /> : <VolumeX size={13} aria-hidden />}
          <span className="hidden sm:inline">{soundEnabled ? 'Sound' : 'Muted'}</span>
        </button>

        <button
          onClick={() => setEngineRunning(!engineRunning)}
          className={`px-3 py-1.5 border text-[13px] sm:text-[14px] flex items-center gap-1.5 transition-colors focus-visible:outline-1 focus-visible:outline-ivory ${
            engineRunning
              ? 'bg-surface text-ivory border-surface-active font-medium'
              : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
          }`}
          aria-label={engineRunning ? 'Stop engine' : 'Start engine'}
          title={engineRunning ? 'Stop powertrain simulation' : 'Start engine audio'}
        >
          <Power size={13} className={engineRunning ? 'text-ivory' : 'text-ivory-muted'} aria-hidden />
          <span className="hidden md:inline">{engineRunning ? 'Running' : 'Start'}</span>
        </button>

        <button
          onClick={() => setStudioBackdrop(studioBackdrop === 'white' || studioBackdrop === 'neutral' ? 'dark' : 'white')}
          className="px-3 py-1.5 border bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory text-[13px] sm:text-[14px] flex items-center gap-1.5 transition-colors"
          aria-label={studioBackdrop === 'white' || studioBackdrop === 'neutral' ? 'Switch to dark backdrop' : 'Switch to white backdrop'}
          aria-pressed={studioBackdrop === 'white' || studioBackdrop === 'neutral'}
        >
          {studioBackdrop === 'white' || studioBackdrop === 'neutral' ? <Moon size={13} aria-hidden /> : <Sun size={13} aria-hidden />}
          <span className="hidden sm:inline">{studioBackdrop === 'white' || studioBackdrop === 'neutral' ? 'Dark' : 'White'}</span>
        </button>

        <button
          onClick={onTogglePartsDrawer}
          className={`px-3.5 py-1.5 border text-[13px] sm:text-[14px] font-sans flex items-center gap-2 transition-colors ${
            isPartsDrawerOpen
              ? 'bg-surface text-ivory border-surface-active font-medium'
              : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
          }`}
        >
          <ListFilter size={13} aria-hidden />
          <span>Parts</span>
          <span className="font-mono text-[12px] text-ivory-muted">({partsCount})</span>
        </button>

        <button
          ref={toolsButtonRef}
          onClick={() => setToolsOpen(!toolsOpen)}
          className={`px-3.5 py-1.5 border text-[13px] sm:text-[14px] font-sans flex items-center gap-1.5 transition-colors ${
            toolsOpen
              ? 'bg-surface text-ivory border-surface-active font-medium'
              : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
          }`}
          aria-expanded={toolsOpen}
          aria-label="Open specialist tools"
        >
          <span>Tools</span>
          {toolsOpen ? <ChevronUp size={13} aria-hidden /> : <ChevronDown size={13} aria-hidden />}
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
