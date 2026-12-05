import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clamp } from "../animation/math";
import type { AnimationController } from "../animation/AnimationController";
import type { AnimationFrame } from "../animation/types";
import { renderMetrics } from "../app/renderMetrics";
import { FACE } from "./GhostGeometry";
import { GhostBody } from "./GhostBody";
import { GhostEyes } from "./GhostEyes";
import { GhostFace } from "./GhostFace";
import { GhostFX } from "./GhostFX";
import { useGhostAssets } from "./ghostAssets";

const GHOST_BASE_Y = -0.06;

interface GhostProps {
  controller: AnimationController;
}

/**
 * Composes the character and is the single place where the controller's frame is
 * written into Three.js objects. All animation is ref-based — React never
 * re-renders while Boo is moving.
 */
export function Ghost({ controller }: GhostProps) {
  const assets = useGhostAssets();

  const root = useRef<THREE.Group>(null);
  const leftEye = useRef<THREE.Group>(null);
  const rightEye = useRef<THREE.Group>(null);
  const leftBall = useRef<THREE.Group>(null);
  const rightBall = useRef<THREE.Group>(null);
  const leftHeart = useRef<THREE.Group>(null);
  const rightHeart = useRef<THREE.Group>(null);
  const leftSpiral = useRef<THREE.Mesh>(null);
  const rightSpiral = useRef<THREE.Mesh>(null);
  const leftBrow = useRef<THREE.Group>(null);
  const rightBrow = useRef<THREE.Group>(null);

  const eyeRig = useMemo(
    () => [
      { group: leftEye, ball: leftBall, heart: leftHeart, spiral: leftSpiral, side: -1 as const },
      { group: rightEye, ball: rightBall, heart: rightHeart, spiral: rightSpiral, side: 1 as const },
    ],
    [],
  );

  const applyFrame = (frame: Readonly<AnimationFrame>) => {
    if (root.current) {
      root.current.position.set(frame.position.x, frame.position.y + GHOST_BASE_Y, frame.position.z);
      root.current.rotation.set(frame.rotation.x, frame.rotation.y, frame.rotation.z);
      root.current.scale.set(frame.scale.x, frame.scale.y, frame.scale.z);
    }

    const heartAmount = clamp(frame.heartEyes, 0, 1);
    const spiralAmount = clamp(frame.spirals, 0, 1);

    for (const eye of eyeRig) {
      if (eye.group.current) {
        eye.group.current.position.set(
          eye.side * FACE.eye.spread * frame.eyeSpread + frame.eyeOffsetX,
          FACE.eye.y + frame.eyeOffsetY,
          FACE.eye.z,
        );
        eye.group.current.scale.set(frame.eyeWide, frame.eyeOpen, 1);
        eye.group.current.rotation.z = eye.side * frame.eyeTilt;
      }
      if (eye.ball.current) {
        eye.ball.current.scale.setScalar(clamp(1 - heartAmount * 0.96, 0.02, 1));
      }
      if (eye.heart.current) {
        eye.heart.current.visible = heartAmount > 0.015;
        const scale = 0.33 * Math.max(0.001, heartAmount);
        eye.heart.current.scale.setScalar(scale);
        eye.heart.current.rotation.z = Math.sin(frame.time * 2.4) * 0.045 * heartAmount;
      }
      if (eye.spiral.current) {
        eye.spiral.current.visible = spiralAmount > 0.015;
        eye.spiral.current.rotation.z = eye.side * frame.time * 2.8;
        eye.spiral.current.scale.setScalar(0.92 + Math.sin(frame.time * 4) * 0.03 * spiralAmount);
      }
    }

    assets.spiralMaterial.opacity = spiralAmount * 0.95;

    if (leftBrow.current) {
      leftBrow.current.position.set(
        -FACE.brow.spread,
        FACE.brow.y + frame.browRaiseL,
        FACE.brow.z,
      );
      leftBrow.current.rotation.set(0, -0.3, frame.browTiltL);
    }
    if (rightBrow.current) {
      rightBrow.current.position.set(
        FACE.brow.spread,
        FACE.brow.y + frame.browRaiseR,
        FACE.brow.z,
      );
      rightBrow.current.rotation.set(0, 0.3, frame.browTiltR);
    }

    const mouth = assets.mouthMaterial.uniforms;
    mouth.uSmile.value = frame.mouth.smile;
    mouth.uOpen.value = frame.mouth.open;
    mouth.uWidth.value = frame.mouth.width;
    mouth.uTilt.value = frame.mouth.tilt;
    mouth.uRound.value = frame.mouth.round;
    mouth.uOffsetY.value = frame.mouth.y;
    assets.blushMaterial.uniforms.uOpacity.value = frame.blush * 0.58;

    assets.bodyMaterial.uniforms.uTime.value = frame.time;
    assets.bodyMaterial.uniforms.uWobble.value = Math.min(0.012, frame.wobble * 0.55);
  };

  useFrame((_state, delta) => {
    const frame = controller.update(delta);
    renderMetrics.frames += 1;
    renderMetrics.lastDelta = delta;
    renderMetrics.lastFrameAt = performance.now();
    applyFrame(frame);
  });

  return (
    <group ref={root}>
      <GhostFX controller={controller} assets={assets} />
      <GhostBody assets={assets} />
      <GhostEyes
        assets={assets}
        leftRef={leftEye}
        rightRef={rightEye}
        leftBallRef={leftBall}
        rightBallRef={rightBall}
        leftHeartRef={leftHeart}
        rightHeartRef={rightHeart}
        leftSpiralRef={leftSpiral}
        rightSpiralRef={rightSpiral}
      />
      <GhostFace assets={assets} browLRef={leftBrow} browRRef={rightBrow} />
    </group>
  );
}
