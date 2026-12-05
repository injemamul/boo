import type { RefObject } from "react";
import * as THREE from "three";
import { FACE } from "./GhostGeometry";
import type { GhostAssets } from "./ghostAssets";

interface GhostEyesProps {
  assets: GhostAssets;
  leftRef: RefObject<THREE.Group | null>;
  rightRef: RefObject<THREE.Group | null>;
  leftBallRef: RefObject<THREE.Group | null>;
  rightBallRef: RefObject<THREE.Group | null>;
  leftHeartRef: RefObject<THREE.Group | null>;
  rightHeartRef: RefObject<THREE.Group | null>;
  leftSpiralRef: RefObject<THREE.Mesh | null>;
  rightSpiralRef: RefObject<THREE.Mesh | null>;
}

function Eye({
  assets,
  groupRef,
  ballRef,
  heartRef,
  spiralRef,
  side,
}: {
  assets: GhostAssets;
  groupRef: RefObject<THREE.Group | null>;
  ballRef: RefObject<THREE.Group | null>;
  heartRef: RefObject<THREE.Group | null>;
  spiralRef: RefObject<THREE.Mesh | null>;
  side: -1 | 1;
}) {
  return (
    <group ref={groupRef} position={[side * FACE.eye.spread, FACE.eye.y, FACE.eye.z]}>
      <group ref={ballRef}>
        <mesh geometry={assets.eyeGeometry} material={assets.eyeMaterial} scale={[1, 1.14, 0.55]} />
        <mesh
          geometry={assets.highlightGeometry}
          material={assets.highlightMaterial}
          position={[-0.042, 0.062, 0.086]}
        />
        <mesh
          geometry={assets.highlightGeometry}
          material={assets.secondaryHighlightMaterial}
          position={[0.062, -0.052, 0.074]}
          scale={0.42}
        />
      </group>

      <group ref={heartRef} visible={false} position={[0, 0, 0.105]}>
        <mesh geometry={assets.heartGeometry} material={assets.heartMaterial} />
        <mesh
          geometry={assets.highlightGeometry}
          material={assets.highlightMaterial}
          position={[-0.28, 0.3, 0.24]}
          scale={2.1}
          renderOrder={12}
        />
      </group>

      <mesh
        ref={spiralRef}
        geometry={assets.spiralGeometry}
        material={assets.spiralMaterial}
        position={[0, 0, 0.105]}
        visible={false}
        renderOrder={12}
      />
    </group>
  );
}

export function GhostEyes(props: GhostEyesProps) {
  return (
    <>
      <Eye
        assets={props.assets}
        groupRef={props.leftRef}
        ballRef={props.leftBallRef}
        heartRef={props.leftHeartRef}
        spiralRef={props.leftSpiralRef}
        side={-1}
      />
      <Eye
        assets={props.assets}
        groupRef={props.rightRef}
        ballRef={props.rightBallRef}
        heartRef={props.rightHeartRef}
        spiralRef={props.rightSpiralRef}
        side={1}
      />
    </>
  );
}
