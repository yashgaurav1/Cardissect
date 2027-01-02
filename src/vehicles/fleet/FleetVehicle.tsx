'use client';

import React, { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useSimulationStore } from '../../stores/simulationStore';
import { getFleetModel, type FleetModel } from './fleetModel';
import { buildShape } from './fleetGeometry';
import { buildSeams } from './fleetSeams';
import type { FleetPart } from './fleetTypes';
import { buildBatches, classifyParts, normalizeGeometryForBatch } from './fleetBatches';
import { displayCrankSpeed, smoothDamp } from './engineMotion';
import { turnWithEngine } from './partMotion';
import { dressForMechanics, mechanicsInPartFrame, useBlenderMechanics, type BlenderMechanics } from './blenderMechanics';
import { isLightStudio, useUIStore } from '../../stores/uiStore';
import { createFresnelGhostMaterial, ghostColours } from '../../scene/ghostMaterial';
import { createFleetMaterials, disposeFleetMaterials } from './fleetMaterials';
import { fleetPaint } from './carStyle';
import { cockpitStyle } from '../cockpit/cockpitStyle';
import { heldInSeat, inCabin } from './cabinSkin';
import { useCabinSkin } from './useCabinSkin';
import { ASIDE, AXLES, CASING, MODELLED_CASING, RUNNING, SETTLE } from './levelRules';
import { blenderBodyOf, hasBlenderBody, hasMechanics, isBodywork } from './blenderBodies';
import { bodyMaterials, UNSEEN, createClearGlass, inPartFrame, paintedShell, useBlenderBody, type BlenderBody } from './blenderBody';
import { XrayShell } from './XrayShell';
import { relatedParts } from './relatedParts';

/** The dressed cabin loads when someone sits inside. */
const SeatedCabin = lazy(() => import('../cockpit/SeatedCabin'));

/** Every car but the 911: its own Blender body around an illustrative layout of the parts inside. */
export function FleetVehicle({ displayOnly = false }: { displayOnly?: boolean } = {}) {
  const record = useVehicleStore((s) => s.vehicleData);
  if (!record) return null;
  const props = { model: getFleetModel(record), paint: fleetPaint(record.id), displayOnly };
  if (hasMechanics(record.id)) return <FullyModelledAssembly key={record.id} {...props} />;
  return hasBlenderBody(record.id) ? <ModelledFleetAssembly key={record.id} {...props} /> : <FleetAssembly {...props} />;
}

function ModelledFleetAssembly(props: Omit<FleetAssemblyProps, 'body'>) {
  return <FleetAssembly {...props} body={useBlenderBody(props.model.slug)} />;
}

function FullyModelledAssembly(props: Omit<FleetAssemblyProps, 'body' | 'mechanics'>) {
  return <FleetAssembly {...props} body={useBlenderBody(props.model.slug)} mechanics={useBlenderMechanics(props.model.slug)} />;
}

interface FleetAssemblyProps {
  model: FleetModel;
  paint: string;
  displayOnly: boolean;
  /** Bodywork and wing modelled in Blender, in place of the generated ones. */
  body?: BlenderBody;
  /** Mechanical parts modelled one by one, in place of the generic shapes. */
  mechanics?: BlenderMechanics;
}

/** `displayOnly`: shown inside a car with its own module, so it takes no clicks and publishes no anatomy. */
function FleetAssembly({ model, paint, displayOnly, body, mechanics }: FleetAssemblyProps) {
  const invalidate = useThree((s) => s.invalidate);
  const level = useVehicleStore((s) => s.dissectionLevel);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const selectPart = useVehicleStore((s) => s.selectPart);

  // Body off: a tinted x-ray shell in the car's own paint, with a rim that reads on either backdrop
  const isWhite = useUIStore((s) => isLightStudio(s.studioBackdrop));
  const inspectionMode = useUIStore((s) => s.inspectionMode);
  const activeSystemFilters = useVehicleStore((s) => s.activeSystemFilters);
  const xray = useMemo(() => createFresnelGhostMaterial(0.5, ...ghostColours(isWhite, paint)), [isWhite, paint]);
  useEffect(() => () => xray.dispose(), [xray]);

  // Sitting inside: the cabin gets its trim and the windows are cut out of the body (see InsideView)
  const seated = useUIStore((s) => s.cameraPreset === 'driver') && !displayOnly && level === 1 && (!(isolatedPartId ?? selectedPartId) || heldInSeat(model.parts, isolatedPartId ?? selectedPartId));

  // Build indexed geometries with uniform [position, normal, uv] attributes
  const geometries = useMemo(() => model.parts.map((p) => {
    const made = isBodywork(p) ? body?.parts.get(p.genericId ?? p.id) : undefined;
    if (made) return inPartFrame(made.geometry, p);
    return mechanics ? mechanicsInPartFrame(mechanics, p) : normalizeGeometryForBatch(buildShape(p.shape));
  }), [model, body, mechanics]);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);

  const seams = useMemo(() => (body ? null : buildSeams(model.parts)), [model, body]);
  useEffect(() => () => seams?.dispose(), [seams]);
  const materials = useMemo(() => {
    const made = createFleetMaterials(paint, isWhite);
    if (mechanics) dressForMechanics(made);
    return made;
  }, [paint, isWhite, mechanics]);
  const clearGlass = useMemo(createClearGlass, []);
  useEffect(() => () => clearGlass.dispose(), [clearGlass]);
  const finishOf = (p: FleetPart, plain: THREE.Material, paint: THREE.Material = materials.paint): THREE.Material | THREE.Material[] => {
    const made = body?.parts.get(p.genericId ?? p.id);
    return made ? bodyMaterials(made.materials, { paint, glass: clearGlass }) : plain;
  };

  useEffect(() => () => disposeFleetMaterials(materials), [materials]);

  const { mechParts, carbonParts, metalParts, tyreParts, bodyParts, glassParts, aeroParts, partToMechIndex, partToCarbonIndex, partToMetalIndex, partToTyreIndex } = useMemo(() => classifyParts(model.parts, !!body, mechanics?.ids), [model, body, mechanics]);
  const { solidBM, dimBM, carbonBM, carbonDimBM, metalBM, metalDimBM, tyreBM, tyreDimBM } = useMemo(
    () => buildBatches(mechParts, carbonParts, metalParts, tyreParts, geometries, materials, mechanics?.ids),
    [mechParts, carbonParts, metalParts, tyreParts, geometries, materials, mechanics]
  );

  useEffect(() => () => {
    [solidBM, dimBM, carbonBM, carbonDimBM, metalBM, metalDimBM, tyreBM, tyreDimBM].forEach((b) => b.dispose());
  }, [solidBM, dimBM, carbonBM, carbonDimBM, metalBM, metalDimBM, tyreBM, tyreDimBM]);

  useEffect(() => {
    if (displayOnly) return;
    Object.assign(window, { __cardissect_anatomy_index: null, __cardissect_fleet_model: model });
  }, [model, displayOnly]);

  // Render on demand: wake loop on state change
  useEffect(() => {
    const a = useVehicleStore.subscribe(() => invalidate());
    const b = useSimulationStore.subscribe(() => invalidate());
    return () => { a(); b(); };
  }, [invalidate]);

  useEffect(() => {
    for (const m of [materials.solid, materials.paint, materials.trim, materials.metal]) m.wireframe = inspectionMode;
    invalidate();
  }, [inspectionMode, materials, invalidate]);

  const relatedSet = useMemo(() => relatedParts(model, selectedPartId), [selectedPartId, model]);

  useEffect(() => { invalidate(); }, [invalidate, seated, model, level, selectedPartId, isolatedPartId, hiddenPartIds, activeSystemFilters, inspectionMode]);

  const crank = useRef(0);
  const wheel = useRef(0);
  const initExp = useVehicleStore.getState().explodeAmount;
  const initSys = Math.min(1, initExp / 0.45);
  const initPart = Math.max(0, (initExp - 0.45) / 0.55);
  const getInitPos = (p: FleetPart): [number, number, number] => [
    p.pos[0] + p.sys[0] * initSys + p.part[0] * initPart,
    p.pos[1] + p.sys[1] * initSys + p.part[1] * initPart,
    p.pos[2] + p.sys[2] * initSys + p.part[2] * initPart,
  ];
  const currentPositions = useRef<THREE.Vector3[]>(model.parts.map((p) => new THREE.Vector3(...getInitPos(p))));
  const velocities = useRef(model.parts.map(() => [{ v: 0 }, { v: 0 }, { v: 0 }]));
  const proxies = useRef<(THREE.Mesh | null)[]>([]);
  const bodyMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const selectedProxyRef = useRef<THREE.Mesh | null>(null);
  const reducedMotion = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  // Update batch matrices and visibilities in useFrame
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const v = useVehicleStore.getState();
    const e = v.explodeAmount;
    const sysK = Math.min(1, e / 0.45);
    const partK = Math.max(0, (e - 0.45) / 0.55);
    const sim = useSimulationStore.getState() as any;
    const running = v.dissectionLevel === 4 && sim.manualCrankDeg === null && (sim.isPlaying || sim.isDraggingRPM || sim.manualRPM !== null);

    if (v.dissectionLevel === 4 && sim.manualCrankDeg !== null) {
      crank.current = THREE.MathUtils.degToRad(sim.manualCrankDeg);
    } else if (running) {
      const spd = sim.playbackSpeed || 1;
      crank.current += displayCrankSpeed(sim.manualRPM ?? sim.telemetry?.engineRPM ?? 900) * dt * spd;
      wheel.current -= (0.3 + 1.2 * Math.min(1, (sim.telemetry?.speedKMH ?? 40) / 320)) * Math.PI * 2 * dt * spd;
    }

    let moving = false;
    const [scratchMat, scratchPos] = [new THREE.Matrix4(), new THREE.Vector3()];
    const scratchRot = new THREE.Euler();
    const scratchQuat = new THREE.Quaternion();
    const scratchScale = new THREE.Vector3(1, 1, 1);

    model.parts.forEach((p, i) => {
      let tx = p.pos[0] + p.sys[0] * sysK + p.part[0] * partK;
      let ty = p.pos[1] + p.sys[1] * sysK + p.part[1] * partK;
      let tz = p.pos[2] + p.sys[2] * sysK + p.part[2] * partK;

      scratchRot.set(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
      scratchQuat.setFromEuler(scratchRot);
      scratchPos.set(tx, ty, tz);
      const m = p.motion;
      if (m && v.dissectionLevel === 4) {
        turnWithEngine(p, crank.current, wheel.current, scratchPos, scratchQuat);
        ({ x: tx, y: ty, z: tz } = scratchPos);
      }

      const isQA = typeof window !== 'undefined' && ((window as any).__QA_MODE__ === true || (window as any).__cardissect_qa === true);
      const curr = currentPositions.current[i];
      if (isQA || reducedMotion || (v.dissectionLevel === 4 && (m?.role === 'piston' || m?.role === 'rod' || m?.role === 'valve'))) {
        curr.set(tx, ty, tz);
      } else {
        const vel = velocities.current[i];
        const time = SETTLE[p.system] ?? 0.34; // systems leave and land a beat apart
        const nx = smoothDamp(curr.x, tx, vel[0], time, dt);
        const ny = smoothDamp(curr.y, ty, vel[1], time, dt);
        const nz = smoothDamp(curr.z, tz, vel[2], time, dt);
        if (Math.abs(nx - tx) + Math.abs(ny - ty) + Math.abs(nz - tz) > 2e-4) moving = true;
        curr.set(nx, ny, nz);
      }

      scratchPos.copy(curr);
      scratchMat.compose(scratchPos, scratchQuat, scratchScale);

      // Determine visibility
      const isBody = p.system === '15';
      const ownMesh = isBody || (!!body && isBodywork(p)); // drawn by itself, not in a batch
      const isHidden = v.hiddenPartIds.includes(p.id) || (p.recordId ? v.hiddenPartIds.includes(p.recordId) : false);
      const filterBlocks = v.activeSystemFilters.length > 0 && !v.activeSystemFilters.includes(p.system);
      let isVisible: boolean;
      if (isHidden) isVisible = false;
      else if (seated) isVisible = p.system === '10' && inCabin(p); // the dressed cabin takes their place
      else if (isolatedPartId) isVisible = p.id === isolatedPartId;
      else if (filterBlocks) isVisible = false;
      else if (level === 0) isVisible = isBody || (!!body && p.system === '80' && !poking.has(p.genericId ?? p.id)) || p.system === '55' || p.system === '65' || (p.system === '50' && p.assembly.endsWith('corner')) || (!body && p.system === '35' && p.id.startsWith('35-40-')); // a modelled body has its own tailpipes
      else if (level === 4) isVisible = (RUNNING.has(p.system) && !AXLES.test(p.assembly) && !ASIDE.test(p.name)) || (electricOnly && p.system === '55') || p.id === selectedPartId;
      else isVisible = !isBody || level === 1;

      const isSelected = p.id === selectedPartId;
      const isRelated = relatedSet.has(p.id);
      // Moving: casings turn see-through; selecting a part keeps connected dependencies solid in 3D.
      const isCasing = level === 4 && !isolatedPartId && (CASING.test(p.baseName ?? p.name) || (!!mechanics && MODELLED_CASING.test(p.name)));
      const isDimmed = (selectedPartId !== null && !isSelected && !isRelated && level >= 1 && !seated) || isCasing;

      // Update proxy mesh for camera framing and QA bounding boxes
      const proxy = proxies.current[i];
      if (proxy) {
        proxy.position.copy(scratchPos);
        proxy.quaternion.copy(scratchQuat);
        proxy.updateMatrix();
        proxy.updateMatrixWorld(true);
      }

      // Update BatchedMesh instance
      if (p.shape.kind === 'tyre') {
        const tIdx = partToTyreIndex[p.id];
        if (tIdx !== undefined) {
          tyreBM.setMatrixAt(tIdx, scratchMat);
          tyreDimBM.setMatrixAt(tIdx, scratchMat);
          tyreBM.setVisibleAt(tIdx, isVisible && !isDimmed);
          tyreDimBM.setVisibleAt(tIdx, isVisible && isDimmed);
        }
      } else if (!ownMesh) {
        const pair: [THREE.BatchedMesh, THREE.BatchedMesh, number | undefined] =
          partToCarbonIndex[p.id] !== undefined
            ? [carbonBM, carbonDimBM, partToCarbonIndex[p.id]]
            : partToMetalIndex[p.id] !== undefined
              ? [metalBM, metalDimBM, partToMetalIndex[p.id]]
              : [solidBM, dimBM, partToMechIndex[p.id]];
        if (pair[2] !== undefined) {
          pair[0].setMatrixAt(pair[2], scratchMat);
          pair[1].setMatrixAt(pair[2], scratchMat);
          pair[0].setVisibleAt(pair[2], isVisible && !isDimmed && !isSelected);
          pair[1].setVisibleAt(pair[2], isVisible && isDimmed && !isSelected);
        }
      } else {
        const bMesh = bodyMeshRefs.current[i];
        if (bMesh) {
          bMesh.position.copy(scratchPos);
          bMesh.quaternion.copy(scratchQuat);
          if (!isBody) bMesh.visible = isVisible;
        }
      }

      // Update dedicated selected mesh position if this is the selected part
      if (isSelected && selectedProxyRef.current) {
        selectedProxyRef.current.position.copy(scratchPos);
        selectedProxyRef.current.quaternion.copy(scratchQuat);
      }
    });

    if (moving || running) state.invalidate();
  });

  const handlePointerDown = (ev: any, partList: { part: FleetPart }[]) => {
    ev.stopPropagation();
    const batchId = ev.batchId;
    if (batchId !== undefined && partList[batchId]) {
      const partId = partList[batchId].part.id;
      selectPart(partId === selectedPartId ? null : partId);
    }
  };

  const selectedPartObj = useMemo(() => {
    if (!selectedPartId) return null;
    const idx = model.parts.findIndex((p) => p.id === selectedPartId);
    if (idx === -1) return null;
    return { part: model.parts[idx], geometry: geometries[idx] };
  }, [selectedPartId, model, geometries]);

  const poking = useMemo(() => new Set(blenderBodyOf(model.slug)?.poke), [model]);
  const electricOnly = useMemo(() => !model.parts.some((p) => p.system === '20'), [model]); // no engine: show the wheels turning
  const envelope = useMemo(() => model.parts.findIndex((p) => p.shape.kind === 'body'), [model]);
  const painted = useMemo(() => (body ? paintedShell(body) : null), [body]);
  useEffect(() => () => painted?.dispose(), [painted]);
  const skin = useCabinSkin(seated, body, geometries[envelope], model.parts, materials.paint, cockpitStyle(model.slug).lining);

  const hiddenSet = useMemo(() => new Set(hiddenPartIds), [hiddenPartIds]);
  const bodyVisible = isolatedPartId
    ? model.parts.find((p) => p.id === isolatedPartId)?.system === '15' && !hiddenSet.has(isolatedPartId)
    : level === 0;

  const pointerEvents = (parts: any) => displayOnly ? {} : ({
    onClick: (ev: any) => handlePointerDown(ev, parts),
    onPointerOver: (ev: any) => { ev.stopPropagation(); document.body.style.cursor = 'pointer'; },
    onPointerOut: () => { document.body.style.cursor = ''; },
  });

  return (
    <group name="Fleet_Assembly">
      {/* Invisible proxies: 0 draw calls, provide targetObj & bounding boxes for QA & CameraRig */}
      <group name="Fleet_Proxies" visible={false}>
        {model.parts.map((p, i) => (
          <mesh
            key={p.id}
            name={p.id}
            position={getInitPos(p)}
            userData={{ partId: p.id, systemCode: p.system }}
            geometry={geometries[i]}
            ref={(el) => { proxies.current[i] = el; }}
          />
        ))}
      </group>

      {/* Batched Mechanical & Tyres */}
      <primitive object={solidBM} {...pointerEvents(mechParts)} />
      <primitive object={dimBM} {...pointerEvents(mechParts)} />
      <primitive object={carbonBM} {...pointerEvents(carbonParts)} />
      <primitive object={carbonDimBM} {...pointerEvents(carbonParts)} />
      <primitive object={metalBM} {...pointerEvents(metalParts)} />
      <primitive object={metalDimBM} {...pointerEvents(metalParts)} />
      <primitive object={tyreBM} {...pointerEvents(tyreParts)} />
      <primitive object={tyreDimBM} {...pointerEvents(tyreParts)} />

      {/* Body Envelopes (clearcoat paint at level 0, ghost at level 1) */}
      {bodyVisible && bodyParts.filter(({ part }) => !hiddenSet.has(part.id)).map(({ part, originalIndex }) => (
        <mesh
          key={`${part.id}-${level === 1 ? 'ghost' : 'paint'}`}
          ref={(el) => { bodyMeshRefs.current[originalIndex] = el; }}
          geometry={geometries[originalIndex]}
          material={level !== 0 && !body ? xray : finishOf(part, materials[part.finish ?? 'paint'])}
          onClick={(ev) => {
            if (level === 1) return;
            ev.stopPropagation();
            selectPart(part.id === selectedPartId ? null : part.id);
          }}
          {...(level === 1 ? { raycast: () => null } : {})}
        />
      ))}

      {bodyVisible && level === 0 && !isolatedPartId && seams && <mesh name="Shut_Lines" geometry={seams} material={materials.seam} raycast={() => null} />}

      {skin?.geometry && [skin.lining, skin.outside].map((m) => <mesh key={m.uuid} name="Cabin_Skin" geometry={skin.geometry!} material={m} raycast={() => null} />)}

      {seated && <Suspense fallback={null}><SeatedCabin model={model} paint={materials.paint.color} onPick={selectPart} picked={isolatedPartId ?? selectedPartId} /></Suspense>}

      <XrayShell geometry={painted ?? geometries[envelope]} material={xray} level={level} reducedMotion={reducedMotion} hidden={seated || !!isolatedPartId || !!selectedPartId} />

      {/* Modelled wings and aero stay with the car at every level */}
      {aeroParts.filter(({ part }) => !hiddenSet.has(part.id)).map(({ part, originalIndex }) => (
        <mesh
          key={part.id}
          ref={(el) => { bodyMeshRefs.current[originalIndex] = el; }}
          geometry={geometries[originalIndex]}
          material={level >= 1 && selectedPartId && selectedPartId !== part.id ? materials.dim : finishOf(part, materials.trim, level === 1 && !selectedPartId && !isolatedPartId ? UNSEEN : undefined)}
          {...(displayOnly ? {} : { onClick: (ev: any) => { ev.stopPropagation(); selectPart(part.id === selectedPartId ? null : part.id); } })}
        />
      ))}

      {/* Glasshouse (transmissive glass at level 0, ghost at level 1) */}
      {bodyVisible && glassParts.filter(({ part }) => !hiddenSet.has(part.id)).map(({ part, originalIndex }) => (
        <mesh
          key={`${part.id}-${level === 1 ? 'ghost' : 'glass'}`}
          ref={(el) => { bodyMeshRefs.current[originalIndex] = el; }}
          geometry={geometries[originalIndex]}
          material={level === 0 || body ? finishOf(part, materials.glass) : materials.ghost}
          onClick={(ev) => {
            if (level === 1) return;
            ev.stopPropagation();
            selectPart(part.id === selectedPartId ? null : part.id);
          }}
          {...(level === 1 ? { raycast: () => null } : {})}
        />
      ))}

      {/* Dedicated Highlight Mesh for Selected Part (1 draw call) */}
      {selectedPartObj && (!seated || selectedPartObj.part.system === '10') && (
        <mesh
          ref={selectedProxyRef}
          name={selectedPartId ?? undefined}
          position={getInitPos(selectedPartObj.part)}
          userData={{ partId: selectedPartId }}
          geometry={selectedPartObj.geometry}
          material={materials.selected}
          onClick={(ev) => { ev.stopPropagation(); selectPart(null); }}
        />
      )}
    </group>
  );
}
