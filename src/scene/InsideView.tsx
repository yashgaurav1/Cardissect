'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import CameraControlsImpl from 'camera-controls';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import type { VehicleRecord } from '../types/vehicle';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { createBodySurface } from '../vehicles/fleet/bodySurface';
import { hasDedicatedModule } from '../vehicles/dedicated';

const LENS = 27; // the studio lens (StudioCanvas)
const WIDE = 64; // roughly what a driver takes in
/** The 911's stand-in body has its own cabin, with the wheel in the middle. */
const EYE_911: [number, number, number] = [0, 0.98, -0.22];

/** Where the driver's eyes are: above the driver's seat, a little ahead of its headrest. */
export function driverEye(vehicle: VehicleRecord, slug: string): [number, number, number] {
  if (hasDedicatedModule(slug)) return EYE_911;
  const { parts } = getFleetModel(vehicle);
  const wheel = parts.find((p) => p.system === '80' && p.shape.kind === 'ring'); // names come from the record, so go by shape
  const seat = parts.find((p) => p.shape.kind === 'seat' && Math.abs(p.pos[0] - (wheel?.pos[0] ?? 0)) < 0.05);
  const body = parts.find((p) => p.shape.kind === 'body');
  if (seat?.shape.kind !== 'seat' || !wheel || body?.shape.kind !== 'body') return [0, 1, 0];
  const z = Math.max(seat.pos[2] + 0.12, wheel.pos[2] + 0.52); // at arm's length from the wheel, even in a short cabin
  const roof = createBodySurface(body.shape.stations).at(z).top - 0.12;
  return [seat.pos[0], Math.min(roof, Math.max(seat.pos[1] + seat.shape.back + 0.08, wheel.pos[1] + 0.24)), z];
}

/**
 * "Sit inside": the camera takes the driver's seat with a wide lens and a drag looks around. Fleet cars switch
 * to Body off and get a cabin skin cut from their own body surface (see cabinSkin). Picking a part flies out to it; closing the part returns to the seat; any other view or level leaves.
 */
export function InsideView({ controlsRef, slug }: { controlsRef: React.RefObject<CameraControlsImpl>; slug: string | null }) {
  const preset = useUIStore((s) => s.cameraPreset);
  const vehicle = useVehicleStore((s) => s.vehicleData);
  const level = useVehicleStore((s) => s.dissectionLevel);
  const focused = useVehicleStore((s) => !!(s.selectedPartId ?? s.isolatedPartId));
  const { camera, invalidate, size } = useThree();
  const inside = preset === 'driver' && !!vehicle && !!slug;
  const seated = inside && !focused;
  const lens = useRef(LENS);
  const entered = useRef(false);
  const wasFocused = useRef(false);

  // Enter at the level that shows the cabin; leave as soon as the visitor picks another level.
  const cabinLevel = slug && hasDedicatedModule(slug) ? 0 : 1;
  useEffect(() => {
    if (inside && !entered.current && focused) { // sitting down lets go of any part
      useVehicleStore.setState({ selectedPartId: null, isolatedPartId: null });
      return;
    }
    const back = !entered.current || wasFocused.current; // sitting down, or back from a part that opened the car up
    entered.current = inside;
    wasFocused.current = inside && focused;
    if (!inside || focused || level === cabinLevel) return;
    if (back) useVehicleStore.getState().setDissectionLevel(cabinLevel);
    else useUIStore.getState().setCameraPreset('three_quarter');
  }, [inside, level, cabinLevel, focused]);

  useEffect(() => {
    const c = controlsRef.current;
    if (!c || !seated || !vehicle || !slug) return;
    const [x, y, z] = driverEye(vehicle, slug);
    const { azimuthRotateSpeed, polarRotateSpeed, maxPolarAngle } = c;
    const wheel = c.mouseButtons.wheel;
    const pinch = c.touches.two;
    const calm = (window as any).__cardissect_qa === true || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let live = true;
    lens.current = WIDE;
    c.maxPolarAngle = Math.PI * 0.62;
    // The camera turns about a point just ahead of the eyes, so reversed drag speeds read as turning your head.
    void c.setLookAt(x, y, z, x * 0.96, y - 0.045, z - 0.2, !calm).then(() => {
      if (!live) return;
      const ahead = c.azimuthAngle; // may be any number of whole turns
      c.minAzimuthAngle = ahead - 1.9;
      c.maxAzimuthAngle = ahead + 1.9;
    });
    c.azimuthRotateSpeed = -0.35;
    c.polarRotateSpeed = -0.35;
    c.mouseButtons.wheel = CameraControlsImpl.ACTION.NONE;
    c.touches.two = CameraControlsImpl.ACTION.NONE;
    invalidate();
    return () => {
      live = false;
      lens.current = LENS;
      Object.assign(c, { azimuthRotateSpeed, polarRotateSpeed, maxPolarAngle, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity });
      c.mouseButtons.wheel = wheel;
      c.touches.two = pinch;
      // Framing a part measures through the lens, so put the studio lens back at once.
      const cam = c.camera as THREE.PerspectiveCamera;
      if (cam.isPerspectiveCamera) {
        cam.fov = LENS;
        cam.updateProjectionMatrix();
      }
      invalidate();
    };
  }, [seated, vehicle, slug, controlsRef, invalidate, size.width, size.height]);

  useFrame((state, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    if (!cam.isPerspectiveCamera || lens.current === cam.fov) return;
    const next = THREE.MathUtils.damp(cam.fov, lens.current, 5, Math.min(delta, 0.05));
    cam.fov = Math.abs(next - lens.current) < 0.1 ? lens.current : next;
    cam.updateProjectionMatrix();
    state.invalidate();
  });

  return null;
}
