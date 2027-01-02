'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PROVING_CIRCUIT as TRACK } from '../../driving/trackModel';
import { cornerLimits } from '../../driving/handling';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleState';

const MARKS = 26;
const EVERY = 2; // one mark to each two places on the track, eight metres apart

/** An arrowhead lying on the road, pointing along it. */
function arrow(): THREE.BufferGeometry {
  const s = new THREE.Shape([[-0.95, -1.5], [0, 0.1], [0.95, -1.5], [0.95, -0.55], [0, 1.25], [-0.95, -0.55]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI);
}

/** The way round, painted ahead of the car: arrows where it may go, a solid bar across the line where it should brake. */
export function GuideLine({ cfg, stateRef }: { cfg: DrivingVehicleConfig; stateRef: React.MutableRefObject<VehicleDynamicState> }) {
  const go = useRef<THREE.InstancedMesh>(null);
  const stop = useRef<THREE.InstancedMesh>(null);
  const kit = useMemo(() => ({
    arrow: arrow(),
    bar: new THREE.PlaneGeometry(2.9, 1.5).rotateX(-Math.PI / 2),
    soft: new THREE.MeshBasicMaterial({ color: '#efe9dc', transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    firm: new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), p: new THREE.Vector3(), k: new THREE.Vector3(),
  }), []);
  React.useEffect(() => () => { kit.arrow.dispose(); kit.bar.dispose(); kit.soft.dispose(); kit.firm.dispose(); }, [kit]);

  useFrame(() => {
    if (!go.current || !stop.current) return;
    const s = stateRef.current;
    const n = TRACK.samples.length;
    const here = Math.floor(s.trackS * n);
    const first = Math.ceil((here + 2) / EVERY) * EVERY;
    const limits = cornerLimits(cfg, TRACK, here, MARKS * EVERY + 4);
    for (let i = 0; i < MARKS; i++) {
      const at = TRACK.samples[(first + i * EVERY) % n];
      const brake = s.speedMS > limits[Math.min(limits.length - 1, first + i * EVERY - here)] * 1.04;
      // Grows in under the nose and fades out by size at the far end
      const size = Math.min(1, (i + 1) / 2, (MARKS - i) / 7);
      kit.e.set(-Math.atan(at.slope), at.lineYaw, 0);
      kit.q.setFromEuler(kit.e);
      kit.p.set(at.x + at.nx * at.line, at.y + 0.085, at.z + at.nz * at.line);
      go.current.setMatrixAt(i, kit.m.compose(kit.p, kit.q, kit.k.setScalar(brake ? 0 : size)));
      stop.current.setMatrixAt(i, kit.m.compose(kit.p, kit.q, kit.k.setScalar(brake ? size : 0)));
    }
    go.current.instanceMatrix.needsUpdate = stop.current.instanceMatrix.needsUpdate = true;
  }, -1);

  return (
    <>
      <instancedMesh ref={go} args={[kit.arrow, kit.soft, MARKS]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={stop} args={[kit.bar, kit.firm, MARKS]} frustumCulled={false} renderOrder={2} />
    </>
  );
}
