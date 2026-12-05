import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { AnimationController } from "../animation/AnimationController";
import { createSparkleMaterial } from "./GhostMaterials";
import { createStarGeometry } from "./GhostGeometry";
import type { GhostAssets } from "./ghostAssets";

const HEART_COUNT = 6;
const Z_COUNT = 3;
const STAR_COUNT = 3;

interface GhostFXProps {
  controller: AnimationController;
  assets: GhostAssets;
}

/**
 * Decorative, non-essential effects: floating hearts, sparkles, sleepy Zs,
 * tears, dizzy stars and the little surprise mark. All procedural, no textures.
 */
export function GhostFX({ controller, assets }: GhostFXProps) {
  const heartGroup = useRef<THREE.Group>(null);
  const heartMeshes = useRef<Array<THREE.Mesh | null>>([]);
  const zGroups = useRef<Array<THREE.Group | null>>([]);
  const starMeshes = useRef<Array<THREE.Mesh | null>>([]);
  const tearMeshes = useRef<Array<THREE.Mesh | null>>([]);
  const surpriseGroup = useRef<THREE.Group>(null);
  const sparklePoints = useRef<THREE.Points>(null);

  const heartMaterials = useMemo(() => {
    const colors = ["#ff86a8", "#ff9ebb", "#f7a8ff", "#ff7fa1", "#ffb3c7", "#ff9ac9"];
    return colors.map(
      (color) =>
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(color),
          roughness: 0.22,
          metalness: 0,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
          emissive: new THREE.Color(color),
          emissiveIntensity: 0.12,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
    );
  }, []);

  const zMaterials = useMemo(
    () =>
      Array.from({ length: Z_COUNT }, () => {
        const material = new THREE.MeshBasicMaterial({
          color: new THREE.Color("#d8c7ff"),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          toneMapped: false,
        });
        return material;
      }),
    [],
  );

  const tearMaterialsMemo = useMemo(
    () =>
      Array.from(
        { length: 2 },
        () =>
          new THREE.MeshBasicMaterial({
            color: new THREE.Color("#9bdcff"),
            transparent: true,
            opacity: 0,
            depthWrite: false,
            toneMapped: false,
          }),
      ),
    [],
  );

  const starMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ffe1a3"),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const surpriseMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#c7b5ff"),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const zBarGeometry = useMemo(() => new THREE.BoxGeometry(0.145, 0.03, 0.026), []);
  const starGeometry = useMemo(() => createStarGeometry(), []);
  const sparkleMaterial = useMemo(() => createSparkleMaterial(), []);
  const sparkleGeometry = useMemo(() => {
    const count = 26;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    let seed = 19;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (random() - 0.5) * 1.7;
      positions[i * 3 + 1] = -0.7 + random() * 2.0;
      positions[i * 3 + 2] = 0.5 + random() * 0.5;
      seeds[i] = random();
      sizes[i] = 2.4 + random() * 4.2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    return geometry;
  }, []);

  const tearGeometry = useMemo(() => new THREE.SphereGeometry(0.03, 12, 12), []);
  const surpriseCapsule = useMemo(() => new THREE.CapsuleGeometry(0.028, 0.11, 4, 12), []);
  const surpriseDot = useMemo(() => new THREE.SphereGeometry(0.036, 12, 12), []);

  useEffect(() => {
    return () => {
      heartMaterials.forEach((m) => m.dispose());
      zMaterials.forEach((m) => m.dispose());
      tearMaterialsMemo.forEach((m) => m.dispose());
      starMaterial.dispose();
      surpriseMaterial.dispose();
      zBarGeometry.dispose();
      starGeometry.dispose();
      sparkleMaterial.dispose();
      sparkleGeometry.dispose();
      tearGeometry.dispose();
      surpriseCapsule.dispose();
      surpriseDot.dispose();
    };
  }, [
    heartMaterials,
    zMaterials,
    tearMaterialsMemo,
    starMaterial,
    surpriseMaterial,
    zBarGeometry,
    starGeometry,
    sparkleMaterial,
    sparkleGeometry,
    tearGeometry,
    surpriseCapsule,
    surpriseDot,
  ]);

  useFrame(() => {
    const frame = controller.getFrame();
    const time = frame.time;

    // Sparkles.
    sparkleMaterial.uniforms.uTime.value = time;
    sparkleMaterial.uniforms.uOpacity.value = frame.sparkles * 0.9;
    if (sparklePoints.current) sparklePoints.current.visible = frame.sparkles > 0.01;

    // Floating hearts.
    if (heartGroup.current) {
      const amount = frame.hearts;
      heartGroup.current.visible = amount > 0.015;
      if (amount > 0.015) {
        for (let i = 0; i < HEART_COUNT; i += 1) {
          const mesh = heartMeshes.current[i];
          const material = heartMaterials[i];
          if (!mesh) continue;
          const phase = (time * 0.27 + i * 0.2 + i * 0.031) % 1;
          const angle = i * 1.85 + phase * 1.35 + 0.4;
          const rise = phase * 1.05;
          mesh.position.set(
            Math.cos(angle) * (0.34 + phase * 0.24) + 0.05,
            -0.02 + rise,
            0.9 + Math.sin(angle) * 0.06,
          );
          mesh.rotation.set(0.1 * Math.sin(time + i), time * 0.6 + i, Math.sin(time * 1.3 + i) * 0.28);
          const fade = Math.sin(Math.PI * Math.min(1, phase * 1.08)) ** 0.7;
          const scale = 0.145 * (0.65 + phase * 0.55) * (0.5 + amount * 0.5);
          mesh.scale.setScalar(scale);
          mesh.visible = fade > 0.02;
          material.opacity = fade * amount * 0.92;
        }
      }
    }

    // Sleepy Zs.
    for (let i = 0; i < Z_COUNT; i += 1) {
      const group = zGroups.current[i];
      const material = zMaterials[i];
      if (!group) continue;
      const phase = (time * 0.18 + i * 0.33) % 1;
      const visible = frame.zzz > 0.02;
      group.visible = visible;
      if (!visible) {
        material.opacity = 0;
        continue;
      }
      group.position.set(0.29 + phase * 0.22, 0.62 + phase * 0.42, 0.28 + i * 0.012);
      group.rotation.z = -0.12 + phase * 0.18;
      const scale = 0.52 + phase * 0.36;
      group.scale.setScalar(scale);
      material.opacity = frame.zzz * Math.sin(Math.PI * Math.min(1, phase * 1.06)) * 0.9;
    }

    // Dizzy stars.
    if (starMaterial) {
      const amount = frame.stars;
      starMaterial.opacity = amount * 0.95;
      for (let i = 0; i < STAR_COUNT; i += 1) {
        const mesh = starMeshes.current[i];
        if (!mesh) continue;
        mesh.visible = amount > 0.02;
        if (!mesh.visible) continue;
        const angle = time * 2.1 + (i / STAR_COUNT) * Math.PI * 2;
        mesh.position.set(Math.cos(angle) * 0.38, 0.94 + Math.sin(angle * 2) * 0.05, 0.28 + Math.sin(angle) * 0.24);
        mesh.rotation.set(0, -angle, angle * 1.7);
        mesh.scale.setScalar(0.092);
      }
    }

    // Little tears for the sad moments.
    for (let i = 0; i < 2; i += 1) {
      const mesh = tearMeshes.current[i];
      const material = tearMaterialsMemo[i];
      if (!mesh) continue;
      const amount = frame.tears;
      mesh.visible = amount > 0.02;
      if (!mesh.visible) {
        material.opacity = 0;
        continue;
      }
      const phase = (time * 0.34 + i * 0.5) % 1;
      mesh.position.set((i === 0 ? -1 : 1) * (0.45 + phase * 0.05), 0.0 - phase * 0.34, 0.75);
      mesh.scale.set(0.85, 1.5 + phase * 0.4, 0.85);
      material.opacity = Math.sin(Math.PI * Math.min(1, phase * 1.1)) * amount * 0.8;
    }

    // Surprise mark.
    if (surpriseGroup.current) {
      const amount = frame.surprise;
      surpriseGroup.current.visible = amount > 0.02;
      surpriseGroup.current.position.set(0.37, 0.9, 0.38);
      surpriseGroup.current.rotation.z = -0.16;
      const pop = 0.65 + amount * 0.35 + Math.sin(time * 9) * 0.02 * amount;
      surpriseGroup.current.scale.setScalar(pop);
      surpriseMaterial.opacity = amount * 0.92;
    }
  });

  return (
    <>
      <points
        ref={sparklePoints}
        geometry={sparkleGeometry}
        material={sparkleMaterial}
        renderOrder={15}
        frustumCulled={false}
      />

      <group ref={heartGroup} visible={false}>
        {Array.from({ length: HEART_COUNT }, (_, i) => (
          <mesh
            key={i}
            ref={(mesh) => {
              heartMeshes.current[i] = mesh;
            }}
            geometry={assets.heartGeometry}
            material={heartMaterials[i]}
            renderOrder={14}
            visible={false}
          />
        ))}
      </group>

      {Array.from({ length: Z_COUNT }, (_, i) => (
        <group
          key={`z-${i}`}
          ref={(group) => {
            zGroups.current[i] = group;
          }}
          visible={false}
        >
          <mesh geometry={zBarGeometry} material={zMaterials[i]} position={[0, 0.062, 0]} renderOrder={14} />
          <mesh geometry={zBarGeometry} material={zMaterials[i]} position={[0, -0.062, 0]} renderOrder={14} />
          <mesh
            geometry={zBarGeometry}
            material={zMaterials[i]}
            rotation={[0, 0, 0.78]}
            scale={[1.25, 1, 1]}
            renderOrder={14}
          />
        </group>
      ))}

      {Array.from({ length: STAR_COUNT }, (_, i) => (
        <mesh
          key={`star-${i}`}
          ref={(mesh) => {
            starMeshes.current[i] = mesh;
          }}
          geometry={starGeometry}
          material={starMaterial}
          visible={false}
          renderOrder={14}
        />
      ))}

      <group ref={surpriseGroup} visible={false}>
        <mesh geometry={surpriseCapsule} material={surpriseMaterial} position={[0, 0.075, 0]} renderOrder={14} />
        <mesh geometry={surpriseDot} material={surpriseMaterial} position={[0, -0.08, 0]} renderOrder={14} />
      </group>

      {Array.from({ length: 2 }, (_, i) => (
        <mesh
          key={`tear-${i}`}
          ref={(mesh) => {
            tearMeshes.current[i] = mesh;
          }}
          geometry={tearGeometry}
          material={tearMaterialsMemo[i]}
          visible={false}
          renderOrder={13}
        />
      ))}
    </>
  );
}
