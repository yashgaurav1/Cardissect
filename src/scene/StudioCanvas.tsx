'use client';

import React, { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Bvh, CameraControls, Grid } from '@react-three/drei';
import CameraControlsImpl from 'camera-controls';
import { StudioLighting } from './StudioLighting';
import { STUDIO_BG_HEX, useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { MeasurementOverlay } from './MeasurementOverlay';
import { Hotspots } from './Hotspots';
import { SectionCutPlaneVisualizer } from './SectionCutPlaneVisualizer';
import { EngineeringFlows } from './EngineeringFlows';
import { InspectionOverlay } from './InspectionOverlay';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { CameraRig, TurntableHandler } from './CameraRig';
import { guardDrags } from './dragGuard';
import { InsideView } from './InsideView';
import { SectionController } from './SectionController';
import { QualityProvider, useCurrentTier } from './QualityProvider';
import { handleCanvasCreated } from './DebugHooks';
import { DemandRenderController } from './DemandRenderController';
import { getVehicleModule, hasDedicatedModule } from '../vehicles';
import { visibleHits } from './visibleHits';
import { PICK_ONLY_LAYER } from '../generators/MergedWhenIdle';

interface StudioCanvasProps {
  children?: React.ReactNode;
  /** Slug of the car whose model to show; null shows an empty stage. */
  modelSlug?: string | null;
  /** Landing frames the car to the right of the hero copy on wide screens. */
  framing?: 'landing' | 'workbench';
  /** Accessible label describing the 3D canvas element itself */
  ariaLabel?: string;
}

export function StudioCanvas({ children, modelSlug = null, framing = 'workbench', ariaLabel }: StudioCanvasProps) {
  const orthographic = useUIStore((s) => s.orthographic);
  const studioBackdrop = useUIStore((s) => s.studioBackdrop);
  const activeOverlays = useUIStore((s) => s.activeOverlays);
  const turntableActive = useUIStore((s) => s.turntableActive);
  const allowUnderside = useVehicleStore((s) => s.dissectionLevel >= 1);
  const controlsRef = useRef<CameraControlsImpl>(null);

  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => (stage.current ? guardDrags(stage.current) : undefined), []);

  const tier = useCurrentTier();
  const vehicleModule = getVehicleModule(modelSlug);

  return (
    <div ref={stage} className="absolute inset-0 w-full h-full pointer-events-auto">
      <Canvas
        frameloop="demand"
        shadows={false}
        orthographic={orthographic}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          stencil: true,
          depth: true,
          localClippingEnabled: true,
          toneMapping: THREE.AgXToneMapping,
          preserveDrawingBuffer: true,
        }}
        camera={
          orthographic
            ? {
                position: [5.9, 1.45, -6.7],
                zoom: 120,
                near: 0.1,
                far: 100,
              }
            : {
                position: [5.9, 1.45, -6.7],
                fov: 27,
                near: 0.1,
                far: 100,
              }
        }
        dpr={tier.dpr}
        onCreated={(state) => {
          state.setEvents({ filter: visibleHits });
          state.raycaster.layers.enable(PICK_ONLY_LAYER); // merged part groups keep their part meshes here
          handleCanvasCreated(state, { ariaLabel });
        }}
      >
        <Suspense fallback={null}>
          <QualityProvider>
            {framing === 'workbench' && <InsideView controlsRef={controlsRef} slug={modelSlug} />}
            <CameraRig controlsRef={controlsRef} framing={framing} modelSlug={modelSlug} />
            <SectionController />
            <SectionCutPlaneVisualizer />
            <StudioLighting showRoom={framing === 'workbench'} />
            {/* Match WebGL clear background explicitly so switching environments updates immediately */}
            {framing === 'workbench' && (
              <color attach="background" args={[STUDIO_BG_HEX[studioBackdrop]]} />
            )}

            {/* Atelier Ground Grid */}
            {activeOverlays.groundGrid && (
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
                fadeStrength={1.5}
              />
            )}

            {/* Vehicle assembly: dynamically resolved by slug via vehicle module registry */}
            <group position={[0, 0, 0]}>
              {children ||
                (vehicleModule ? (
                  <Bvh firstHitOnly>
                    <ModelErrorBoundary label={modelSlug ?? 'vehicle'}>
                      <group name="Vehicle_Assembly">
                        <vehicleModule.Generators />
                      </group>
                    </ModelErrorBoundary>
                  </Bvh>
                ) : null)}

              {/* Dimensional Callouts, Hotspots, and Schematic Flow Paths */}
              <MeasurementOverlay />
              {framing === 'workbench' && modelSlug && <Hotspots />}
              {framing === 'workbench' && modelSlug && <EngineeringFlows />}
              {framing === 'workbench' && modelSlug && <InspectionOverlay />}
            </group>

            {/* Kinetic Camera Controls */}
            <DemandRenderController />
            <CameraControls
              ref={(c) => {
                (controlsRef as React.MutableRefObject<CameraControlsImpl | null>).current = c;
                if (typeof window !== 'undefined' && c) {
                  (window as any).__cardissect_controls = c;
                  if ((window as any).__r3f) {
                    (window as any).__r3f.controls = c;
                  }
                }
              }}
              makeDefault
              minDistance={0.15}
              maxDistance={20.0}
              maxPolarAngle={allowUnderside ? Math.PI - 0.08 : Math.PI / 2 + 0.14}
              smoothTime={0.36}
              draggingSmoothTime={0.1}
            />
            <TurntableHandler controlsRef={controlsRef} turntableActive={turntableActive} />
          </QualityProvider>
        </Suspense>
      </Canvas>
    </div>
  );
}
