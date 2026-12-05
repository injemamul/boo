import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { GhostAssets } from "./ghostAssets";

interface GhostBodyProps {
  assets: GhostAssets;
}

/**
 * Boo's single seamless cloth body. The skirt has a lightweight spring-damper:
 * it lags behind motion and lean, picks up a gentle idle wind, and ripples
 * through the hem. The simulation runs entirely in the vertex shader via a
 * handful of uniforms, so the character stays cheap at 60 FPS.
 */
export function GhostBody({ assets }: GhostBodyProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const spring = useRef({
    sway: new THREE.Vector2(),
    swayVelocity: new THREE.Vector2(),
    lift: 0,
    liftVelocity: 0,
    previous: new THREE.Vector3(),
    initialized: false,
  });
  const scratch = useRef({
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    euler: new THREE.Euler(),
    velocity: new THREE.Vector3(),
  });

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(0.033, Math.max(0.001, delta));
    const time = state.clock.elapsedTime;
    const pos = mesh.getWorldPosition(scratch.current.position);
    const quat = mesh.getWorldQuaternion(scratch.current.quaternion);
    const euler = scratch.current.euler.setFromQuaternion(quat, "XYZ");

    if (!spring.current.initialized) {
      spring.current.previous.copy(pos);
      spring.current.initialized = true;
      return;
    }

    const velocity = scratch.current.velocity
      .copy(pos)
      .sub(spring.current.previous)
      .divideScalar(dt);
    spring.current.previous.copy(pos);

    // Idle breeze gives the cloth life even when Boo is standing still.
    const windX = Math.sin(time * 0.52) * 0.012 + Math.sin(time * 1.18 + 1.3) * 0.004;
    const windZ = Math.cos(time * 0.44) * 0.007 + Math.sin(time * 0.87 + 0.4) * 0.003;
    const windLift = Math.sin(time * 0.76 + 0.5) * 0.003;

    // Motion and lean push the hem; the spring overshoots and settles.
    const targetX = THREE.MathUtils.clamp(
      -velocity.x * 0.05 - euler.z * 0.18 + windX,
      -0.1,
      0.1,
    );
    const targetZ = THREE.MathUtils.clamp(
      -velocity.z * 0.04 + euler.x * 0.12 + windZ,
      -0.08,
      0.08,
    );
    const targetLift = THREE.MathUtils.clamp(
      -velocity.y * 0.035 + windLift,
      -0.035,
      0.035,
    );

    const stiffness = 30;
    const damping = 4.2;
    spring.current.swayVelocity.x +=
      (targetX - spring.current.sway.x * stiffness - spring.current.swayVelocity.x * damping) * dt;
    spring.current.swayVelocity.y +=
      (targetZ - spring.current.sway.y * stiffness - spring.current.swayVelocity.y * damping) * dt;
    spring.current.sway.x += spring.current.swayVelocity.x * dt;
    spring.current.sway.y += spring.current.swayVelocity.y * dt;

    spring.current.liftVelocity +=
      (targetLift - spring.current.lift * 26 - spring.current.liftVelocity * 4.0) * dt;
    spring.current.lift += spring.current.liftVelocity * dt;

    const uniforms = assets.bodyMaterial.uniforms;
    uniforms.uClothSway.value.set(spring.current.sway.x, spring.current.sway.y);
    uniforms.uClothLift.value = spring.current.lift;
  });

  return (
    <mesh
      ref={meshRef}
      geometry={assets.bodyGeometry}
      material={assets.bodyMaterial.material}
      renderOrder={0}
      castShadow={false}
      receiveShadow={false}
    />
  );
}
