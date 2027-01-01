'use client';

import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Canvas } from '@react-three/fiber';
import { CameraControls, Grid } from '@react-three/drei';
import { EffectComposer, Bloom, ToneMapping, N8AO } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import CameraControlsImpl from 'camera-controls';
import { VehicleModel } from '../../../scene/VehicleModel';
import { ModelManifest } from '../../../types/modelManifest';
import { useVehicleStore } from '../../../stores/vehicleStore';
import { SiteHeader } from '../../../components/SiteHeader';
import { StudioLighting } from '../../../scene/StudioLighting';
import { publicUrl } from '../../../utils/publicUrl';

function LabModelContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get('slug') || 'car-concept';
  const viewParam = searchParams.get('view') || 'three_quarter_front';
  const emptyStage = searchParams.get('stage') === 'empty' || searchParams.get('hide_ui') === '1';

  const [manifest, setManifest] = useState<ModelManifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'nodes' | 'parts' | 'closures'>('parts');
  const controlsRef = useRef<CameraControlsImpl>(null);

  const {
    explodeAmount,
    setExplodeAmount,
    ghostOpacity,
    setGhostOpacity,
    dissectionLevel,
    setDissectionLevel,
    closures,
    toggleDoors,
    toggleBonnet,
    toggleEngineCover,
    selectedPartId,
    selectPart,
  } = useVehicleStore();

  useEffect(() => {
    fetch(publicUrl(`/models/${slug}/manifest.json`))
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}: Failed to load manifest for ${slug}`);
        return r.json();
      })
      .then((data) => setManifest(data))
      .catch((err) => setError(err.message));
  }, [slug]);

  // Adjust camera position based on viewParam
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const views: Record<string, [number, number, number]> = {
      three_quarter_front: [3.8, 1.35, 4.2],
      three_quarter_rear: [-3.8, 1.35, -4.2],
      side: [5.5, 1.2, 0],
      top: [0.01, 7.5, 0.01],
    };

    const targetPos = views[viewParam] || views.three_quarter_front;
    controls.setLookAt(targetPos[0], targetPos[1], targetPos[2], 0, 0.65, 0, false);
  }, [viewParam]);

  const viewPositions: Record<string, [number, number, number]> = {
    three_quarter_front: [3.8, 1.35, 4.2],
    three_quarter_rear: [-3.8, 1.35, -4.2],
    side: [5.5, 1.2, 0],
    top: [0.01, 7.5, 0.01],
  };
  const initialCamPos = viewPositions[viewParam] || viewPositions.three_quarter_front;

  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      {!emptyStage && <SiteHeader />}

      <main className={`flex-1 flex flex-col md:flex-row ${emptyStage ? 'h-screen' : 'h-[calc(100vh-56px)]'} overflow-hidden`}>
        {/* 3D Model Stage */}
        <div className="flex-1 relative bg-background">
          <Canvas
            shadows
            camera={{ position: initialCamPos, fov: 40, near: 0.1, far: 100 }}
            gl={{ antialias: true, stencil: true, powerPreference: 'high-performance' }}
          >
            <StudioLighting showReflectiveFloor={true} />

            {!emptyStage && (
              <Grid
                position={[0, -0.015, 0]}
                args={[20, 20]}
                cellSize={0.25}
                cellThickness={0.5}
                cellColor="#24211D"
                sectionSize={1.0}
                sectionThickness={1.0}
                sectionColor="#3A342C"
                fadeDistance={12}
              />
            )}

            {manifest && (
              <VehicleModel
                slug={slug}
                manifest={manifest}
              />
            )}

            <CameraControls
              ref={controlsRef}
              makeDefault
              minDistance={1.8}
              maxDistance={16.0}
              maxPolarAngle={Math.PI / 2 - 0.02}
              smoothTime={0.25}
              draggingSmoothTime={0.1}
            />

            <EffectComposer multisampling={0}>
              <Bloom
                intensity={0.4}
                luminanceThreshold={1.0}
                luminanceSmoothing={0.1}
              />
              <ToneMapping mode={ToneMappingMode.AGX} />
            </EffectComposer>
          </Canvas>

          {/* Model Status Card Overlay */}
          {!emptyStage && (
            <div className="absolute top-4 left-4 p-3 bg-surface border border-surface-border rounded-sm font-mono text-xs space-y-1">
              <div className="text-titanium uppercase tracking-wider font-semibold">
                Asset Lab · {slug}
              </div>
              {manifest && (
                <div className="text-ivory-muted text-[11px]">
                  {manifest.source.title} by {manifest.source.author} ({manifest.source.licence})
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar Inspector & Manifest Authoring Dock */}
        {!emptyStage && (
          <aside className="w-full md:w-96 bg-surface border-l border-surface-border flex flex-col overflow-hidden">
          {/* Controls Bar */}
          <div className="p-4 border-b border-surface-border space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ivory-muted uppercase tracking-wider">Explode</span>
              <span className="text-titanium font-semibold">{Math.round(explodeAmount * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={explodeAmount}
              onChange={(e) => setExplodeAmount(parseFloat(e.target.value))}
              className="w-full accent-titanium"
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-ivory-muted uppercase tracking-wider">Ghost X-Ray</span>
              <span className="text-titanium font-semibold">
                {dissectionLevel > 0 ? 'Active' : `${Math.round((1 - ghostOpacity) * 100)}%`}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setDissectionLevel(dissectionLevel === 0 ? 1 : 0)}
                className={`flex-1 py-1.5 px-3 rounded-sm border text-[11px] uppercase tracking-wider transition-colors ${
                  dissectionLevel > 0
                    ? 'bg-surface-elevated border-titanium text-titanium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {dissectionLevel > 0 ? 'Disable Ghost' : 'Enable Ghost'}
              </button>
            </div>
          </div>

          {/* Closures Controls */}
          <div className="p-4 border-b border-surface-border space-y-3 font-mono text-xs">
            <span className="text-ivory-muted uppercase tracking-wider block">Kinematic Closures</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={toggleDoors}
                className="py-1.5 px-2 bg-surface-elevated hover:bg-surface border border-surface-border text-ivory text-[11px] rounded-sm transition-colors"
              >
                Doors: {closures.doors > 0 ? 'Open' : 'Closed'}
              </button>
              <button
                onClick={toggleBonnet}
                className="py-1.5 px-2 bg-surface-elevated hover:bg-surface border border-surface-border text-ivory text-[11px] rounded-sm transition-colors"
              >
                Bonnet: {closures.bonnet > 0 ? 'Open' : 'Closed'}
              </button>
              <button
                onClick={toggleEngineCover}
                className="col-span-2 py-1.5 px-2 bg-surface-elevated hover:bg-surface border border-surface-border text-ivory text-[11px] rounded-sm transition-colors"
              >
                Rear Deck / Engine: {closures.engineCover > 0 ? 'Open' : 'Closed'}
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-surface-border font-mono text-xs">
            <button
              onClick={() => setActiveTab('parts')}
              className={`flex-1 py-2.5 text-center uppercase tracking-wider transition-colors ${
                activeTab === 'parts'
                  ? 'bg-surface-elevated text-titanium font-semibold border-b-2 border-titanium'
                  : 'text-ivory-muted hover:text-ivory'
              }`}
            >
              Parts ({manifest?.parts.length || 0})
            </button>
            <button
              onClick={() => setActiveTab('nodes')}
              className={`flex-1 py-2.5 text-center uppercase tracking-wider transition-colors ${
                activeTab === 'nodes'
                  ? 'bg-surface-elevated text-titanium font-semibold border-b-2 border-titanium'
                  : 'text-ivory-muted hover:text-ivory'
              }`}
            >
              Roles
            </button>
          </div>

          {/* Parts List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs">
            {error && <div className="text-titanium-bright p-2 bg-surface-elevated border border-surface-border">{error}</div>}

            {activeTab === 'parts' && manifest && (
              <div className="space-y-2">
                {manifest.parts.map((p) => {
                  const isSelected = selectedPartId === p.partId;
                  return (
                    <div
                      key={p.partId}
                      onClick={() => selectPart(isSelected ? null : p.partId)}
                      className={`p-2.5 rounded-sm border cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-surface-elevated border-titanium text-titanium'
                          : 'bg-surface hover:bg-surface-elevated border-surface-border text-ivory'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{p.partId}</span>
                        <span className="text-[10px] text-ivory-muted">Ch. {p.systemCode}</span>
                      </div>
                      <div className="text-[10px] text-ivory-muted mt-1 truncate">
                        Nodes: {p.nodeNames.join(', ')}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'nodes' && manifest && (
              <div className="space-y-3">
                {Object.entries(manifest.roles).map(([role, nodes]) => (
                  <div key={role} className="p-2.5 bg-surface border border-surface-border rounded-sm">
                    <span className="text-titanium uppercase font-semibold text-[11px] block">
                      {role} ({nodes.length})
                    </span>
                    <p className="text-[10px] text-ivory-muted mt-1 break-words">
                      {nodes.join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}
      </main>
    </div>
  );
}

export function LabModelView() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background text-ivory flex items-center justify-center font-mono text-xs">
          Loading 3D asset inspection laboratory...
        </div>
      }
    >
      <LabModelContent />
    </Suspense>
  );
}
