import type { EmotionId } from "../shared/emotions";
import type { AnimationFrame, RenderMode } from "../animation/types";
import type { WebGLRenderer } from "three";

export interface BooDebugApi {
  setEmotion: (emotion: EmotionId) => void;
  tap: (streak?: number) => void;
  getEmotions: () => EmotionId[];
  getFrame: () => Readonly<AnimationFrame>;
  getMetrics: () => { frames: number; lastFrameAt: number; lastDelta: number; mode: RenderMode };
  getRenderer: () => WebGLRenderer | null;
}

declare global {
  interface Window {
    __boo?: BooDebugApi;
  }
}

export {};
