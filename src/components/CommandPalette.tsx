'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore, type DissectionLevel } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import type { AnatomyNode } from '../types/anatomy';
import { publicUrl } from '../utils/publicUrl';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  keywords?: string;
  shortcut?: string;
  run: () => void;
}

const LEVELS = ['Outside', 'Body off', 'Systems', 'Parts', 'Moving'];

function resetView() {
  const v = useVehicleStore.getState();
  v.selectPart(null);
  v.isolatePart(null);
  v.setExplodeAmount(0);
  v.setDissectionLevel(0);
  if (v.sectionPlanes.enabled) v.setSectionPlanes({ enabled: false });
  useUIStore.getState().setCameraPreset('three_quarter');
}

/** Search for cars, parts and view commands (Ctrl or Cmd + K). Mounted once, in the site header. */
export function CommandPalette({ parts }: { parts?: AnatomyNode[] }) {
  const open = useUIStore((s) => s.commandPaletteOpen);
  const setOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const router = useRouter();
  const pathname = usePathname();
  const onCar = /^\/car\/[^/]+\/?$/.test(pathname);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [carNames, setCarNames] = useState<[id: string, make: string, model: string][]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const ui = useUIStore.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ui.setCommandPaletteOpen(!ui.commandPaletteOpen);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (!onCar || ui.commandPaletteOpen || e.metaKey || e.ctrlKey || e.altKey || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const v = useVehicleStore.getState();
      const key = e.key.toLowerCase();
      if (/^[1-5]$/.test(key)) v.setDissectionLevel((Number(key) - 1) as DissectionLevel);
      else if (key === 's') v.setSectionPlanes({ enabled: !v.sectionPlanes.enabled });
      else if (key === 'r') resetView();
      else if (key === ' ' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        useSimulationStore.getState().togglePlay();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCar]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    setQuery('');
    setIndex(0);
    inputRef.current?.focus();
    // Fetched on first use: car data never ships inside the page code
    if (!carNames.length) fetch(publicUrl('/car-index.json')).then((r) => r.json()).then(setCarNames).catch(() => {});
    return () => before?.focus?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    if (!open) return [];
    const v = useVehicleStore.getState();
    const ui = useUIStore.getState();
    const camera = (id: 'three_quarter' | 'front' | 'left' | 'top' | 'rear' | 'driver' | 'engine_bay' | 'wheel_brake', label: string, keywords = ''): PaletteAction => ({
      id: `cam-${id}`, group: 'Camera', label, keywords, run: () => {
        if (id === 'engine_bay' && v.dissectionLevel === 0) v.setDissectionLevel(1);
        useUIStore.getState().setCameraPreset(id);
      },
    });
    const tours: PaletteAction[] = [
      { id: 'route-compare', group: 'Guide', label: 'Compare engineering architectures', keywords: 'compare flat-6 inline-6 na turbo rwd awd ice ev transmission pdk manual', run: () => router.push('/compare') },
      ...(onCar
        ? [
            { id: 'tour-power', group: 'Guide', label: 'Tour: Power flow (combustion to wheels)', keywords: 'power flow torque combustion piston rod crankshaft pdk differential driveshaft wheels how does power travel', run: () => ui.setGuidedTour('power', 0) },
            { id: 'tour-air', group: 'Guide', label: 'Tour: Air, boost & exhaust path', keywords: 'air intake turbo boost exhaust manifold cooling battery thermal', run: () => ui.setGuidedTour('air', 0) },
            { id: 'tour-braking', group: 'Guide', label: 'Tour: Stopping & corner control', keywords: 'brake stopping caliper disc rotor suspension spring damper handling corner steering', run: () => ui.setGuidedTour('braking', 0) },
            { id: 'tour-aero', group: 'Guide', label: 'Tour: How the body makes downforce', keywords: 'aero aerodynamics downforce wing splitter diffuser airflow', run: () => ui.setGuidedTour('aero', 0) },
            { id: 'ov-intake', group: 'View', label: ui.activeOverlays.intakePath ? 'Hide intake airflow' : 'Show intake airflow', keywords: 'intake air induction plenum flow', run: () => ui.toggleOverlay('intakePath') },
            { id: 'ov-brake', group: 'View', label: ui.activeOverlays.brakingForces ? 'Hide braking forces' : 'Show braking force vectors', keywords: 'brake force deceleration vector', run: () => ui.toggleOverlay('brakingForces') },
            { id: 'ov-susp', group: 'View', label: ui.activeOverlays.suspensionArrows ? 'Hide suspension arrows' : 'Show suspension movement arrows', keywords: 'suspension compression jounce spring arrow', run: () => ui.toggleOverlay('suspensionArrows') },
          ]
        : []),
    ];
    const view: PaletteAction[] = onCar
      ? [
          ...LEVELS.map((label, i) => ({ id: `lvl-${i}`, group: 'View', label, shortcut: String(i + 1), run: () => v.setDissectionLevel(i as DissectionLevel) })),
          { id: 'section', group: 'View', label: v.sectionPlanes.enabled ? 'Stop cutting through the car' : 'Cut through the car', keywords: 'cutaway slice cross section tomography', shortcut: 'S', run: () => v.setSectionPlanes({ enabled: !v.sectionPlanes.enabled }) },
          { id: 'inspect', group: 'View', label: ui.inspectionMode ? 'Hide wireframe & axes' : 'Show wireframe, axes & envelope', keywords: 'wireframe axes bounding box dimensions inspect cad', run: () => ui.toggleInspectionMode() },
          { id: 'xray-engine', group: 'View', label: 'X-ray: solo engine / drive bay', keywords: 'x-ray xray only engine show engine inside motor battery', run: () => {
            const sys = (parts ?? []).some((p) => p.systemCode === '20') ? '20' : '25';
            v.setDissectionLevel(1);
            v.clearSystemFilters();
            v.toggleSystemFilter(sys);
          } },
          { id: 'xray-clear', group: 'View', label: 'X-ray: show all systems', keywords: 'show all reset layers xray', run: () => v.clearSystemFilters() },
          { id: 'reset', group: 'View', label: 'Start over', shortcut: 'R', run: resetView },
          camera('three_quarter', 'Three-quarter view'),
          camera('engine_bay', 'Engine / battery bay close-up', 'engine motor battery'),
          camera('wheel_brake', 'Wheel & brake assembly close-up', 'wheel brake disc caliper tyre'),
          camera('driver', 'Sit inside, in the driver\'s seat', 'interior cockpit cabin'),
          camera('front', 'Front view'),
          camera('left', 'Side view'),
          camera('rear', 'Rear view'),
          camera('top', 'Top view'),
        ]
      : [];
    const pages = [['/garage', 'Garage & compare', 'compare comparison catalog'], ['/coding-system', 'Part codes'], ['/about', 'How this works']].map(([href, label, keywords]) => ({ id: href, group: 'Page', label, keywords, run: () => router.push(href) }));
    const partActions = onCar ? (parts ?? []).map((p) => ({ id: `part-${p.id}`, group: 'Part', label: p.name, run: () => v.selectPart(p.id) })) : [];
    const cars = carNames.map(([id, make, model]) => ({ id: `car-${id}`, group: 'Car', label: `${make} ${model}`, run: () => router.push(`/car/${id}`) }));
    return [...tours, ...view, ...pages, ...cars, ...partActions];
  }, [open, onCar, parts, router, carNames]);

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return actions.filter((a) => a.group !== 'Part').slice(0, 26);
    const matches = actions.filter((a) => {
      const hay = `${a.group} ${a.label} ${a.keywords ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    if (matches.length > 0) return matches.slice(0, 40);
    // Natural-language fallback: match any meaningful keyword for phrases like "how does power reach the rear wheels"
    const stop = new Set(['how', 'does', 'the', 'to', 'a', 'an', 'of', 'in', 'me', 'show', 'is', 'from', 'and', 'for', 'my', 'on', 'with']);
    const meaningful = words.filter((w) => !stop.has(w) && w.length >= 3);
    if (!meaningful.length) return [];
    return actions
      .map((a) => {
        const hay = `${a.group} ${a.label} ${a.keywords ?? ''}`.toLowerCase();
        const score = meaningful.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
        return { a, score };
      })
      .filter((x) => x.score > 0)
      .sort((x, y) => y.score - x.score)
      .map((x) => x.a)
      .slice(0, 30);
  }, [actions, query]);

  useEffect(() => {
    listRef.current?.children[index]?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;

  const close = () => setOpen(false);
  const choose = (a?: PaletteAction) => {
    if (!a) return;
    close();
    a.run();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = Math.max(1, results.length);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(results[index]);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') e.preventDefault(); // the field is the only stop
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-scrim px-4 pt-[12vh] pointer-events-auto animate-fade" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="Search cars, parts and views" onClick={(e) => e.stopPropagation()} onKeyDown={onKeyDown} className="flex w-full max-w-xl flex-col border border-surface-border bg-surface font-sans animate-rise">
        <div className="flex items-center gap-3 border-b border-surface-border px-4">
          <Search size={16} aria-hidden className="shrink-0 text-ivory-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
            placeholder={onCar ? 'Find a car, a part or a view' : 'Find a car or a page'}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[index] ? `palette-${index}` : undefined}
            className="palette-input w-full bg-transparent py-4 text-base text-ivory placeholder:text-ivory-muted"
          />
          <button type="button" onClick={close} aria-label="Close search" className="p-1 text-ivory-muted transition-colors hover:text-ivory"><X size={16} /></button>
        </div>
        <ul id="palette-results" ref={listRef} role="listbox" className="max-h-[52vh] overflow-y-auto py-1">
          {results.map((a, i) => (
            <li key={a.id} id={`palette-${i}`} role="option" aria-selected={i === index} onClick={() => choose(a)} onMouseMove={() => setIndex(i)} className={`flex cursor-pointer items-center gap-4 px-4 py-2.5 text-[15px] ${i === index ? 'bg-surface-elevated text-ivory' : 'text-ivory-muted'}`}>
              <span className="w-16 shrink-0 text-xs text-ivory-muted">{a.group}</span>
              <span className="min-w-0 flex-1 truncate">{a.label}</span>
              {a.shortcut && <kbd className="border border-surface-border px-1.5 font-mono text-xs text-ivory-muted">{a.shortcut}</kbd>}
            </li>
          ))}
          {results.length === 0 && <li className="px-4 py-8 text-center text-[15px] text-ivory-muted">Nothing matches “{query}”. Try a marque or a part, such as brake.</li>}
        </ul>
      </div>
    </div>
  );
}
