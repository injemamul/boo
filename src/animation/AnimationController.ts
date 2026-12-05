import type { EmotionId } from "../shared/emotions";
import { type CursorPayload, type BooSettings } from "../desktop/types";
import { BASE_MOTION, BASE_POSE, entryForEmotion, motionForEmotion, poseForEmotion } from "./AnimationPresets";
import { EmotionController, type EmotionCause } from "./EmotionController";
import { IdleBehaviour, type IdleLayers } from "./IdleBehaviour";
import { clamp, damp, easeInOutCubic, randomBetween } from "./math";
import { Spring } from "./Spring";
import {
  POSE_KEYS,
  type AnimationFrame,
  type MotionSpec,
  type Pose,
  type PoseKey,
  type RenderMode,
} from "./types";

const LOOK_SPRINGS = {
  eye: [130, 22] as const,
  head: [95, 19] as const,
};

const POSE_SPRING_TUNING: Record<PoseKey, readonly [number, number]> = {
  eyeOpen: [250, 30],
  eyeWide: [210, 27],
  eyeSpread: [140, 22],
  eyeTilt: [140, 22],
  gazeX: [110, 20],
  gazeY: [110, 20],
  browRaiseL: [250, 30],
  browRaiseR: [250, 30],
  browTiltL: [250, 30],
  browTiltR: [250, 30],
  mouthSmile: [230, 29],
  mouthOpen: [230, 28],
  mouthWidth: [210, 27],
  mouthTilt: [210, 27],
  mouthRound: [210, 27],
  mouthY: [180, 24],
  blush: [70, 16],
  armsCover: [130, 21],
  heartEyes: [110, 20],
  spirals: [110, 20],
  hearts: [45, 14],
  sparkles: [38, 12],
  tears: [40, 13],
  zzz: [40, 13],
  stars: [50, 14],
  surprise: [120, 19],
};

const MOTION_KEYS = Object.keys(BASE_MOTION) as Array<keyof MotionSpec>;

type InteractionSettings = Pick<BooSettings, "intensity" | "autoSleep">;

interface SpinState {
  startedAt: number;
  duration: number;
  direction: number;
  amount: number;
}

function createEmptyFrame(): AnimationFrame {
  return {
  time: 0,
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  eyeOffsetX: 0,
  eyeOffsetY: 0,
  eyeSpread: 1,
  eyeTilt: 0,
  eyeOpen: 1,
  eyeWide: 1,
  browRaiseL: 0,
  browRaiseR: 0,
  browTiltL: 0.06,
  browTiltR: -0.06,
  armLiftL: 0,
  armLiftR: 0,
  armWave: 0,
  armSpread: 1,
  armsCover: 0,
  mouth: { smile: 0.2, open: 0.04, width: 0.9, tilt: 0, round: 0.12, y: 0 },
  blush: 0.22,
  heartEyes: 0,
  spirals: 0,
  hearts: 0,
  sparkles: 0,
  tears: 0,
  zzz: 0,
  stars: 0,
  surprise: 0,
  hover: 0,
  blink: 0,
  wobble: 0.01,
  aura: 0.8,
  tuft: 0,
  emotion: "idle",
  energy: 0,
  };
}

/**
 * The single source of truth for Boo's motion. Every frame is computed from
 * layered behaviours (base emotion, idle personality, pointer attention,
 * physical impulses), written into reusable springs and handed to the renderer.
 * No per-frame React state, no competing animation loops.
 */
export class AnimationController {
  readonly emotion = new EmotionController();
  private readonly idle = new IdleBehaviour();
  private readonly poseSprings = new Map<PoseKey, Spring>();
  private readonly poseTargets: Pose = { ...BASE_POSE };
  private readonly motion: MotionSpec = { ...BASE_MOTION };
  private readonly motionTarget: MotionSpec = { ...BASE_MOTION };
  private readonly frame: AnimationFrame = createEmptyFrame();

  private readonly jump = new Spring(0, 165, 11.5);
  private readonly squish = new Spring(0, 230, 18);
  private readonly pop = new Spring(0, 210, 17);
  private readonly tiltImpulse = new Spring(0, 120, 14);
  private readonly hoverSpring = new Spring(0, 90, 16);
  private readonly eyeLook = new Spring(0, ...LOOK_SPRINGS.eye);
  private readonly eyeLookY = new Spring(0, ...LOOK_SPRINGS.eye);
  private readonly headLook = new Spring(0, ...LOOK_SPRINGS.head);
  private readonly headLookY = new Spring(0, ...LOOK_SPRINGS.head);

  private idleLayers: IdleLayers = {
    eyeX: 0,
    eyeY: 0,
    headYaw: 0,
    bodyLift: 0,
    bodyStretch: 0,
    headTilt: 0,
    armLift: 0,
    mouthOpen: 0,
    eyeClose: 0,
    attention: 0,
    swayAdd: 0,
  };

  private settings: InteractionSettings = { intensity: 1, autoSleep: true };
  private time = 0;
  private visible = true;
  private activityUntil = 2;
  private lastInteractionAt = 0;
  private pressed = false;
  private longPressed = false;
  private dragging = false;
  private hovered = false;
  private autoSlept = false;
  private yawnedForInactivity = false;

  private pointer = { x: 0, y: 0, inside: false, available: false };
  private dragVelocity = { x: 0, y: 0 };
  private lean = { x: 0, z: 0 };
  private shakeAmplitude = 0;
  private spin: SpinState | null = null;

  private blinkStart = -10;
  private blink = 0;
  private nextBlinkAt = 3;
  private doubleBlinkAt = -1;
  private forceDoubleBlink = false;

  private floatPhase = 0;
  private bouncePhase = 0;
  private swayPhase = 0;
  private tremblePhase = 0;
  private breathePhase = 0;
  private armPhase = 0;

  private lastReportedEmotion: EmotionId | null = null;

  onEmotionChange?: (emotion: EmotionId) => void;
  onWake?: () => void;

  constructor() {
    for (const key of POSE_KEYS) {
      const [stiffness, damping] = POSE_SPRING_TUNING[key];
      this.poseSprings.set(key, new Spring(BASE_POSE[key], stiffness, damping));
    }

    this.idle.onSpin = () => this.startSpin(1, 1);
    this.idle.onDoubleBlink = () => {
      this.forceDoubleBlink = true;
    };

    this.emotion.onChange((next, previous, cause) => {
      this.handleEmotionChange(next, previous, cause);
    });
  }

  // ───────────── Public interaction API ─────────────

  setSettings(settings: InteractionSettings): void {
    const prev = this.settings;
    this.settings = settings;
    if (prev.autoSleep && !settings.autoSleep && this.autoSlept) {
      this.autoSlept = false;
      this.emotion.setBase("idle");
      this.activityUntil = this.time + 1.2;
    }
    if (settings.intensity !== prev.intensity) {
      this.activityUntil = this.time + 0.8;
    }
  }

  /** Choose a persistent mood. Used by the context menu, tray and settings. */
  setBaseEmotion(emotion: EmotionId): void {
    this.noteInteraction();
    this.autoSlept = false;
    this.emotion.setBase(emotion);
    this.activityUntil = this.time + 1.4;
  }

  /** A transient reaction that automatically settles back into the base mood. */
  setTransientEmotion(emotion: EmotionId, duration: number): void {
    const before = this.emotion.getCurrent();
    this.emotion.setTransient(emotion, duration, this.time);
    if (this.emotion.getCurrent() === before) {
      // Same expression as before — give a fresh little reaction anyway.
      this.jump.kick(0.75 * this.settings.intensity);
      this.squish.kick(0.35);
    }
    this.activityUntil = this.time + 1.4;
  }

  tap(streak: number): void {
    this.noteInteraction();
    this.wakeIfSleeping();
    const count = Math.max(1, Math.round(streak));
    const emotion: EmotionId = count <= 1 ? "happy" : count === 2 ? "excited" : "laughing";
    const duration = count <= 1 ? 2.15 : count === 2 ? 2.6 : 3;
    this.setTransientEmotion(emotion, duration);
    if (this.emotion.getCurrent() === emotion) {
      this.jump.kick((count >= 3 ? 1.4 : 0.9) * this.settings.intensity);
    }
    this.activityUntil = this.time + 1.3;
  }

  press(): void {
    this.noteInteraction();
    this.wakeIfSleeping();
    this.pressed = true;
    this.longPressed = false;
    this.hovered = true;
    this.activityUntil = this.time + 1.6;
  }

  longPress(): void {
    if (!this.pressed) return;
    this.longPressed = true;
    this.activityUntil = this.time + 1.4;
  }

  release(): void {
    if (!this.pressed) return;
    this.pressed = false;
    this.longPressed = false;
    this.activityUntil = this.time + 1.2;
  }

  beginDrag(): void {
    this.dragging = true;
    this.pressed = true;
    this.activityUntil = this.time + 1.6;
  }

  dragMotion(vx: number, vy: number): void {
    this.dragVelocity.x = vx;
    this.dragVelocity.y = vy;
    this.activityUntil = this.time + 0.8;
  }

  endDrag(vx: number, vy: number): void {
    this.dragging = false;
    this.pressed = false;
    this.dragVelocity.x = vx;
    this.dragVelocity.y = vy;
    this.squish.kick(-0.35);
    this.activityUntil = this.time + 1.4;
  }

  swipe(direction: number): void {
    this.noteInteraction();
    this.wakeIfSleeping();
    this.startSpin(1.05, direction >= 0 ? 1 : -1);
    this.setTransientEmotion("dizzy", 1.8);
    this.jump.kick(0.8);
    this.activityUntil = this.time + 1.6;
  }

  hover(inside: boolean): void {
    this.hovered = inside;
    if (inside) {
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.8);
    }
  }

  setPointer(payload: CursorPayload): void {
    const magnitude = Math.hypot(payload.x, payload.y);
    this.pointer.x = clamp(payload.x, -6, 6);
    this.pointer.y = clamp(payload.y, -6, 6);
    this.pointer.inside = payload.inside;
    this.pointer.available = true;
    this.hovered = payload.inside;
    if (payload.inside || magnitude < 2.6) {
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.5);
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) {
      this.activityUntil = this.time + 1;
      this.pointer.inside = false;
      this.hovered = false;
    }
  }

  wake(): void {
    if (this.autoSlept || this.emotion.getCurrent() === "sleeping" || this.emotion.getBase() === "sleeping") {
      this.autoSlept = false;
      this.emotion.setBase("idle");
      this.emotion.setTransient("happy", 2.4, this.time);
      this.squish.kick(0.35);
      this.activityUntil = this.time + 1.6;
      this.onWake?.();
    }
    this.noteInteraction();
  }

  /** Debug/self-test helper: bypass timers and settle instantly. */
  snapToEmotion(emotion: EmotionId): void {
    this.emotion.setBase(emotion);
    for (const key of POSE_KEYS) {
      this.poseSprings.get(key)?.snap(BASE_POSE[key]);
    }
    this.noteInteraction();
  }

  getTime(): number {
    return this.time;
  }

  getEmotion(): EmotionId {
    return this.emotion.getCurrent();
  }

  getFrame(): Readonly<AnimationFrame> {
    return this.frame;
  }

  getRenderMode(): RenderMode {
    if (!this.visible) return "paused";
    if (this.time < this.activityUntil || this.pressed || this.dragging) return "active";
    const current = this.emotion.getCurrent();
    if (current === "sleeping") return "sleep";
    if (current === "idle" || current === "sleepy") return "idle";
    return "active";
  }

  // ───────────── Main loop ─────────────

  update(dtRaw: number): AnimationFrame {
    const dt = clamp(dtRaw, 0.0001, 0.1);
    this.time += dt;

    this.emotion.update(this.time);
    this.updateInactivity();

    const idleBefore = this.idle.startsCount();
    this.idleLayers = this.idle.update(this.time, this.canBeIdle());
    if (this.idle.startsCount() !== idleBefore) {
      this.activityUntil = Math.max(this.activityUntil, this.time + 1.1);
    }

    this.hoverSpring.setTarget(this.hovered ? 1 : 0);
    this.updateTargets();

    this.stepSprings(dt);

    this.updateMotion(dt);
    this.updatePhases(dt);
    this.updateBlink();
    this.updateSpin();
    this.updateLean(dt);
    this.composeFrame();

    if (!this.visible) {
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.2);
    }

    return this.frame;
  }

  // ───────────── Internals ─────────────

  private noteInteraction(): void {
    this.lastInteractionAt = this.time;
    this.yawnedForInactivity = false;
  }

  private wakeIfSleeping(): void {
    if (this.emotion.getCurrent() === "sleeping" || this.emotion.getBase() === "sleeping") {
      this.autoSlept = false;
      this.emotion.setBase("idle");
      this.emotion.setTransient("happy", 2.4, this.time);
      this.jump.kick(1.6 * this.settings.intensity);
      this.activityUntil = this.time + 1.8;
      this.onWake?.();
    }
  }

  private canBeIdle(): boolean {
    const base = this.emotion.getBase();
    return (
      base === "idle" &&
      !this.emotion.hasTransient() &&
      !this.pressed &&
      !this.dragging
    );
  }

  private updateInactivity(): void {
    if (!this.settings.autoSleep) return;
    const baseIdle = this.emotion.getBase() === "idle" && !this.emotion.hasTransient();
    if (!baseIdle || this.pressed || this.dragging) return;
    const inactiveFor = this.time - this.lastInteractionAt;

    if (inactiveFor > 52 && !this.yawnedForInactivity) {
      this.yawnedForInactivity = true;
      this.idle.perform("yawn", this.time, 2.6);
      this.activityUntil = Math.max(this.activityUntil, this.time + 2.6);
    }

    if (inactiveFor > 74) {
      this.autoSlept = true;
      this.emotion.setBase("sleeping");
      this.activityUntil = this.time + 1.6;
    }
  }

  private handleEmotionChange(next: EmotionId, previous: EmotionId, cause: EmotionCause): void {
    if (cause === "expiry") {
      // A soft landing when a fleeting reaction ends.
      this.pop.kick(0.55);
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.8);
      return;
    }
    if (next === previous) return;

    const entry = entryForEmotion(next);
    const intensity = this.settings.intensity;
    if (entry.jump) this.jump.kick(entry.jump * 0.95 * intensity);
    if (entry.squash) this.squish.kick(entry.squash * 1.15);
    if (entry.pop) this.pop.kick(entry.pop * 4.5);
    if (entry.shake) this.shakeAmplitude = Math.max(this.shakeAmplitude, entry.shake);
    if (entry.tilt) this.tiltImpulse.kick(entry.tilt * 1.7);
    if (entry.spin) this.startSpin(entry.spin, next === "dizzy" && Math.random() < 0.5 ? -1 : 1);

    this.activityUntil = Math.max(this.activityUntil, this.time + 1.5);
    if (this.lastReportedEmotion !== next) {
      this.lastReportedEmotion = next;
      this.onEmotionChange?.(next);
    }
  }

  private startSpin(amount: number, direction: number): void {
    this.spin = {
      startedAt: this.time,
      duration: 0.85 + Math.abs(amount) * 0.25,
      direction,
      amount: Math.abs(amount),
    };
    this.activityUntil = Math.max(this.activityUntil, this.time + 1.6);
  }

  private updateTargets(): void {
    const emotionPose = poseForEmotion(this.emotion.getCurrent());
    const idle = this.idleLayers;

    for (const key of POSE_KEYS) {
      let value = emotionPose[key];
      if (key === "gazeX") value += idle.eyeX;
      if (key === "gazeY") value += idle.eyeY;
      if (key === "mouthOpen") value += idle.mouthOpen;
      if (key === "blush") value += this.hoverSpring.value * 0.06;
      this.poseTargets[key] = value;
      this.poseSprings.get(key)!.setTarget(value);
    }

    const baseMotion = motionForEmotion(this.emotion.getCurrent());
    const intensity = this.settings.intensity;
    for (const key of MOTION_KEYS) {
      let value = baseMotion[key];
      if (key === "bodyY") value += idle.bodyLift;
      if (key === "tiltZ") value += idle.headTilt;
      if (key === "sway") value += idle.swayAdd;
      if (key === "armLiftL" || key === "armLiftR") value += idle.armLift;
      if (key === "bounce" || key === "sway" || key === "tremble" || key === "armWave") {
        value *= intensity;
      }
      if (key === "armLiftL" || key === "armLiftR") {
        value *= 0.85 + intensity * 0.15;
      }
      this.motionTarget[key] = value;
    }

    // Pointer gaze is intentionally not a pose spring: it should feel immediate
    // while the emotional face still eases underneath it.
    const attention = this.attention();
    const lookX = clamp(this.pointer.x, -1.6, 1.6) * attention;
    const lookY = clamp(this.pointer.y, -1.6, 1.6) * attention;
    this.eyeLook.setTarget(lookX);
    this.eyeLookY.setTarget(lookY);
    this.headLook.setTarget(clamp(lookX, -1.2, 1.2) * 0.13);
    this.headLookY.setTarget(clamp(lookY, -1.2, 1.2) * 0.085);

    const pressTarget = this.pressed ? (this.longPressed ? 0.235 : this.dragging ? 0.1 : 0.155) : 0;
    this.squish.setTarget(pressTarget);
  }

  private attention(): number {
    const base = motionForEmotion(this.emotion.getCurrent()).gazeWeight;
    const idleBoost = this.idleLayers.attention;
    const hoverBoost = this.hoverSpring.value * 0.35;
    return clamp(base + idleBoost + hoverBoost, 0, 2.1);
  }

  private updateMotion(dt: number): void {
    for (const key of MOTION_KEYS) {
      const rate = key === "bodyY" || key === "tiltX" || key === "tiltZ" ? 5.2 : 4.2;
      this.motion[key] = damp(this.motion[key], this.motionTarget[key], rate, dt);
    }

    // Keep NaNs and monster values away from the renderer.
    for (const key of MOTION_KEYS) {
      if (!Number.isFinite(this.motion[key])) this.motion[key] = BASE_MOTION[key];
    }
  }

  private updatePhases(dt: number): void {
    this.floatPhase = (this.floatPhase + this.motion.floatSpeed * dt * Math.PI * 2) % (Math.PI * 200);
    this.bouncePhase = (this.bouncePhase + this.motion.bounceSpeed * dt * Math.PI * 2) % (Math.PI * 200);
    this.swayPhase = (this.swayPhase + this.motion.swaySpeed * dt * Math.PI * 2) % (Math.PI * 200);
    this.tremblePhase = (this.tremblePhase + this.motion.trembleSpeed * dt * Math.PI * 2) % (Math.PI * 200);
    this.armPhase = (this.armPhase + this.motion.armWaveSpeed * dt * Math.PI * 2) % (Math.PI * 200);
    this.breathePhase = (this.breathePhase + dt * Math.PI * 2 * 0.42) % (Math.PI * 200);
  }

  private stepSprings(dt: number): void {
    const step = 1 / 120;
    let remaining = Math.min(dt, 0.12);
    while (remaining > 0.00001) {
      const h = Math.min(step, remaining);
      for (const spring of this.poseSprings.values()) spring.step(h);
      this.jump.step(h);
      this.squish.step(h);
      this.pop.step(h);
      this.tiltImpulse.step(h);
      this.hoverSpring.step(h);
      this.eyeLook.step(h);
      this.eyeLookY.step(h);
      this.headLook.step(h);
      this.headLookY.step(h);
      remaining -= h;
    }
    this.shakeAmplitude *= Math.exp(-5.5 * dt);
    this.tiltImpulse.value = clamp(this.tiltImpulse.value, -0.5, 0.5);
    this.squish.value = clamp(this.squish.value, -0.32, 0.34);
    this.jump.value = clamp(this.jump.value, -0.3, 0.45);
  }

  private updateBlink(): void {
    const current = this.emotion.getCurrent();
    const asleep = current === "sleeping";

    if (this.forceDoubleBlink && !asleep) {
      this.forceDoubleBlink = false;
      this.blinkStart = this.time;
      this.doubleBlinkAt = this.time + 0.24;
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.6);
    }

    if (!asleep && this.time >= this.nextBlinkAt) {
      this.blinkStart = this.time;
      this.nextBlinkAt = this.time + randomBetween(3.1, 6.8);
      if (Math.random() < 0.2) this.doubleBlinkAt = this.time + 0.26;
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.5);
    }

    if (this.doubleBlinkAt > 0 && this.time >= this.doubleBlinkAt) {
      this.doubleBlinkAt = -1;
      this.blinkStart = this.time;
      this.activityUntil = Math.max(this.activityUntil, this.time + 0.5);
    }

    const progress = (this.time - this.blinkStart) / 0.19;
    if (progress >= 1 || progress < 0) {
      this.blink = 0;
      return;
    }
    if (progress < 0.42) {
      const t = progress / 0.42;
      this.blink = t * t * (3 - 2 * t);
    } else if (progress < 0.56) {
      this.blink = 1;
    } else {
      const t = (progress - 0.56) / 0.44;
      this.blink = 1 - t * t * (3 - 2 * t);
    }
  }

  private updateSpin(): void {
    if (this.spin && this.time - this.spin.startedAt > this.spin.duration + 0.2) {
      this.spin = null;
    }
  }

  private updateLean(dt: number): void {
    const rate = this.dragging ? 13 : 8;
    const targetZ = this.dragging ? clamp(-this.dragVelocity.x * 0.00022, -0.16, 0.16) : 0;
    const targetX = this.dragging ? clamp(this.dragVelocity.y * 0.00014, -0.1, 0.1) : 0;
    this.lean.z = damp(this.lean.z, targetZ, rate, dt);
    this.lean.x = damp(this.lean.x, targetX, rate, dt);
    if (!this.dragging) {
      this.dragVelocity.x = damp(this.dragVelocity.x, 0, 9, dt);
      this.dragVelocity.y = damp(this.dragVelocity.y, 0, 9, dt);
    }
  }

  private composeFrame(): void {
    const pose = this.poseTargets;
    for (const key of POSE_KEYS) {
      pose[key] = this.poseSprings.get(key)!.value;
    }

    const out = this.frame;
    const motion = this.motion;
    out.time = this.time;
    out.emotion = this.emotion.getCurrent();

    const breathe = Math.sin(this.breathePhase) * motion.breathe;
    const hover = clamp(this.hoverSpring.value, 0, 1);
    const floatY = Math.sin(this.floatPhase) * motion.floatAmp;
    const bounceY = Math.abs(Math.sin(this.bouncePhase)) * motion.bounce;
    const landing = 1 - Math.abs(Math.sin(this.bouncePhase));
    const landingSquash = landing * landing * landing * motion.squash;
    const spinProgress = this.spin ? clamp((this.time - this.spin.startedAt) / this.spin.duration, 0, 1) : 1;
    const spinAngle = this.spin ? this.spin.direction * this.spin.amount * Math.PI * 2 * easeInOutCubic(spinProgress) : 0;
    const spinLift = this.spin ? Math.sin(spinProgress * Math.PI) * 0.045 : 0;

    const squish = Math.max(0, this.squish.value);
    const jumpStretch = clamp(this.jump.velocity * 0.032, -0.055, 0.085);
    const stretch =
      1 + breathe + this.pop.value - landingSquash * 0.7 + jumpStretch + hover * 0.01 + this.idleLayers.bodyStretch;
    const sy = clamp(stretch - squish, 0.58, 1.34);
    const sxz = 1 / Math.sqrt(Math.max(0.45, sy));

    out.scale.x = sxz;
    out.scale.y = sy;
    out.scale.z = sxz;

    const y = motion.bodyY + floatY + bounceY + spinLift + this.jump.value + hover * 0.025 - squish * 0.07;
    out.position.x = 0;
    out.position.y = y;
    out.position.z = 0;

    const lookX = this.eyeLook.value;
    const lookY = this.eyeLookY.value;
    const headX = this.headLook.value;
    const headY = this.headLookY.value;
    const idle = this.idleLayers;
    out.rotation.x = motion.tiltX - headY + this.lean.x;
    out.rotation.y = headX + spinAngle + idle.headYaw;
    out.rotation.z =
      motion.tiltZ +
      Math.sin(this.swayPhase) * motion.sway +
      Math.sin(this.tremblePhase) * motion.tremble +
      this.tiltImpulse.value +
      this.lean.z +
      Math.sin(this.time * 34) * this.shakeAmplitude * 0.25;

    const blinkAmount = clamp(this.blink + idle.eyeClose * 0.45, 0, 1);
    out.eyeOpen = clamp(pose.eyeOpen * (1 - blinkAmount * 0.95), 0.02, 1.6);
    out.eyeWide = pose.eyeWide;
    out.eyeSpread = pose.eyeSpread;
    out.eyeTilt = pose.eyeTilt;
    out.eyeOffsetX = (pose.gazeX + lookX * 0.9) * 0.06;
    out.eyeOffsetY = (pose.gazeY + lookY * 0.9) * 0.045;
    out.blink = blinkAmount;

    out.browRaiseL = pose.browRaiseL;
    out.browRaiseR = pose.browRaiseR;
    out.browTiltL = pose.browTiltL;
    out.browTiltR = pose.browTiltR;

    out.armLiftL = motion.armLiftL + Math.sin(this.armPhase) * motion.armWave;
    out.armLiftR = motion.armLiftR + Math.sin(this.armPhase + 0.65) * motion.armWave;
    out.armSpread = motion.armSpread;
    out.armsCover = pose.armsCover;
    out.armWave = motion.armWave;

    out.mouth.smile = pose.mouthSmile;
    out.mouth.open = clamp(pose.mouthOpen, 0, 1);
    out.mouth.width = pose.mouthWidth;
    out.mouth.tilt = pose.mouthTilt;
    out.mouth.round = pose.mouthRound;
    out.mouth.y = pose.mouthY;

    out.blush = clamp(pose.blush, 0, 1);
    out.heartEyes = clamp(pose.heartEyes, 0, 1);
    out.spirals = clamp(pose.spirals, 0, 1);
    out.hearts = clamp(pose.hearts, 0, 1);
    out.sparkles = clamp(pose.sparkles, 0, 1);
    out.tears = clamp(pose.tears, 0, 1);
    out.zzz = clamp(pose.zzz, 0, 1);
    out.stars = clamp(pose.stars, 0, 1);
    out.surprise = clamp(pose.surprise, 0, 1);
    out.hover = hover;

    const energy = clamp(
      motion.bounce * 7 + motion.tremble * 8 + Math.abs(motion.sway) * 2.2 + this.shakeAmplitude * 0.6 + hover * 0.15,
      0,
      1,
    );
    out.energy = energy;
    out.wobble = 0.0035 + energy * 0.012 + this.settings.intensity * 0.0025;
    out.aura = 0.72 + energy * 0.22 + hover * 0.18 + (out.emotion === "love" ? 0.1 : 0);
    out.tuft =
      Math.sin(this.swayPhase * 1.4 + 0.8) * 0.12 +
      Math.sin(this.tremblePhase * 0.7) * 0.05 +
      this.lean.z * 0.8;
  }
}
