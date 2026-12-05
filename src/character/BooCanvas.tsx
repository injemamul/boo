import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { AnimationController } from "../animation/AnimationController";
import { DemandDriver } from "./DemandDriver";
import { Ghost } from "./Ghost";

interface BooCanvasProps {
  controller: AnimationController;
  preserveDrawingBuffer?: boolean;
  onRendererReady?: (gl: THREE.WebGLRenderer) => void;
}

function StageLights() {
  return (
    <>
      <ambientLight intensity={0.3} color="#fffaf2" />
      <hemisphereLight color="#fffdf8" groundColor="#8c857c" intensity={0.12} />
      <directionalLight position={[-3.6, 4.5, 4.0]} intensity={2.2} color="#fffdf8" />
      <directionalLight position={[4.0, 1.0, 2.0]} intensity={0.16} color="#f3f6ff" />
      <directionalLight position={[0.8, 1.8, -4.2]} intensity={0.25} color="#ffffff" />
      <directionalLight position={[0, 0, 5]} intensity={0.1} color="#ffffff" />
      <directionalLight position={[0, -2.5, 3.5]} intensity={0.6} color="#fffaf4" />
    </>
  );
}

function StudioEnvironment() {
  return (
    <Environment resolution={128} frames={1} background={false} environmentIntensity={0.18}>
      <Lightformer
        form="rect"
        intensity={1.1}
        color="#ffffff"
        position={[0, 3.4, 2.8]}
        scale={[7, 3.5, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.45}
        color="#f4f0e8"
        position={[-3.5, 0.7, 2.0]}
        scale={[3, 5, 1]}
        rotation={[0, 0.55, 0]}
      />
      <Lightformer
        form="rect"
        intensity={0.3}
        color="#eef3fa"
        position={[3.6, 0.5, -1.4]}
        scale={[3, 4, 1]}
        rotation={[0, -0.6, 0]}
      />
      <Lightformer
        form="circle"
        intensity={0.35}
        color="#ffffff"
        position={[0, -2.2, 2.2]}
        scale={2.5}
      />
    </Environment>
  );
}

/**
 * The full 3D stage. It deliberately has no background: the webview and its
 * native window are transparent, leaving only Boo floating over the desktop.
 */
export function BooCanvas({ controller, preserveDrawingBuffer = false, onRendererReady }: BooCanvasProps) {
  return (
    <Canvas
      className="boo-canvas"
      dpr={[1, 2]}
      frameloop="demand"
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer,
        premultipliedAlpha: true,
        stencil: false,
        depth: true,
      }}
      camera={{ position: [0, 0.06, 5.85], fov: 32, near: 0.1, far: 30 }}
      onCreated={({ gl, scene }) => {
        scene.background = null;
        scene.environmentIntensity = 0.18;
        gl.setClearColor(0x000000, 0);
        gl.setClearAlpha(0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.9;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.domElement.style.background = "transparent";
        onRendererReady?.(gl);
      }}
      style={{ background: "transparent" }}
    >
      <Suspense fallback={null}>
        <StudioEnvironment />
        <StageLights />
        <Ghost controller={controller} />
      </Suspense>
      <DemandDriver controller={controller} />
    </Canvas>
  );
}
