import type { RefObject } from "react";
import type * as THREE from "three";
import { FACE } from "./GhostGeometry";
import type { GhostAssets } from "./ghostAssets";

interface GhostFaceProps {
  assets: GhostAssets;
  browLRef: RefObject<THREE.Group | null>;
  browRRef: RefObject<THREE.Group | null>;
}

/** Eyebrows, blushing cheeks, and Boo's fully parametric shader mouth. */
export function GhostFace({ assets, browLRef, browRRef }: GhostFaceProps) {
  return (
    <>
      <group ref={browLRef} position={[-FACE.brow.spread, FACE.brow.y, FACE.brow.z]}>
        <mesh geometry={assets.browGeometry} material={assets.browMaterial}  />
      </group>
      <group ref={browRRef} position={[FACE.brow.spread, FACE.brow.y, FACE.brow.z]}>
        <mesh geometry={assets.browGeometry} material={assets.browMaterial}  />
      </group>

      <mesh
        geometry={assets.blushGeometryL}
        material={assets.blushMaterial}
        renderOrder={9}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.blushGeometryR}
        material={assets.blushMaterial}
        renderOrder={9}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.mouthGeometry}
        material={assets.mouthMaterial}
        renderOrder={10}
        frustumCulled={false}
      />
    </>
  );
}
