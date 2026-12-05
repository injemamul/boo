import type { EmotionId } from "../shared/emotions";

export const POSE_KEYS = [
  "eyeOpen",
  "eyeWide",
  "eyeSpread",
  "eyeTilt",
  "gazeX",
  "gazeY",
  "browRaiseL",
  "browRaiseR",
  "browTiltL",
  "browTiltR",
  "mouthSmile",
  "mouthOpen",
  "mouthWidth",
  "mouthTilt",
  "mouthRound",
  "mouthY",
  "blush",
  "armsCover",
  "heartEyes",
  "spirals",
  "hearts",
  "sparkles",
  "tears",
  "zzz",
  "stars",
  "surprise",
] as const;

export type PoseKey = (typeof POSE_KEYS)[number];
export type Pose = Record<PoseKey, number>;

export interface MotionSpec {
  bodyY: number;
  floatAmp: number;
  floatSpeed: number;
  bounce: number;
  bounceSpeed: number;
  sway: number;
  swaySpeed: number;
  tremble: number;
  trembleSpeed: number;
  tiltX: number;
  tiltZ: number;
  breathe: number;
  armLiftL: number;
  armLiftR: number;
  armWave: number;
  armWaveSpeed: number;
  armSpread: number;
  gazeWeight: number;
  squash: number;
}

export interface EntryMotion {
  jump?: number;
  squash?: number;
  pop?: number;
  spin?: number;
  shake?: number;
  tilt?: number;
}

/** A complete, reusable description of Boo's next rendered frame. */
export interface AnimationFrame {
  time: number;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  eyeOffsetX: number;
  eyeOffsetY: number;
  eyeSpread: number;
  eyeTilt: number;
  eyeOpen: number;
  eyeWide: number;
  browRaiseL: number;
  browRaiseR: number;
  browTiltL: number;
  browTiltR: number;
  armLiftL: number;
  armLiftR: number;
  armWave: number;
  armSpread: number;
  armsCover: number;
  mouth: {
    smile: number;
    open: number;
    width: number;
    tilt: number;
    round: number;
    y: number;
  };
  blush: number;
  heartEyes: number;
  spirals: number;
  hearts: number;
  sparkles: number;
  tears: number;
  zzz: number;
  stars: number;
  surprise: number;
  hover: number;
  blink: number;
  wobble: number;
  aura: number;
  tuft: number;
  emotion: EmotionId;
  energy: number;
}

export type RenderMode = "active" | "idle" | "sleep" | "paused";
