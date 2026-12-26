import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { displayCrankSpeed, rodAngle, smoothDamp, wristDistance, yawEuler } from '../vehicles/fleet/engineMotion';

describe('Engine motion', () => {
  it('every rod keeps its big end on a crank pin and its small end in the piston, through a full turn, in all combustion cars', () => {
    let engines = 0;
    for (const [slug, record] of Object.entries(VEHICLE_REGISTRY)) {
      const m = getFleetModel(record as never);
      const crank = m.parts.find((p) => p.shape.kind === 'crank');
      if (!crank || crank.shape.kind !== 'crank') continue;
      engines++;
      const pins = crank.shape.pins;
      const R = crank.shape.throwR;
      const rods = m.parts.filter((p) => p.motion?.role === 'rod');
      const pistons = m.parts.filter((p) => p.motion?.role === 'piston');
      assert.ok(rods.length > 0 && rods.length === pistons.length, `${slug}: rods and pistons differ`);
      rods.forEach((rod, i) => {
        const { bank = 0, phase = 0, rodLen = 1, dir = [0, 1, 0], yaw = 0 } = rod.motion!;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const travel = wristDistance(a + phase, R, rodLen) - wristDistance(phase, R, rodLen);
          const wrist = new THREE.Vector3(...rod.pos).addScaledVector(new THREE.Vector3(...dir), travel);
          const pistonAt = new THREE.Vector3(...pistons[i].pos).addScaledVector(new THREE.Vector3(...dir), travel);
          assert.ok(wrist.distanceTo(pistonAt) < 1e-6, `${slug}: rod ${i + 1} leaves its piston`);
          const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rodAngle(a, phase, bank, R, rodLen)));
          const big = new THREE.Vector3(rodLen, 0, 0).applyQuaternion(q).add(wrist).sub(new THREE.Vector3(...crank.pos)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
          const near = pins.some((p) => Math.hypot(big.x - R * Math.sin(p.angle + a), big.y - R * Math.cos(p.angle + a)) < 1e-6 && Math.abs(big.z - p.z) < 0.03);
          assert.ok(near, `${slug}: rod ${i + 1} is off its crank pin at ${Math.round((a * 180) / Math.PI)} degrees`);
        }
      });
    }
    assert.ok(engines >= 55, `only ${engines} engines checked`);
  });

  it('yawEuler matches a true turn about the vertical', () => {
    for (const e of [[0, 0, 0.6], [Math.PI / 2, 0, 0], [0, 0, Math.PI / 2], [0.3, 0.2, -0.5]] as [number, number, number][]) {
      const want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)));
      const got = new THREE.Quaternion().setFromEuler(new THREE.Euler(...yawEuler(e, Math.PI / 2)));
      assert.ok(want.angleTo(got) < 1e-4, `${e} differs by ${want.angleTo(got)}`);
    }
  });

  it('smoothDamp settles without overshoot, and the shown crank speed stays visible', () => {
    const vel = { v: 0 };
    let x = 0;
    for (let i = 0; i < 120; i++) {
      x = smoothDamp(x, 1, vel, 0.42, 1 / 60);
      assert.ok(x <= 1.0001);
    }
    assert.ok(x > 0.999);
    assert.ok(displayCrankSpeed(12000) / 60 < 0.2, 'must turn less than 0.2 rad a frame, or it strobes');
  });
});
