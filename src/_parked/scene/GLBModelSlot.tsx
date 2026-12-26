'use client';

import React, { useEffect, useState, useMemo } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MaterialLibrary } from './materials/MaterialLibrary';

interface GLBModelSlotProps {
  url: string;
  dissectionLevel: number;
  explodeAmount: number;
  ghostOpacity?: number;
  isCompareGhost?: boolean;
}

export function GLBModelSlot({
  url,
  dissectionLevel,
  explodeAmount,
  ghostOpacity = 0.25,
  isCompareGhost = false,
}: GLBModelSlotProps) {
  const [scene, setScene] = useState<THREE.Group | null>(null);
  const materials = useMemo(() => MaterialLibrary.getInstance(), []);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();

    loader.load(
      url,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;

        // Auto-compute bounding box and scale to standard automotive dimensions (~4.6m length)
        const bbox = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        bbox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) {
          const scale = 4.6 / maxDim;
          root.scale.set(scale, scale, scale);
        }

        // Re-center model at ground datum (Y=0)
        const newBBox = new THREE.Box3().setFromObject(root);
        root.position.y = -newBBox.min.y;

        // Traverse meshes and setup shadows
        root.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            const mesh = node as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        setScene(root);
      },
      undefined,
      (err) => {
        console.warn('Failed to load custom GLB model:', err);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [url]);

  // Update materials based on dissection level
  useEffect(() => {
    if (!scene) return;

    scene.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;

        if (isCompareGhost) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(0x38bdf8),
            transparent: true,
            opacity: 0.35,
            wireframe: true,
          });
        } else if (dissectionLevel >= 1) {
          mesh.material = materials.createGhostGlass(ghostOpacity);
        }
      }
    });
  }, [scene, dissectionLevel, ghostOpacity, isCompareGhost, materials]);

  if (!scene) {
    return (
      <group position={[0, 0.6, 0]}>
        <mesh>
          <boxGeometry args={[2.0, 1.2, 4.5]} />
          <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.3} />
        </mesh>
      </group>
    );
  }

  return <primitive object={scene} />;
}