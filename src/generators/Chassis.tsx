'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { PartMesh, explodeOffset, useDisposeGeometries, useGenerator } from './GeneratorKit';
import { buildChassisGeometries } from './chassisGeometries';
import type { ChassisLayout, V3 } from './chassisLayout';

export interface ChassisPartIds {
  structure: string;
  suspension: { FL: string; FR: string; rear: string };
  steering: string;
  brakes: { FL: string; FR: string; RL: string; RR: string };
  radiator: string;
}

interface Props {
  layout: ChassisLayout;
  ids: ChassisPartIds;
  discRadius: [number, number];
}

export function Chassis({ layout, ids, discRadius }: Props) {
  const g = useGenerator();
  const L = layout;

  const geo = useMemo(() => buildChassisGeometries(L, discRadius), [L, discRadius]);
  useDisposeGeometries(geo);

  const off = (dir: V3, dist: number, order: number) =>
    explodeOffset(g.level, g.explode, dir, dist, order);

  return (
    <group name="Chassis">
      {/* 10: Spaceframe & Structural Cage */}
      <group position={off([0, -1, 0], 0.15, 0)}>
        {geo.tubes.map((t, i) => {
          const structId =
            i === 0
              ? ids.structure
              : i === 1
              ? '10-20-L-front-longitudinal-member'
              : i === 2
              ? '10-20-R-front-longitudinal-member'
              : i === 3
              ? '10-35-L-a-pillar-structure'
              : i === 4
              ? '10-35-R-a-pillar-structure'
              : i === 5
              ? '10-40-L-b-pillar-structure'
              : i === 6
              ? '10-40-R-b-pillar-structure'
              : '10-50-L-side-sill-extrusion';
          return (
            <PartMesh key={i} partId={structId} system="10" geometry={t} />
          );
        })}
      </group>
    </group>
  );
}
