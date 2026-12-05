import { randomBetween, easeInOutSine, pickWeighted } from "./math";

export type IdleActionKind =
  | "glance-left"
  | "glance-right"
  | "stretch"
  | "yawn"
  | "rise"
  | "spin"
  | "wiggle"
  | "look-at-you";

export interface IdleLayers {
  eyeX: number;
  eyeY: number;
  headYaw: number;
  bodyLift: number;
  bodyStretch: number;
  headTilt: number;
  armLift: number;
  mouthOpen: number;
  eyeClose: number;
  attention: number;
  swayAdd: number;
}

export const EMPTY_IDLE_LAYERS: IdleLayers = {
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

interface ActiveAction {
  kind: IdleActionKind;
  startedAt: number;
  duration: number;
  direction: number;
  fired: boolean;
}

/**
 * A small weighted personality engine. It does not touch Three.js directly —
 * it only supplies subtle, additive layers that the AnimationController mixes
 * with the current emotion. Actions are infrequent and never repeat back to back.
 */
export class IdleBehaviour {
  private active: ActiveAction | null = null;
  private nextActionAt = 5.5;
  private lastKind: IdleActionKind | null = null;
  private layers: IdleLayers = { ...EMPTY_IDLE_LAYERS };
  private startedCount = 0;

  onSpin?: () => void;
  onDoubleBlink?: () => void;

  update(now: number, canBeIdle: boolean): IdleLayers {
    const out = this.layers;
    out.eyeX = out.eyeY = out.headYaw = out.bodyLift = out.bodyStretch = 0;
    out.headTilt = out.armLift = out.mouthOpen = out.eyeClose = out.attention = 0;
    out.swayAdd = 0;

    if (!canBeIdle) {
      this.active = null;
      return out;
    }

    if (!this.active && now >= this.nextActionAt) {
      this.choose(now);
    }

    if (this.active) {
      const a = this.active;
      const progress = (now - a.startedAt) / a.duration;
      if (progress >= 1) {
        this.active = null;
        this.lastKind = a.kind;
        this.nextActionAt = now + randomBetween(4.5, 10.5);
        return out;
      }

      const env = this.envelope(progress);
      switch (a.kind) {
        case "glance-left":
        case "glance-right": {
          out.eyeX = a.direction * 0.8 * env;
          out.headYaw = a.direction * 0.1 * env;
          out.headTilt = -a.direction * 0.025 * env;
          out.attention = 0.45 * env;
          break;
        }
        case "stretch": {
          out.armLift = 0.55 * env;
          out.bodyStretch = 0.028 * env;
          out.eyeClose = 0.35 * env;
          out.headTilt = 0.035 * env;
          out.bodyLift = 0.02 * env;
          out.attention = 0.2;
          break;
        }
        case "yawn": {
          out.mouthOpen = 0.9 * env;
          out.eyeClose = 0.85 * env;
          out.armLift = 0.45 * env;
          out.bodyStretch = 0.02 * env;
          out.headTilt = -0.03 * env;
          out.attention = 0.1;
          break;
        }
        case "rise": {
          out.bodyLift = 0.085 * env;
          out.eyeY = 0.18 * env;
          out.headTilt = 0.02 * env;
          out.attention = 0.35 * env;
          break;
        }
        case "spin": {
          if (!a.fired) {
            a.fired = true;
            this.onSpin?.();
          }
          out.bodyLift = 0.02 * env;
          out.attention = 0.6;
          break;
        }
        case "wiggle": {
          out.swayAdd = 0.055 * env;
          out.headTilt = 0.03 * env;
          out.armLift = 0.16 * env;
          out.attention = 0.4;
          break;
        }
        case "look-at-you": {
          out.attention = 1.5 * env;
          out.eyeY = 0.08 * env;
          out.headTilt = -0.02 * env;
          if (!a.fired) {
            a.fired = true;
            this.onDoubleBlink?.();
          }
          break;
        }
      }
    }

    return out;
  }

  /** Interrupt whatever Boo was doing and perform a specific little gesture. */
  perform(kind: IdleActionKind, now: number, duration?: number): void {
    const durations: Record<IdleActionKind, number> = {
      "glance-left": 1.8,
      "glance-right": 1.8,
      stretch: 2.3,
      yawn: 2.2,
      rise: 2.1,
      spin: 2.4,
      wiggle: 1.5,
      "look-at-you": 2,
    };
    this.active = {
      kind,
      startedAt: now,
      duration: duration ?? durations[kind],
      direction: kind === "glance-left" ? -1 : kind === "glance-right" ? 1 : Math.random() < 0.5 ? -1 : 1,
      fired: false,
    };
    this.startedCount++;
  }

  startsCount(): number {
    return this.startedCount;
  }

  private choose(now: number): void {
    if (Math.random() < 0.28) {
      // Sometimes doing nothing at all is the most natural thing to do.
      this.nextActionAt = now + randomBetween(3.5, 7.5);
      return;
    }

    const options: Array<{ value: IdleActionKind; weight: number }> = [
      { value: "glance-left", weight: 2.6 },
      { value: "glance-right", weight: 2.6 },
      { value: "look-at-you", weight: 2.2 },
      { value: "stretch", weight: 1.3 },
      { value: "rise", weight: 1.1 },
      { value: "wiggle", weight: 1.1 },
      { value: "spin", weight: 0.45 },
      { value: "yawn", weight: 0.5 },
    ];

    const filtered = options.filter((o) => o.value !== this.lastKind);
    const kind = pickWeighted(filtered);
    const durations: Record<IdleActionKind, number> = {
      "glance-left": 1.8,
      "glance-right": 1.8,
      stretch: 2.3,
      yawn: 2.2,
      rise: 2.1,
      spin: 2.4,
      wiggle: 1.5,
      "look-at-you": 2,
    };
    this.active = {
      kind,
      startedAt: now,
      duration: durations[kind],
      direction: Math.random() < 0.5 ? -1 : 1,
      fired: false,
    };
    this.startedCount++;
  }

  private envelope(t: number): number {
    const fadeIn = Math.min(1, t / 0.22);
    const fadeOut = Math.min(1, (1 - t) / 0.24);
    return easeInOutSine(Math.min(fadeIn, fadeOut));
  }
}
