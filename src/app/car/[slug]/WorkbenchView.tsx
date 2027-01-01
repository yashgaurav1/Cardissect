'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useQueryState, parseAsString, parseAsInteger, parseAsFloat } from 'nuqs';
import { SiteHeader } from '../../../components/SiteHeader';
import { WorkbenchControls } from '../../../components/WorkbenchControls';
import { PartsDrawer } from '../../../components/PartsDrawer';
import { PartBreadcrumbs } from '../../../components/PartBreadcrumbs';
import { DriverClusterDock } from '../../../components/DriverClusterDock';
import { MovingMechanismDock } from '../../../components/MovingMechanismDock';
import { GuidedTourDock } from '../../../components/GuidedTourDock';
import { FlowLegend } from '../../../components/FlowLegend';
import { useVehicleStore, DissectionLevel } from '../../../stores/vehicleStore';
import { useUIStore, CameraPreset } from '../../../stores/uiStore';
import { useSimulationStore } from '../../../stores/simulationStore';
import type { VehicleRecord, PartNode } from '../../../types/vehicle';
import Link from 'next/link';
import { StandInNotice } from '../../../components/StandInNotice';
import { CarTitle } from '../../../components/CarTitle';
import { ViewNotice } from '../../../components/ViewNotice';
import { levelFor, geometryKindFor } from '../../../data/partStories';
import { getApprovedModel } from '../../../data/approvedModels';
import { ArrowLeft } from 'lucide-react';
import { AnatomyNode, getAnatomyPath, findAnatomyNode, flattenAnatomyTree } from '../../../types/anatomy';
import { resolveSelectedPart } from '../../../utils/partResolver';
import { hasBlenderBody, hasMechanics } from '../../../vehicles/fleet/blenderBodies';
import { getFleetModel } from '../../../vehicles/fleet/fleetModel';
import { hasDedicatedModule } from '../../../vehicles/dedicated';
import { useEngineAudio } from '../../../audio/useEngineAudio';
import { getVehicleAudioConfig } from '../../../audio/EngineAudio';

/** The part panel arrives just after the page, so the first click on a part still opens it at once. */
const loadInspector = () => import('../../../components/PartInspector').then((m) => m.PartInspector);
const PartInspector = dynamic(loadInspector, { ssr: false });

export function WorkbenchView({ slug, vehicle }: { slug: string; vehicle: VehicleRecord }) {
  // nuqs URL State: Single source of truth for workbench parameters
  const [levelQuery, setLevelQuery] = useQueryState('level', parseAsInteger);
  const [partQuery, setPartQuery] = useQueryState('part', parseAsString);
  const [viewQuery, setViewQuery] = useQueryState('view', parseAsString);
  const [sectionQuery, setSectionQuery] = useQueryState('section', parseAsString);
  const [explodeQuery, setExplodeQuery] = useQueryState('explode', parseAsFloat);

  const { setActiveVehicle, selectedPartId, selectPart, isolatePart, dissectionLevel, setDissectionLevel, explodeAmount, setExplodeAmount, sectionPlanes, setSectionPlanes } = useVehicleStore();
  const { leftDockOpen, toggleLeftDock, cameraPreset, setCameraPreset } = useUIStore();

  const [sheet, setSheet] = useState<'parts' | 'inspector' | null>(null); // phones: what the sheet shows, if open
  const dockRef = useRef<HTMLDivElement>(null);
  const [windowWidth, setWindowWidth] = useState(1440);
  const [isClusterOpen, setIsClusterOpen] = useState(false);

  const parts = useMemo(() => vehicle?.partsTree || [], [vehicle]);
  const audioConfig = useMemo(() => getVehicleAudioConfig(slug, vehicle), [slug, vehicle]);
  useEngineAudio(audioConfig);
  // The 911 has its own anatomy; every other car uses the one built from its record.
  const dedicated = hasDedicatedModule(slug);
  const fleet = useMemo(() => (dedicated ? null : getFleetModel(vehicle)), [dedicated, vehicle]);
  const [porscheAnatomy, setPorscheAnatomy] = useState<AnatomyNode | null>(null);

  useEffect(() => {
    const t = setTimeout(loadInspector, 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (dedicated && !porscheAnatomy) {
      import('../../../vehicles/porsche-911-gt3-rs-992/anatomy.json').then((m) => {
        setPorscheAnatomy(m.default as unknown as AnatomyNode);
      });
    }
  }, [dedicated, porscheAnatomy]);

  const anatomyTree = fleet ? fleet.anatomy : porscheAnatomy;
  const partNodes = useMemo(() => (anatomyTree ? flattenAnatomyTree(anatomyTree).filter((n) => n.kind === 'part') : []), [anatomyTree]);
  const partsCount = partNodes.length || parts.length;
  const selectedPart = useMemo(() => resolveSelectedPart(selectedPartId, parts, anatomyTree), [parts, selectedPartId, anatomyTree]);
  const breadcrumbs = useMemo(() => (!selectedPartId || !anatomyTree ? [] : getAnatomyPath(anatomyTree, selectedPartId)), [selectedPartId, anatomyTree]);

  // Window resize tracking
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // The 3D view ends where the docked controls begin, whatever height they have
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const measure = () => useUIStore.setState({ bottomDockPx: Math.round(el.getBoundingClientRect().height) });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  // Sync active vehicle on load - only clear selection when slug changes to another car
  const lastSlugRef = useRef(slug);
  useEffect(() => {
    if (lastSlugRef.current !== slug) {
      lastSlugRef.current = slug;
      selectPart(null);
      isolatePart(null);
    }
    if (slug) {
      setActiveVehicle(slug, vehicle);
      useSimulationStore.getState().setActiveVehicleData(vehicle);
    }
  }, [slug, vehicle, setActiveVehicle, selectPart, isolatePart]);

  // Derived level for selection: when a part is picked that needs higher dissection
  const derivedLevel = useMemo(() => {
    if (!selectedPartId) return 0;
    return levelFor(selectedPartId);
  }, [selectedPartId]);

  // Ingest initial URL state into stores on mount or when slug / searchParams change
  const syncedSlugRef = useRef<string | null>(null);
  const isIngestingRef = useRef(false);

  // The address also changes when this page writes to it. Only a change from outside (a link, back and
  // forward) may set the view: re-reading our own half-written address undid what the visitor had just done.
  const seenUrl = useRef<Record<string, unknown>>({});
  const wroteUrl = useRef<Record<string, unknown>>({});

  useEffect(() => {
    const url: Record<string, unknown> = { part: partQuery, level: levelQuery, view: viewQuery, explode: explodeQuery, section: sectionQuery };
    const outside = Object.keys(url).some((k) => url[k] !== seenUrl.current[k] && url[k] !== wroteUrl.current[k]);
    seenUrl.current = url;
    if (syncedSlugRef.current === slug && !outside) return;
    wroteUrl.current = {};
    isIngestingRef.current = true;
    syncedSlugRef.current = slug;

    const s = useVehicleStore.getState();
    if (partQuery !== s.selectedPartId) {
      selectPart(partQuery || null);
    }
    const targetLevel = (levelQuery !== null ? levelQuery : partQuery ? levelFor(partQuery) : 0) as DissectionLevel;
    if (targetLevel !== s.dissectionLevel) {
      setDissectionLevel(targetLevel);
    }
    if (viewQuery && viewQuery !== useUIStore.getState().cameraPreset) {
      setCameraPreset(viewQuery as CameraPreset);
    }
    if (explodeQuery !== null) {
      if (explodeQuery !== s.explodeAmount) setExplodeAmount(explodeQuery);
    } else if (targetLevel === 2) {
      setExplodeAmount(0.45);
    } else if (targetLevel === 3) {
      setExplodeAmount(1.0);
    }
    if (sectionQuery === '1') {
      setSectionPlanes({ enabled: true });
    }

    // Not cleared on a re-run: that would leave the address unwritten for good
    setTimeout(() => {
      isIngestingRef.current = false;
    }, 50);
  }, [slug, partQuery, levelQuery, viewQuery, explodeQuery, sectionQuery, selectPart, setCameraPreset, setDissectionLevel, setExplodeAmount, setSectionPlanes]);

  // Escape goes back one step at a time: the part alone, then the selection, then the outside view.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      const s = useVehicleStore.getState();
      if (s.isolatedPartId) s.isolatePart(null);
      else if (s.selectedPartId) s.selectPart(null);
      else if (useUIStore.getState().cameraPreset === 'driver') useUIStore.getState().setCameraPreset('three_quarter');
      else if (s.dissectionLevel > 0) s.setDissectionLevel(0);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Picking a part opens the car far enough to see it; going back to a level that hides it lets it go.
  const steppedFor = useRef<string | null>(null);
  useEffect(() => {
    const picked = steppedFor.current !== selectedPartId;
    steppedFor.current = selectedPartId;
    if (derivedLevel <= dissectionLevel) return;
    if (picked) {
      setDissectionLevel(derivedLevel);
    } else {
      isolatePart(null);
      selectPart(null);
    }
  }, [selectedPartId, derivedLevel, dissectionLevel, setDissectionLevel, isolatePart, selectPart]);

  // Level 4 Moving kinematics: default plays the longitudinal run model through the gears
  useEffect(() => {
    const sim = useSimulationStore.getState();
    if (dissectionLevel === 4) {
      if (!sim.isPlaying && sim.manualRPM === null) sim.setPlaying(true);
    } else if (sim.isPlaying) {
      sim.setPlaying(false);
    }
  }, [dissectionLevel]);

  // Sync store state changes out to URL query (skip writes while ingesting or slug not synced)
  useEffect(() => {
    if (isIngestingRef.current || syncedSlugRef.current !== slug) return;
    if (selectedPartId !== (partQuery ?? null)) {
      wroteUrl.current.part = selectedPartId || null;
      setPartQuery(selectedPartId || null);
    }
  }, [selectedPartId, partQuery, setPartQuery, slug]);

  useEffect(() => {
    if (isIngestingRef.current || syncedSlugRef.current !== slug) return;
    const currentUrlLevel = levelQuery ?? 0;
    if (dissectionLevel !== currentUrlLevel) {
      wroteUrl.current.level = dissectionLevel > 0 ? dissectionLevel : null;
      setLevelQuery(dissectionLevel > 0 ? dissectionLevel : null);
    }
  }, [dissectionLevel, levelQuery, setLevelQuery, slug]);

  useEffect(() => {
    if (isIngestingRef.current || syncedSlugRef.current !== slug) return;
    if (explodeAmount > 0) {
      const rounded = Math.round(explodeAmount * 10) / 10;
      if (explodeQuery !== rounded) {
        wroteUrl.current.explode = rounded;
        setExplodeQuery(rounded);
      }
    } else if (explodeAmount === 0 && explodeQuery !== null) {
      wroteUrl.current.explode = null;
      setExplodeQuery(null);
    }
  }, [explodeAmount, explodeQuery, setExplodeQuery, slug]);

  // On phones the inspector lives in a sheet tab: show it when a part is picked (unless a guided tour is open).
  const guidedTourId = useUIStore((s) => s.guidedTourId);
  useEffect(() => {
    if (windowWidth < 768) {
      if (guidedTourId) {
        setSheet((s) => (s === 'inspector' ? null : s));
        return;
      }
      setSheet((s) => (selectedPartId ? 'inspector' : s === 'inspector' ? null : s));
    }
  }, [selectedPartId, windowWidth, guidedTourId]);

  // Mechanism view at level 3
  useEffect(() => {
    if (dissectionLevel === 3 && cameraPreset === 'three_quarter' && !viewQuery) {
      setCameraPreset('rear_three_quarter');
    } else if (dissectionLevel < 3 && cameraPreset === 'rear_three_quarter' && !viewQuery) {
      setCameraPreset('three_quarter');
    }
  }, [dissectionLevel, cameraPreset, viewQuery, setCameraPreset]);

  // At 1280 wide: enforce only one side panel open at any time
  useEffect(() => {
    if (windowWidth < 1366 && windowWidth >= 768) {
      if (selectedPartId && leftDockOpen) {
        useUIStore.setState({ leftDockOpen: false });
      }
    }
  }, [selectedPartId, leftDockOpen, windowWidth]);

  const handleTogglePartsDrawer = () => {
    if (windowWidth < 768) return setSheet((s) => (s === 'parts' ? null : 'parts'));
    if (windowWidth < 1366 && !leftDockOpen && selectedPartId) {
      selectPart(null);
    }
    toggleLeftDock();
  };

  if (!vehicle) {
    return (
      <div className="min-h-screen flex flex-col pointer-events-auto bg-background text-ivory">
        <SiteHeader />
        <main className="flex-1 flex flex-col items-center justify-center p-6 space-y-4">
          <h1 className="font-serif text-3xl">Vehicle not found</h1>
          <p className="text-sm text-ivory-muted">
            The requested vehicle slug does not exist in the registry.
          </p>
          <Link
            href="/garage"
            className="inline-flex items-center gap-2 px-4 py-2 border border-surface-border bg-surface-elevated text-xs font-mono uppercase text-ivory hover:border-titanium rounded-xs transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Return to Garage</span>
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col pointer-events-none select-none overflow-hidden">
      <h1 className="sr-only">{`${vehicle.make} ${vehicle.model} workbench`}</h1>
      {/* 1. Top Bar, 56px */}
      <SiteHeader standIn={getApprovedModel(slug)?.standIn ?? false} illustrative={!!fleet && !hasMechanics(slug)} parts={partNodes} />

      {/* 2. Middle Workspace Area (Canvas is pushed via GlobalCanvas bounds) */}
      <div className="flex-1 w-full flex items-stretch overflow-hidden relative">
        {/* Desktop Left Parts Hierarchy Drawer (320px) */}
        <div className="hidden md:flex h-full">
          <PartsDrawer anatomy={anatomyTree} hasStories={dedicated} isOpen={leftDockOpen} onClose={() => useUIStore.setState({ leftDockOpen: false })} />
        </div>

        {/* Center Space: transparent so GlobalCanvas shows through */}
        <div className="flex-1 relative pointer-events-none">
          <CarTitle slug={slug} vehicle={vehicle} hidden={!!selectedPartId || !!guidedTourId || cameraPreset === 'driver' || (windowWidth < 768 && !!sheet)} />
          <PartBreadcrumbs steps={breadcrumbs} />
          <FlowLegend />

          {selectedPartId && (fleet ? findAnatomyNode(anatomyTree, selectedPartId)?.geometry.source === 'none' : geometryKindFor(selectedPartId) === 'none') && (
            <div data-testid="not-modelled-note" className="absolute top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none" aria-live="polite">
              <div className="bg-surface border border-surface-border px-3.5 py-1.5 text-center">
                <p className="font-sans text-[13px] text-ivory">Not drawn in 3D</p>
                <p className="font-sans text-[13px] text-stone">{fleet ? 'This part is in the car\u2019s record, but the drawing has no shape for it' : 'The body model has no shape for this part'}</p>
              </div>
            </div>
          )}

          <ViewNotice slug={slug} carName={`${vehicle.make} ${vehicle.model}`} illustrative={fleet} ownBody={hasBlenderBody(slug)} ownMechanics={hasMechanics(slug)} hidden={dissectionLevel === 4 || cameraPreset === 'driver' || !!guidedTourId || (windowWidth < 768 && (!!sheet || !!selectedPartId))} />
        </div>

        {/* Desktop Right Component Inspector (320px, appears only when part selected) */}
        <div className="hidden md:flex h-full">
          {selectedPart && (
            <PartInspector part={selectedPart} onClose={() => selectPart(null)} />
          )}
        </div>
      </div>

      {/* 3. Everything docked below the 3D view: the phone sheet, then the controls */}
      <div ref={dockRef} className="w-full shrink-0 pointer-events-auto z-40">
        {sheet && (sheet === 'parts' || selectedPart) && (
          <div className="h-[46vh] w-full border-t border-surface-border bg-surface animate-from-below md:hidden">
            {sheet === 'parts' ? (
              <PartsDrawer anatomy={anatomyTree} hasStories={dedicated} isOpen onClose={() => setSheet(null)} />
            ) : (
              selectedPart && <PartInspector part={selectedPart} onClose={() => selectPart(null)} />
            )}
          </div>
        )}
        <div className="relative">
          {/* Guided Engineering Tour dock: stays mounted across mobile sheet toggles to prevent re-select loops */}
          <div className={sheet ? 'hidden md:block' : ''}>
            <GuidedTourDock />
          </div>
          {/* Moving: speed and run controls float over the view, just above the bar */}
          {dissectionLevel === 4 && !sheet && <MovingMechanismDock redlineRPM={vehicle?.engine?.redlineRPM?.value ?? 9000} />}
          <WorkbenchControls
            partsCount={partsCount}
            isPartsDrawerOpen={windowWidth < 768 ? sheet === 'parts' : leftDockOpen}
            onTogglePartsDrawer={handleTogglePartsDrawer}
            isClusterOpen={isClusterOpen}
            onToggleCluster={() => setIsClusterOpen(!isClusterOpen)}
          />
        </div>
      </div>

      {/* 5. Driver Cockpit Instrumentation Dock */}
      <DriverClusterDock isOpen={isClusterOpen} onClose={() => setIsClusterOpen(false)} />

    </div>
  );
}
