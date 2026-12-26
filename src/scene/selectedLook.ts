import * as THREE from 'three';

/** Selection colour: the site's bronze accent on the white studio, ivory on the dark one (each vanishes on the other). */
export function selectedLook(isWhite: boolean): THREE.MeshStandardMaterialParameters {
  return isWhite
    ? { color: '#B08D57', roughness: 0.38, metalness: 0.3, emissive: '#4a3413', emissiveIntensity: 0.55 }
    : { color: '#F2EDE4', roughness: 0.38, metalness: 0.25, emissive: '#4A4640', emissiveIntensity: 0.35 };
}
