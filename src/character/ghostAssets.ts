import { useMemo } from "react";
import * as THREE from "three";
import {
  createBrowGeometry,
  createFacePatchGeometry,
  createGhostBodyGeometry,
  createHeartGeometry,
  createSpiralGeometry,
  FACE,
} from "./GhostGeometry";
import {
  createBlushMaterial,
  createBodyMaterial,
  createBrowMaterial,
  createEyeMaterial,
  createHeartEyeMaterial,
  createHighlightMaterial,
  createMouthMaterial,
  createSpiralMaterial,
  type BodyMaterialBundle,
} from "./GhostMaterials";

export interface GhostAssets {
  bodyGeometry: THREE.BufferGeometry;
  bodyMaterial: BodyMaterialBundle;
  eyeGeometry: THREE.SphereGeometry;
  eyeMaterial: THREE.MeshPhysicalMaterial;
  highlightGeometry: THREE.SphereGeometry;
  highlightMaterial: THREE.MeshBasicMaterial;
  secondaryHighlightMaterial: THREE.MeshBasicMaterial;
  browGeometry: THREE.BufferGeometry;
  browMaterial: THREE.MeshStandardMaterial;
  mouthGeometry: THREE.BufferGeometry;
  mouthMaterial: THREE.ShaderMaterial;
  blushGeometryL: THREE.BufferGeometry;
  blushGeometryR: THREE.BufferGeometry;
  blushMaterial: THREE.ShaderMaterial;
  heartGeometry: THREE.BufferGeometry;
  heartMaterial: THREE.MeshPhysicalMaterial;
  spiralGeometry: THREE.BufferGeometry;
  spiralMaterial: THREE.MeshBasicMaterial;
}

/**
 * Procedural geometry and materials are expensive to build, so they are created
 * exactly once per window and shared by every mesh that needs them.
 */
export function useGhostAssets(): GhostAssets {
  return useMemo(() => {
    const bodyMaterial = createBodyMaterial();
    const mouthGeometry = createFacePatchGeometry(0, FACE.mouth.y, 0.96, 0.58, FACE.mouth.zClearance, 28, 20);
    const blushGeometryL = createFacePatchGeometry(
      -FACE.blush.spread,
      FACE.blush.y,
      0.45,
      0.32,
      FACE.blush.zClearance,
      14,
      12,
    );
    const blushGeometryR = createFacePatchGeometry(
      FACE.blush.spread,
      FACE.blush.y,
      0.45,
      0.32,
      FACE.blush.zClearance,
      14,
      12,
    );

    const bodyGeometry = createGhostBodyGeometry();
    return {
      bodyGeometry,
      bodyMaterial,
      eyeGeometry: new THREE.SphereGeometry(FACE.eye.radius, 48, 48),
      eyeMaterial: createEyeMaterial(),
      highlightGeometry: new THREE.SphereGeometry(0.026, 16, 16),
      highlightMaterial: createHighlightMaterial(),
      secondaryHighlightMaterial: (() => {
        const material = createHighlightMaterial();
        material.color = new THREE.Color("#bca7ff");
        material.opacity = 0.55;
        return material;
      })(),
      browGeometry: createBrowGeometry(),
      browMaterial: createBrowMaterial(),
      mouthGeometry,
      mouthMaterial: createMouthMaterial(),
      blushGeometryL,
      blushGeometryR,
      blushMaterial: createBlushMaterial(),
      heartGeometry: createHeartGeometry(),
      heartMaterial: createHeartEyeMaterial(),
      spiralGeometry: createSpiralGeometry(),
      spiralMaterial: createSpiralMaterial(),
    };
  }, []);
}
